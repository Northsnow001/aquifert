import "server-only";

import { getDeskSettings } from "@/lib/desk-settings/store";
import type { BuyerEmailReply } from "@/lib/desk-hitl/logic";
import { sendEmail } from "@/lib/mailer";
import { displayRfqCode, extractRfqCode } from "@/lib/trade/rfq-code";
import { getTradeBuyerByEmail, listBuyerOpenRfqs, listTradeThread, logTradeMessage, readBuyerExtras, writeBuyerExtras } from "@/lib/trade/store";
import type { TradeBuyer } from "@/lib/trade/types";
import { fanOutBuyerRfq } from "@/lib/wechat/fanout";
import {
  buyerEmailTurnText,
  chooseTradeReply,
  emailEnquiryNote,
  emailOpensEnquiry,
  enquiryAgentBody,
  isRfqRecapConfirm,
  openRecapText,
  parseEnquiryIntake,
  parseParkedEnquiries,
  routeBuyerWhatsApp,
  shapeBuyerEmail,
  tradeAboutReply,
  tradeListReply,
  type EnquiryIntake,
} from "@/lib/whatsapp/rfq-collect-logic";
import { runKnownBuyerTurn } from "@/lib/whatsapp/runner";

const EMAIL_INTAKE = "email_intake";
const EMAIL_PARKED = "email_parked";

function firstName(buyer: TradeBuyer) {
  return (buyer.contactName || buyer.companyName || "").trim().split(/\s+/)[0] || "";
}

function letterHtml(text: string) {
  const escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return escaped
    .split(/\n{2,}/)
    .map((part) => `<p>${part.replace(/\n/g, "<br>")}</p>`)
    .join("");
}

function openEmailEnquiry(text: string, now: number) {
  const openedAt = new Date(now).toISOString();
  const intake: EnquiryIntake = { id: `enq-${now.toString(36)}`, openedAt, lines: text ? [text] : [] };
  return {
    route: {
      kind: "enquiry" as const,
      intakeId: intake.id,
      opening: true,
      lines: intake.lines,
      openedAt,
    },
    nextIntake: intake,
  };
}

/**
 * A buyer email with no Trade ID. The same desk agent collects the enquiry,
 * the reply goes out as a letter, and a confirmed request is filed as an RFQ.
 */
