import "server-only";

import { receiveBuyerEnquiryMail } from "@/lib/email/buyer-enquiry";
import { enquiryMailboxAddress } from "@/lib/email-enquiries/mailbox-settings";
import { getTradeBuyerByEmail } from "@/lib/trade/store";
import type { EmailThread } from "@/lib/email-enquiries/logic";

function field(thread: EmailThread, name: string) {
  return thread.fields[name]?.value?.trim() ?? "";
}

/** Text the existing buyer-enquiry path can recognise. It does not create a second trade table. */
export function handoverLetter(thread: EmailThread) {
  const lines = [
    field(thread, "product") ? `Product: ${field(thread, "product")}` : "",
    field(thread, "specification") ? `Specification: ${field(thread, "specification")}` : "",
    field(thread, "quantity") ? `Quantity: ${field(thread, "quantity")} MT` : "",
    field(thread, "packing") ? `Packing: ${field(thread, "packing")}` : "",
    field(thread, "dischargePort") || field(thread, "destination") ? `Discharge port: ${field(thread, "dischargePort") || field(thread, "destination")}` : "",
    field(thread, "destination") ? `Destination: ${field(thread, "destination")}` : "",
    field(thread, "incoterm") ? `Incoterm: ${field(thread, "incoterm")}` : "",
    field(thread, "shipment") ? `Shipment: ${field(thread, "shipment")}` : "",
    "This is an enquiry. Please quote.",
  ].filter(Boolean);
  return lines.join("\n");
}

export async function handThreadToTrade(thread: EmailThread) {
  const buyer = await getTradeBuyerByEmail(thread.buyerEmail).catch(() => null);
  if (!buyer) return { ok: false as const, reason: "unknown_buyer" as const };
  const text = handoverLetter(thread);
  const result = await receiveBuyerEnquiryMail({ from: thread.buyerEmail, subject: thread.subject, text, body: text, requestId: "", kind: "chat", replyTo: enquiryMailboxAddress() });
  if (!result.handled) return { ok: false as const, reason: "not_an_enquiry" as const };
  return { ok: true as const, requestId: result.requestId, event: result.event };
}
