import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import { findDocUpload } from "@/lib/desk-hitl/doc-upload";
import { getDeskDeal } from "@/lib/desk-hitl/store";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";
import { UploadForm } from "./form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Upload a document | Aquifert", robots: { index: false, follow: false } };

const ADDRESS = "Aquifert Ltd · 71-75 Shelton Street, London WC2H 9JQ";

export default async function DocUploadPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const found = await findDocUpload(token);
  if (!found) {
    return (
      <Shell>
        <section className="rounded-2xl border border-line bg-white px-6 py-10 text-center shadow-sm">
          <h1 className="font-serif text-3xl text-navy-900">This link is not active</h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-muted">Ask the Aquifert desk to send the request again. The address in the email is the one that opens this page.</p>
        </section>
      </Shell>
    );
  }
  const deal = (await getDeskDeal(found.deal.id).catch(() => null)) ?? found.deal;
  const { link } = found;
  const facts = [
    ["Document", link.title],
    ["Enquiry", displayRfqCode(deal.requestId)],
    ["Product", deal.product || "—"],
    ["Specification", shownSpecification(deal.product, deal.specification || deal.execution?.specification || "") || "to confirm"],
    ["Quantity", deal.quantityMt ? `${deal.quantityMt} MT` : "—"],
  ];
  return (
    <Shell>
      <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
        <div className="border-b border-line-soft px-6 py-6 sm:px-8">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-teal-600">Document</p>
          <h1 className="mt-2 font-serif text-3xl text-navy-900 sm:text-4xl">Upload {link.title}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-2">Send the file on this page. It is added to the trade for the Aquifert desk.</p>
          <dl className="mt-5 grid gap-3 sm:grid-cols-5">
            {facts.map(([label, value]) => (
              <div key={label} className="rounded-xl bg-surface-subtle px-3 py-2.5">
                <dt className="text-[10px] font-extrabold uppercase tracking-wider text-ink-subtle">{label}</dt>
                <dd className="mt-1 text-sm font-semibold text-navy-900">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="px-6 py-6 sm:px-8">
          <UploadForm token={token} />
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