export async function receiveBuyerEnquiryMail(mail: BuyerEmailReply & { replyTo?: string }) {
  const address = mail.from.trim().toLowerCase();
  const text = buyerEmailTurnText(mail.body || mail.text);
  const buyer = address.includes("@") ? await getTradeBuyerByEmail(address).catch(() => null) : null;
  if (!buyer || !text) return { handled: false as const };

  const [trades, extras, messages] = await Promise.all([
    listBuyerOpenRfqs(buyer.id).catch(() => []),
    readBuyerExtras(buyer.id).catch(() => ({}) as Record<string, unknown>),
    listTradeThread({ channel: "email", buyerId: buyer.id }).catch(() => []),
  ]);
  const recent = messages.some((row) => {
    if (row.direction !== "in" || row.body.trim() !== text) return false;
    const at = Date.parse(row.createdAt);
    return Number.isFinite(at) && Date.now() - at < 15 * 60 * 1000;
  });
  if (recent) return { handled: true as const, event: "duplicate", requestId: "", buyerId: buyer.id };

  const intake = parseEnquiryIntake(extras[EMAIL_INTAKE]);
  const parked = parseParkedEnquiries(extras[EMAIL_PARKED]);
  let decided = routeBuyerWhatsApp({ text, trades, intake, parked });
  const named = Boolean(extractRfqCode(text));
  if (!named && emailOpensEnquiry(text) && (decided.route.kind === "talk" || decided.route.kind === "desk") && !intake) {
    const opened = openEmailEnquiry(text, Date.now());
    decided = { route: opened.route, nextIntake: opened.nextIntake, nextParked: decided.nextParked };
  }
  if (isRfqRecapConfirm(text) && decided.route.kind !== "enquiry" && openRecapText(messages)) {
    const openedAt = intake?.openedAt || new Date().toISOString();
    const intakeId = intake?.id || `enq-${Date.now().toString(36)}`;
    const lines = intake?.lines ?? [];
    decided = {
      route: { kind: "enquiry", intakeId, opening: false, lines, openedAt },
      nextIntake: { id: intakeId, openedAt, lines },
      nextParked: decided.nextParked,
    };
  }
  if (decided.route.kind === "desk" || decided.route.kind === "talk") return { handled: false as const };

  const nextExtras = { ...extras };
  if (decided.nextIntake) nextExtras[EMAIL_INTAKE] = decided.nextIntake;
  else delete nextExtras[EMAIL_INTAKE];
  if (decided.nextParked) {
    if (decided.nextParked.length) nextExtras[EMAIL_PARKED] = decided.nextParked;
    else delete nextExtras[EMAIL_PARKED];
  }
  await writeBuyerExtras(buyer.id, nextExtras).catch(() => null);
  await logTradeMessage({
    direction: "in",
    channel: "email",
    buyerId: buyer.id,
    fromAddress: address,
    body: text,
    payload: { subject: mail.subject, source: "buyer-enquiry" },
  });

  const name = firstName(buyer);
  let reply = "";
  let requestId = "";
  let fanoutId = "";
  const route = decided.route;
  if (route.kind === "list") reply = tradeListReply(route.trades);
  else if (route.kind === "about") reply = tradeAboutReply(route.trade);
  else if (route.kind === "choose") reply = chooseTradeReply(route.trades);
  else if (route.kind === "chat") {
    reply = `${route.reply} If you would like a quotation, please send the product, the quantity in metric tonnes, the packing, the discharge port and the shipment window.`;
  } else {
    const turn = await runKnownBuyerTurn({
      buyer,
      text,
      messages: route.opening ? [] : messages,
      phase: "rfq",
      freshEnquiry: true,
      enquirySince: route.openedAt,
      agentNote: emailEnquiryNote(
        name,
        enquiryAgentBody({
          text,
          opening: route.opening,
          lines: route.lines,
          savedNote: route.savedNote,
          resumed: route.resumed,
          tradeBrief: route.tradeBrief,
        }),
      ),
    });
    reply = turn.reply;
    requestId = turn.rfqCode;
    if (turn.fanout && turn.rfqId) fanoutId = turn.rfqId;
    if (/what fertiliser are you looking to cover/i.test(reply)) {
      const recap = openRecapText(messages);
      if (recap) reply = recap;
    }
  }

  const letter = shapeBuyerEmail(name, reply);
  const subject = requestId
    ? `Your enquiry ${displayRfqCode(requestId)}`
    : mail.subject
      ? `Re: ${mail.subject.replace(/^\s*(re|fw|fwd)\s*:\s*/i, "")}`
      : "Your Aquifert enquiry";
  const settings = await getDeskSettings();
  const sent = await sendEmail(
    { kind: "buyer-enquiry", to: address, subject, text: letter, html: letterHtml(letter), ...(mail.replyTo ? { replyTo: mail.replyTo } : {}) },
    settings.delivery,
  );
  await logTradeMessage({
    direction: "out",
    channel: "email",
    buyerId: buyer.id,
    toAddress: address,
    body: letter,
    payload: { subject, source: "buyer-enquiry", mail: sent.status },
  });
  if (fanoutId) {
    await fanOutBuyerRfq(fanoutId).catch((error) => {
      console.error("[rfq fan-out]", error instanceof Error ? error.message : error);
    });
  }
  return {
    handled: true as const,
    event: fanoutId ? "rfq_ready" : "buyer_enquiry",
    requestId,
    buyerId: buyer.id,
  };
}
