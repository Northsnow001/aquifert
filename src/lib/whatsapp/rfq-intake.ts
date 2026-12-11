import "server-only";

import { getLatestBuyerRfq, getTradeBuyerByWhatsApp, patchTradeRfq } from "@/lib/trade/store";
import {
  buyerIsStartingFresh,
  buyerTurnBelongsToRfqAgent,
  deskOwnsBuyerChat,
  looksLikeDeskNegotiation,
  looksLikeProductGrade,
  rfqIntakeIsOpen,
} from "@/lib/whatsapp/rfq-collect-logic";

function extrasBag(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return { ...(value as Record<string, unknown>) };
}

/** Remember that this buyer is collecting a new enquiry, and say whether the RFQ agent should answer. */
export async function syncRfqIntake(phone: string, text: string) {
  const buyer = phone ? await getTradeBuyerByWhatsApp(phone).catch(() => null) : null;
  const latest = buyer ? await getLatestBuyerRfq(buyer.id).catch(() => null) : null;
  const extras = extrasBag(latest?.extras);
  const id = latest && typeof latest.id === "string" ? latest.id : "";
  const status = latest ? String(latest.status || "") : "";
  const deskOwns = deskOwnsBuyerChat(status);
  if (deskOwns && id && "new_intake_at" in extras) {
    delete extras.new_intake_at;
    await patchTradeRfq(id, { extras }).catch(() => null);
  }
  if (deskOwns) {
    return /\b(new (order|rfq|request|enquiry|inquiry|supply)|another (order|rfq|product|supply)|different product|fresh (rfq|enquiry))\b/i.test(
      text,
    );
  }
  const wake = buyerTurnBelongsToRfqAgent(text, extras);
  if (!id) return wake;
  if (looksLikeDeskNegotiation(text)) {
    if ("new_intake_at" in extras) {
      delete extras.new_intake_at;
      await patchTradeRfq(id, { extras }).catch(() => null);
    }
    return false;
  }
  if ((buyerIsStartingFresh(text) || looksLikeProductGrade(text)) && !rfqIntakeIsOpen(extras)) {
    extras.new_intake_at = new Date().toISOString();
    await patchTradeRfq(id, { extras }).catch(() => null);
  }
  return wake;
}
