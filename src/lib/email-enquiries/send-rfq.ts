import "server-only";

import { getDeskSettings } from "@/lib/desk-settings/store";
import { buyerRfqSummaryLetter, buyerRfqSummarySubject, letterHtml } from "@/lib/email-enquiries/rfq-copy";
import { enquiryRfqFields, enquiryRfqGap } from "@/lib/email-enquiries/rfq-fields";
import type { EmailMessage, EmailThread } from "@/lib/email-enquiries/logic";
import { enquiryMailboxAddress } from "@/lib/email-enquiries/mailbox-settings";
import { notifyMatchedSuppliers } from "@/lib/email-enquiries/supplier-channels";
import { sendEmail } from "@/lib/mailer";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { findRfqIdByCode, getTradeBuyerByEmail, getTradeRfqRecord, insertTradeBuyer, insertWhatsAppRfq, logTradeMessage, patchTradeRfq } from "@/lib/trade/store";
import { fanOutBuyerRfq } from "@/lib/wechat/fanout";

function latestBuyerText(messages: EmailMessage[], threadId: string) {
  return [...messages].reverse().find((message) => message.threadId === threadId && message.direction === "in")?.text ?? "";
}

function extrasOf(row: Record<string, unknown> | null) {
  const extras = row?.extras;
  return extras && typeof extras === "object" && !Array.isArray(extras) ? { ...(extras as Record<string, unknown>) } : {};
}

function noteFor(
  result: { sent: number; failed: number; alreadyProcessed?: boolean; unresolved?: boolean; blocked?: boolean },
  code: string,
  buyerMailed: boolean,
  reached: number,
) {
  const shown = displayRfqCode(code);
  const buyer = buyerMailed ? " The buyer was emailed the request summary." : " The buyer summary email was not sent.";
  if (result.blocked) return `${shown} was filed.${buyer} The supplier list is not ready, so nobody was asked.`;
  if (result.unresolved) return `${shown} was filed.${buyer} The product did not match one catalogue product, so nobody was asked.`;
  if (reached > 0) return `${shown} was sent to ${reached} supplier${reached === 1 ? "" : "s"} who offer this product, by email, WeChat and WhatsApp where those addresses are on file.${buyer}`;
  if (result.alreadyProcessed && result.sent === 0) return `${shown} was already sent to the suppliers who offer this product.${buyer}`;
  if (result.sent === 0) return `${shown} was filed.${buyer} No supplier who offers this product was asked.`;
  if (result.failed) return `${shown} was sent to ${result.sent} supplier${result.sent === 1 ? "" : "s"} who offer this product. ${result.failed} could not be reached.${buyer}`;
  return `${shown} was sent to ${result.sent} supplier${result.sent === 1 ? "" : "s"} who offer this product.${buyer}`;
}

async function emailBuyerSummary(input: {
  rfqId: string;
  code: string;
  buyerId: string;
  buyerEmail: string;
  buyerName: string;
  fields: ReturnType<typeof enquiryRfqFields>;
}) {
  const current = await getTradeRfqRecord(input.rfqId);
  const extras = extrasOf(current);
  if (extras.buyer_summary_at) return { sent: true, letter: "", subject: "" };
  const letter = buyerRfqSummaryLetter({ name: input.buyerName, code: input.code, fields: input.fields });
  const subject = buyerRfqSummarySubject(input.code);
  const settings = await getDeskSettings();
  const mailed = await sendEmail(
    {
      kind: "buyer-rfq-summary",
      to: input.buyerEmail,
      subject,
      text: letter,
      html: letterHtml(letter),
      replyTo: enquiryMailboxAddress(),
    },
    settings.delivery,
  );
  await logTradeMessage({
    direction: "out",
    channel: "email",
    buyerId: input.buyerId,
    rfqId: input.rfqId,
    toAddress: input.buyerEmail,
    body: letter,
    payload: { event: "buyer_rfq_summary", error: mailed.status === "sent" ? undefined : mailed.error },
  });
  if (mailed.status === "sent") {
    await patchTradeRfq(input.rfqId, { extras: { ...extras, buyer_summary_at: new Date().toISOString() } });
  }
  return { sent: mailed.status === "sent", letter, subject };
}

async function buyerForEnquiry(thread: EmailThread, product: string) {
  const email = thread.buyerEmail.trim().toLowerCase();
  if (!email.includes("@")) return null;
  const existing = await getTradeBuyerByEmail(email).catch(() => null);
  if (existing?.id) return existing;
  try {
    const created = await insertTradeBuyer({
      companyName: thread.company.trim() || thread.buyerName.trim() || email,
      contactName: thread.buyerName.trim() || email,
      jobTitle: "",
      email,
      phone: "",
      country: "",
      address: "",
      buyerType: "",
      productsOfInterest: product,
      notes: `Created from email enquiry ${thread.reference}`,
    });
    if (created.id) return created;
  } catch {
    // The address may already be on the buyer list under another spelling.
  }
  const again = await getTradeBuyerByEmail(email).catch(() => null);
  return again?.id ? again : null;
}

