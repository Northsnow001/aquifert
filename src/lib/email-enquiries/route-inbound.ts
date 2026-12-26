import "server-only";

import { ingestDeskPiInbound } from "@/lib/desk-hitl/store";
import { extractRfqCode } from "@/lib/trade/rfq-code";
import { getTradeBuyerByEmail, getTradeSupplierByEmail } from "@/lib/trade/store";
import { fileSupplierRfqReply } from "@/lib/trade/file-supplier-reply";

/** Supplier quotes and buyer indication replies on the enquiry inbox. Other mail stays an enquiry. */
export async function routeEnquiryMailboxMail(input: { from: string; subject: string; text: string; attachments?: { filename: string; content: Buffer; contentType: string }[] }) {
  const from = input.from.trim();
  const letter = `${input.subject}\n${input.text}`;
  const { fileCargoReply } = await import("@/lib/trade-book/cargo-service");
  const cargo = await fileCargoReply({ from, subject: input.subject, text: input.text, attachments: input.attachments }).catch(() => false);
  if (cargo) return { handled: true as const, kind: "supplier" as const };
  const { fileSupplierFirmOfferReply } = await import("@/lib/desk-hitl/supplier-intake-store");
  const firmOffer = await fileSupplierFirmOfferReply({ from, subject: input.subject, text: input.text }).catch(() => false);
  if (firmOffer) return { handled: true as const, kind: "supplier" as const };
  const supplier = await getTradeSupplierByEmail(from).catch(() => null);
  if (supplier) {
    const filed = await fileSupplierRfqReply({
      supplier,
      text: letter,
      channel: "email",
      fromAddress: from,
    });
    if (filed.handled) return { handled: true as const, kind: "supplier" as const };
  }
  const code = extractRfqCode(letter);
  if (!code) return { handled: false as const };
  const buyer = await getTradeBuyerByEmail(from).catch(() => null);
  if (!buyer) return { handled: false as const };
  const result = await ingestDeskPiInbound({ from, subject: input.subject, text: input.text });
  if (result && typeof result === "object" && "error" in result) return { handled: false as const };
  return { handled: true as const, kind: "buyer" as const };
}
