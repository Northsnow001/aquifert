import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import { getDeskDeal } from "@/lib/desk-hitl/store";
import { findIntake } from "@/lib/desk-hitl/supplier-intake-store";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";
import { answerFor, type FinalSlot, type QualitySlot } from "@/lib/desk-hitl/supplier-intake";
import { bothFinalUploaded } from "@/lib/trade-execution/final-documents";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { SupplierForm } from "./form";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const metadata: Metadata = { title: "Upload documents | Aquifert", robots: { index: false, follow: false } };

const ADDRESS = "Aquifert Ltd · 71-75 Shelton Street, London WC2H 9JQ";

export default async function SupplierUploadPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const found = await findIntake(token);
  if (!found) {
    return (
      <Shell>
        <section className="rounded-2xl border border-line bg-white px-6 py-10 text-center shadow-sm">
          <h1 className="font-serif text-3xl text-navy-900">This link is not active</h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-muted">Ask the Aquifert desk to send the form again. The address in the email is the one that opens this page.</p>
        </section>
      </Shell>
    );
  }
  const deal = (await getDeskDeal(found.deal.id).catch(() => null)) ?? found.deal;
  const { offer, kind } = found;
  const specification = shownSpecification(deal.product, deal.specification || deal.execution?.specification || "") || "to confirm";
  if (kind === "final_quality" && bothFinalUploaded(offer)) {
    return (
      <Shell>
        <section className="rounded-2xl border border-line bg-white px-6 py-10 text-center shadow-sm">
          <h1 className="font-serif text-3xl text-navy-900">This link is no longer valid</h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-muted">Contact the sender if you still need to send a file.</p>
        </section>
      </Shell>
    );
  }
  const slots: Array<QualitySlot | FinalSlot | "firm_offer"> = kind === "quality" ? ["coa", "tds", "photos"] : kind === "final_quality" ? ["final_coa", "final_tds"] : ["firm_offer"];
  const received = slots.filter((slot) => answerFor(offer, slot));
  const facts = kind === "final_quality"
    ? [
        ["Enquiry", displayRfqCode(deal.requestId)],
        ["Product", offer.product || deal.product || "—"],
        ["Specification", specification],
      ]
    : [
        ["Enquiry", displayRfqCode(deal.requestId)],
        ["Product", offer.product || deal.product || "—"],
        ["Specification", specification],
        ["Quantity", deal.quantityMt ? `${deal.quantityMt} MT` : "—"],
        ["Terms", [offer.incoterm || deal.incoterm, offer.loadPort].filter(Boolean).join(" · ") || "—"],
      ];
  return (
    <Shell>
      <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
        <div className="border-b border-line-soft px-6 py-6 sm:px-8">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-teal-600">{kind === "quality" ? "Documents" : kind === "final_quality" ? "Final documents" : "Firm offer"}</p>
          <h1 className="mt-2 font-serif text-3xl text-navy-900 sm:text-4xl">{kind === "quality" ? "Upload the documents" : kind === "final_quality" ? "Upload Final COA and Final TDS" : "Upload the firm offer"}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-2">
            {kind === "quality"
              ? "Three documents, one form. Send what you have now. This same link stays open for anything still missing."
              : kind === "final_quality"
                ? "Two final documents, one form. Send what you have now. This same link stays open until both files are in."
                : "Send your firm offer on this form. Certificates and photos use a different link."}
          </p>
          <dl className={`mt-5 grid gap-3 ${kind === "final_quality" ? "sm:grid-cols-3" : "sm:grid-cols-5"}`}>
            {facts.map(([label, value]) => (
              <div key={label} className="rounded-xl bg-surface-subtle px-3 py-2.5">
                <dt className="text-[10px] font-extrabold uppercase tracking-wider text-ink-subtle">{label}</dt>
                <dd className="mt-1 text-sm font-semibold text-navy-900">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="px-6 py-6 sm:px-8">
          <SupplierForm
            token={token}
            kind={kind}
            product={offer.product || deal.product}
            reference={displayRfqCode(deal.requestId)}
            quantity={kind === "final_quality" ? "" : deal.quantityMt ? String(deal.quantityMt) : ""}
            received={received}
          />
        </div>
      </section>
    </Shell>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-page text-navy-900">
      <header className="bg-navy-800">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
          <Image src="/brand/logo-v2-light.png" alt="Aquifert" width={814} height={214} priority className="h-8 w-auto" />
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/70">Trade desk</p>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">{children}</main>
      <footer className="mx-auto max-w-3xl px-5 pb-10 text-center text-xs leading-relaxed text-ink-subtle">
        {ADDRESS}
        <br />
        aquifert.com
      </footer>
    </div>
  );
}