function filedCode(code: string) {
  return /rfq#?\s*\d+/i.test(code) ? code : "";
}

/** Files the enquiry as an RFQ, emails the buyer the summary, and asks matched suppliers on email, WeChat and WhatsApp. */
export async function sendEnquiryRfq(thread: EmailThread, messages: EmailMessage[]) {
  const fields = enquiryRfqFields(thread, latestBuyerText(messages, thread.id));
  const gap = enquiryRfqGap(fields);
  if (gap) return { ok: false as const, note: gap, requestId: thread.enquiryRef };
  const buyer = await buyerForEnquiry(thread, fields.product);
  if (!buyer) return { ok: false as const, note: "The buyer record could not be created from this email. The RFQ was not sent.", requestId: "" };

  const port = fields.dischargePort || fields.destination;
  const country = fields.destination && fields.destination !== port ? fields.destination : "";
  const namedRfq = /rfq#?\s*\d+/i.test(thread.enquiryRef) ? thread.enquiryRef : "";
  let rfqId = namedRfq ? await findRfqIdByCode(namedRfq).catch(() => null) : null;
  let code = thread.enquiryRef;
  try {
    if (rfqId) {
      await patchTradeRfq(rfqId, {
        productLabel: fields.product,
        specification: fields.specification,
        quantityMt: fields.quantity,
        packing: fields.packing,
        destinationPort: port,
        destinationCountry: country,
        incoterm: fields.incoterm,
        shipmentWindow: fields.shipment,
      });
      const current = await getTradeRfqRecord(rfqId);
      const extras = extrasOf(current);
      if (extras.match_outcome === "no_match") {
        delete extras.match_outcome;
        await patchTradeRfq(rfqId, { extras });
      }
      code = String(current?.code || code);
    } else {
      const saved = await insertWhatsAppRfq({
        buyerId: buyer.id,
        productLabel: fields.product,
        specification: fields.specification,
        quantityMt: fields.quantity,
        packing: fields.packing,
        destinationPort: port,
        destinationCountry: country,
        incoterm: fields.incoterm,
        shipmentWindow: fields.shipment,
        rawMessage: latestBuyerText(messages, thread.id),
        status: "open",
        sourceChannel: "email",
        extras: { email_enquiry: thread.reference },
      });
      rfqId = saved.id;
      code = saved.code;
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : "The RFQ could not be saved.";
    return { ok: false as const, note: reason, requestId: filedCode(thread.enquiryRef) };
  }
  if (!rfqId || !filedCode(code)) {
    return { ok: false as const, note: "The RFQ number could not be created. Wait a moment and try again.", requestId: "" };
  }

  const buyerMail = await emailBuyerSummary({
    rfqId,
    code,
    buyerId: buyer.id,
    buyerEmail: buyer.email || thread.buyerEmail,
    buyerName: buyer.contactName || buyer.companyName || thread.buyerName,
    fields,
  }).catch(() => ({ sent: false, letter: "", subject: "" }));
  const sent = await fanOutBuyerRfq(rfqId).catch(() => null);
  const channels = sent?.blocked || sent?.unresolved
    ? { emailed: 0, whatsapped: 0, reached: 0 }
    : await notifyMatchedSuppliers(rfqId).catch(() => ({ emailed: 0, whatsapped: 0, reached: 0 }));
  const reached = Math.max(channels.reached, sent?.sent ?? 0);
  const requestId = filedCode(code) || code;
  const note = sent
    ? noteFor(sent, requestId, buyerMail.sent, reached)
    : reached > 0
      ? `${displayRfqCode(requestId)} was sent to ${reached} supplier${reached === 1 ? "" : "s"} who offer this product.${buyerMail.sent ? " The buyer was emailed the request summary." : " The buyer summary email was not sent."}`
      : `${displayRfqCode(requestId)} was filed.${buyerMail.sent ? " The buyer was emailed the request summary." : " The buyer summary email was not sent."} The supplier notice did not finish. Open the RFQ and send it again.`;
  return {
    ok: Boolean(filedCode(requestId)),
    note,
    requestId,
    buyerMail: buyerMail.letter ? { subject: buyerMail.subject, text: buyerMail.letter, sent: buyerMail.sent } : null,
  };
}
