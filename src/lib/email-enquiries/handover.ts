import "server-only";

import { receiveBuyerEnquiryMail } from "@/lib/email/buyer-enquiry";
import { enquiryMailboxAddress } from "@/lib/email-enquiries/mailbox-settings";
import { getTradeBuyerByEmail } from "@/lib/trade/store";
import { enquiryRfqFields } from "@/lib/email-enquiries/rfq-fields";
import type { EmailThread } from "@/lib/email-enquiries/logic";

/** Text the existing buyer-enquiry path can recognise. It does not create a second trade table. */
export function handoverLetter(thread: EmailThread) {
  const filled = enquiryRfqFields(thread, thread.subject);
  const lines = [
    filled.product ? `Product: ${filled.product}` : "",
    filled.product ? `Specification: ${filled.specification || "to confirm"}` : "",
    filled.quantity ? `Quantity: ${filled.quantity} MT` : "",
    filled.packing ? `Packing: ${filled.packing}` : "",
    filled.dischargePort ? `Discharge port: ${filled.dischargePort}` : "",
    filled.destination ? `Destination: ${filled.destination}` : "",
    filled.incoterm ? `Incoterm: ${filled.incoterm}` : "",
    filled.shipment ? `Shipment: ${filled.shipment}` : "",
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
