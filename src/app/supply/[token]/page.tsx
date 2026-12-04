import type { Metadata } from "next";
import { findIntake } from "@/lib/desk-hitl/supplier-intake-store";
import { answerFor, type QualitySlot } from "@/lib/desk-hitl/supplier-intake";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { SupplierForm } from "./form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Upload documents | Aquifert", robots: { index: false, follow: false } };

export default async function SupplierUploadPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const found = await findIntake(token);
  if (!found) {
    return (
      <main style={{ maxWidth: 640, margin: "48px auto", padding: 24, fontFamily: "Georgia, serif" }}>
        <h1>This link is not active</h1>
        <p>Ask the Aquifert desk to send it again.</p>
      </main>
    );
  }
  const { deal, offer, kind } = found;
  const slots: Array<QualitySlot | "firm_offer"> = kind === "quality" ? ["coa", "tds", "photos"] : ["firm_offer"];
  const received = slots.filter((slot) => answerFor(offer, slot));
  return (
    <main style={{ maxWidth: 720, margin: "32px auto", padding: 24, color: "#17221C" }}>
      <p style={{ letterSpacing: "0.12em", fontSize: 12, fontWeight: 800, color: "#0E5B45" }}>AQUIFERT</p>
      <h1 style={{ fontFamily: "Georgia, serif", fontSize: 32, margin: "8px 0 18px" }}>{kind === "quality" ? "Upload the documents" : "Upload the firm offer"}</h1>
      <SupplierForm
        token={token}
        kind={kind}
        product={offer.product || deal.product}
        reference={displayRfqCode(deal.requestId)}
        quantity={deal.quantityMt ? `${deal.quantityMt} MT` : ""}
        received={received}
      />
    </main>
  );
}
