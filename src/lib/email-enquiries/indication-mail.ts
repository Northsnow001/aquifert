import "server-only";

import { getDeskSettings } from "@/lib/desk-settings/store";
import { indicationEmailLetter, indicationEmailSubject, letterHtml } from "@/lib/email-enquiries/rfq-copy";
import { enquiryMailboxAddress } from "@/lib/email-enquiries/mailbox-settings";
import { sendEmail } from "@/lib/mailer";
import { getTradeRfqByCode, logTradeMessage } from "@/lib/trade/store";

function extrasOf(row: Record<string, unknown> | null) {
  const extras = row?.extras;
  return extras && typeof extras === "object" && !Array.isArray(extras) ? (extras as Record<string, unknown>) : {};
}

/** Email-enquiry buyers receive the indication on the same email channel. */
export async function emailIndicationIfEnquiry(input: {
  requestId: string;
  buyerEmail: string;
  buyerName: string;
  body: string;
}) {
  const email = input.buyerEmail.trim();
  if (!email.includes("@") || !input.body.trim()) return { sent: false as const, skipped: true as const };
  const rfq = await getTradeRfqByCode(input.requestId).catch(() => null);
  const extras = extrasOf(rfq);
  const fromEmail = String(rfq?.source_channel || "") === "email" || Boolean(extras.email_enquiry);
  if (!fromEmail) return { sent: false as const, skipped: true as const };
  const letter = indicationEmailLetter({ name: input.buyerName, code: input.requestId, body: input.body });
  const settings = await getDeskSettings();
  const mailed = await sendEmail(
    {
      kind: "indication-buyer",
      to: email,
      subject: indicationEmailSubject(input.requestId),
      text: letter,
      html: letterHtml(letter),
      replyTo: enquiryMailboxAddress(),
    },
    settings.delivery,
  );
  await logTradeMessage({
    direction: "out",
    channel: "email",
    buyerId: rfq?.buyer_id != null ? String(rfq.buyer_id) : undefined,
    rfqId: rfq?.id != null ? String(rfq.id) : undefined,
    toAddress: email,
    body: letter,
    payload: { event: "indication_email", error: mailed.status === "sent" ? undefined : mailed.error },
  }).catch(() => undefined);
  return { sent: mailed.status === "sent", skipped: false as const, error: mailed.error || "" };
}
