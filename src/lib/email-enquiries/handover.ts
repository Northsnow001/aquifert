import "server-only";

import { sendEnquiryRfq } from "@/lib/email-enquiries/send-rfq";
import type { EmailMessage, EmailThread } from "@/lib/email-enquiries/logic";

/** Files the email enquiry as an RFQ and asks the matched suppliers. */
export async function handThreadToTrade(thread: EmailThread, messages: EmailMessage[]) {
  const sent = await sendEnquiryRfq(thread, messages);
  if (!sent.ok) return { ok: false as const, reason: sent.note, requestId: sent.requestId };
  return { ok: true as const, requestId: sent.requestId, event: "rfq_sent" as const, note: sent.note };
}
