"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { moveTrackerAction, requestCertificateAction, saveCertificateAction, sendDocumentsAction, setVisibilityAction, uploadCertificateAction } from "@/app/admin/(console)/desk/execution/actions";
import { saveCadenceAction } from "@/app/admin/(console)/desk/follow-up-actions";
import { buyerLabel } from "@/components/admin/desk-shortlists/present";
import type { ExecutionActions } from "@/components/trade-design/actions";
import { SupplierReplyBoard } from "@/components/admin/desk-shortlists/supplier-requests";
import { CertificatesTab } from "@/components/trade-design/features/trade-execution/certificates/CertificatesTab";
import { DocumentsTab } from "@/components/trade-design/features/trade-execution/documents/DocumentsTab";
import { HistoryTab } from "@/components/trade-design/features/trade-execution/HistoryTab";
import { SendTab } from "@/components/trade-design/features/trade-execution/send/SendTab";
import { TrackingTab } from "@/components/trade-design/features/trade-execution/tracking/TrackingTab";
import { WorkspaceHeader, type WorkspaceTab } from "@/components/trade-design/features/trade-execution/WorkspaceHeader";
import { Breadcrumb } from "@/components/trade-design/features/shared/Breadcrumb";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/trade-design/ui/tabs";
import type { AuditEvent, Certificate, CertificateType, Channel, DocGroupKey, ExecutionDocument, ExecutionTrade, RedactionRule, TrackerStepNumber } from "@/components/trade-design/types";
import { selectedOffer } from "@/lib/desk-hitl/logic";
import { CADENCE_FREQUENCIES, type CadenceFrequency, type DeskDeal } from "@/lib/desk-hitl/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import { documentCatalogue, type CatalogDoc } from "@/lib/trade-execution/documents";
import { ExecutionGuide } from "@/components/admin/trade-execution/execution-guide";
import { FinalDocumentsPanel } from "@/components/admin/trade-execution/final-documents-panel";
import { TradeCompletedPanel } from "@/components/admin/trade-execution/trade-completed-panel";
import { finalAnswer } from "@/lib/trade-execution/final-documents";
import type { AuditRow, CertificateRow } from "@/lib/trade-execution/persist";
import { normaliseRules, type RedactionRule as StoredRule } from "@/lib/trade-execution/rules";
import { isTrackerStep } from "@/lib/trade-execution/tracker";
import type { SopKyc } from "@/lib/trade-execution/sop";

const GROUPS: Record<CatalogDoc["group"], DocGroupKey> = {
  "Contract and payment": "contract",
  "Supplier order": "supplier",
  "Quality and origin": "quality",
  Shipping: "shipping",
};

const CERTS: CertificateType[] = ["COA", "COO", "TDS"];
const CERT_NAME: Record<CertificateType, string> = { COA: "Certificate of analysis", COO: "Certificate of origin", TDS: "Technical data sheet", FINAL_COA: "Final COA", FINAL_TDS: "Final TDS" };

function initials(name: string) {
  const parts = name.split(/\s+/).filter(Boolean);
  return `${(parts[0]?.[0] || "A").toUpperCase()}${(parts[1]?.[0] || "").toUpperCase()}`;
}

function asChannel(value: string | null | undefined): Channel {
  if (value === "WeChat" || value === "WhatsApp" || value === "Email" || value === "System" || value === "Desk") return value;
  if (value === "whatsapp") return "WhatsApp";
  if (value === "email") return "Email";
  return "Desk";
}

function stepOf(step: number | null): TrackerStepNumber {
  return isTrackerStep(step ?? 0) ? step as TrackerStepNumber : 1;
}

function storedRules(rules: RedactionRule[]) {
  return rules.map((rule) => ({ field: rule.key, label: rule.label, action: rule.action === "keep" ? "keep" : "remove", locked: rule.locked }));
}

function designRules(raw: unknown): RedactionRule[] {
  const incoming = Array.isArray(raw) ? (raw as StoredRule[]) : [];
  return normaliseRules(incoming).map((rule) => ({ key: rule.field, label: rule.label, action: rule.action, locked: rule.locked }));
}

const SOP_FROM_TABLE: Record<string, string> = {
  proforma_invoice: "proforma_invoice",
  sales_contract: "sales_contract",
  purchase_order: "purchase_order",
  documentary_instructions: "documentary_instructions",
  supplier_proforma: "supplier_proforma",
  coa: "coa",
  tds: "tds",
  coo: "coo",
  packing_list: "packing_list",
  commercial_invoice: "commercial_invoice",
  bill_of_lading: "draft_bl",
};

export function ExecutionWorkspace({ deal, step, visible, certs, audits, kyc }: { deal: DeskDeal; step: number | null; visible: Record<string, boolean>; certs: CertificateRow[]; audits: AuditRow[]; kyc: SopKyc }) {
  const router = useRouter();
  const [tab, setTab] = useState<WorkspaceTab>("documents");
  const [guideMail, setGuideMail] = useState<{ docId: string; action: "Request" | "Send" | "Chase" } | null>(null);
  const [sendTo, setSendTo] = useState<"buyer" | "supplier">("buyer");
  const [draftRules, setDraftRules] = useState<Partial<Record<CertificateType, RedactionRule[]>>>({});
  const [, start] = useTransition();
  const offer = deal.offers.find((item) => {
    const answers = item.qualityAnswers;
    return Boolean(answers?.coa?.destination === "trade_execution" || answers?.tds?.destination === "trade_execution" || answers?.photos?.destination === "trade_execution" || item.firmOfferAnswer?.destination === "trade_execution");
  }) ?? selectedOffer(deal);
  const reference = displayRfqCode(deal.requestId);
  const approved = new Set(certs.filter((row) => row.state === "approved").map((row) => row.cert_type));
  const catalogue = documentCatalogue(deal, approved);

  const run = (work: () => Promise<{ ok: boolean; message?: string }>) => start(async () => {
    const result = await work();
    if (!result.ok) { toast.error(result.message || "That did not work."); return; }
    toast.success(result.message || "Saved.");
    router.refresh();
  });

  const trade = useMemo(() => toTrade({ deal, step, visible, certs, audits, catalogue, draftRules, reference, supplierName: offer?.supplierName || "Supplier", supplierEmail: offer?.supplierEmail || "" }), [deal, step, visible, certs, audits, catalogue, draftRules, reference, offer]);

  const buyerDocs = trade.documents.filter((doc) => !["not_for_party", "not_needed"].includes(doc.buyerCopy.status));
  const supplierDocs = trade.documents.filter((doc) => !["not_for_party", "not_needed"].includes(doc.supplierCopy.status));
  const buyerSent = buyerDocs.filter((doc) => ["sent", "accepted", "ready"].includes(doc.buyerCopy.status) && doc.buyerVisible).length;
  const supplierSent = supplierDocs.filter((doc) => ["sent", "accepted", "ready"].includes(doc.supplierCopy.status)).length;

  const actions: ExecutionActions = {
    toggleVisible: (docId) => {
      const doc = catalogue.find((item) => item.id === docId);
      const on = visible[docId] ?? doc?.defaultVisible ?? false;
      run(() => setVisibilityAction(deal.id, docId, !on));
    },
    showAllReady: () => start(async () => {
      for (const doc of catalogue) {
        const on = visible[doc.id] ?? doc.defaultVisible;
        if (on || doc.buyerCopy !== "ready" || !doc.buyerSafe) continue;
        const result = await setVisibilityAction(deal.id, doc.id, true);
        if (!result.ok) { toast.error(result.message); return; }
      }
      toast.success("Ready documents are now visible to the buyer.");
      router.refresh();
    }),
    approve: (cert) => run(() => saveCertificateAction({ id: deal.id, type: cert, state: "approved", rulesJson: JSON.stringify(storedRules(draftRules[cert] ?? designRules(certs.find((row) => row.cert_type === cert)?.rules))) })),
    upload: (cert, file) => {
      const form = new FormData();
      form.set("id", deal.id);
      form.set("type", cert);
      if (file) form.set("file", file);
      form.set("product", deal.product);
      form.set("origin", deal.execution?.origin || "");
      form.set("rules", JSON.stringify(storedRules(draftRules[cert] ?? designRules(undefined))));
      run(() => uploadCertificateAction(form));
    },
    request: (cert) => {
      if (cert !== "COA" && cert !== "COO" && cert !== "TDS") return;
      run(() => requestCertificateAction(deal.id, cert));
    },
    setRule: (cert, key, action) => setDraftRules((current) => {
      const rules = current[cert] ?? designRules(certs.find((row) => row.cert_type === cert)?.rules);
      return { ...current, [cert]: rules.map((rule) => rule.key === key ? { ...rule, action } : rule) };
    }),
    moveStep: (by) => {
      const target = Math.min(10, Math.max(1, (step ?? 1) + by));
      run(() => moveTrackerAction(deal.id, target));
    },
    setCadence: (id, patch) => {
      const current = id === "supplier" ? deal.followUp?.supplierCadence : deal.followUp?.buyerCadence;
      const frequency = (patch.frequency && (CADENCE_FREQUENCIES as readonly string[]).includes(patch.frequency) ? patch.frequency : current?.frequency || "Every 2 days") as CadenceFrequency;
      run(() => saveCadenceAction({ id: deal.id, audience: id, enabled: patch.enabled ?? current?.enabled ?? true, frequency, subject: current?.subject || `${reference} | Update`, body: current?.body || `Update on ${reference}.` }));
    },
    log: () => undefined,
    deliver: (input) => run(() => sendDocumentsAction({ id: deal.id, recipient: input.recipient, to: input.to, subject: input.subject, body: input.body, documentIds: input.ids, mode: "send_now", key: `${deal.id}:${input.recipient}:${input.ids.join(",")}:${input.subject}` })),
  };

  const goTo = (next: "certificates" | "send", recipient?: "buyer" | "supplier") => {
    if (recipient) setSendTo(recipient);
    setTab(next);
  };

  return (
    <div className="aq-trade flex flex-col gap-5">
      <Breadcrumb items={[{ label: "Trade execution", to: "/admin/desk/execution" }, { label: reference, mono: true }]} />
      <WorkspaceHeader trade={trade} stats={{ buyerSent, buyerTotal: buyerDocs.length, supplierSent, supplierTotal: supplierDocs.length, certsApproved: approved.size }} tabHref={(next) => `#${next}`} onNavigate={setTab} messageHref={`/admin/desk/${deal.id}?conversation=buyer#buyer-thread`} />
      <Tabs value={tab} onValueChange={(value) => setTab(value as WorkspaceTab)} className="flex flex-col">
        <TabsList id="trade-sections" aria-label="Trade execution sections">
          {(["documents", "certificates", "send", "tracking", "history"] as const).map((item) => (
            <TabsTrigger key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}{item === "documents" ? ` ${trade.documents.length}` : item === "certificates" ? " 3" : ""}</TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="documents">
          <div className="flex flex-col gap-4">
            <FinalDocumentsPanel deal={deal} certs={certs} run={run} />
            <ExecutionGuide deal={deal} kyc={kyc} composeRequest={guideMail} onComposeHandled={() => setGuideMail(null)} />
            <DocumentsTab trade={trade} actions={actions} goTo={goTo} onGuideAction={(docId, action) => {
              const mapped = SOP_FROM_TABLE[docId];
              if (!mapped || (action !== "Request" && action !== "Send" && action !== "Chase")) return;
              setGuideMail({ docId: mapped, action });
              setTab("documents");
            }} />
          </div>
        </TabsContent>
        <TabsContent value="certificates">
          <SupplierReplyBoard deal={deal} offer={offer ?? null} onlyExecution />
          <CertificatesTab trade={trade} actions={actions} />
        </TabsContent>
        <TabsContent value="send"><SendTab key={sendTo} trade={trade} actions={actions} initialRecipient={sendTo} /></TabsContent>
        <TabsContent value="tracking">
          <div className="flex flex-col gap-4">
            <TrackingTab trade={trade} actions={actions} onCertificates={() => setTab("certificates")} />
            <TradeCompletedPanel outstanding={completionOutstanding(deal, certs, step)} />
          </div>
        </TabsContent>
        <TabsContent value="history"><HistoryTab events={trade.history} /></TabsContent>
      </Tabs>
    </div>
  );
}

function toTrade(input: { deal: DeskDeal; step: number | null; visible: Record<string, boolean>; certs: CertificateRow[]; audits: AuditRow[]; catalogue: CatalogDoc[]; draftRules: Partial<Record<CertificateType, RedactionRule[]>>; reference: string; supplierName: string; supplierEmail: string }): ExecutionTrade {
  const { deal, step, visible, certs, audits, catalogue, draftRules, reference, supplierName, supplierEmail } = input;
  const documents: ExecutionDocument[] = catalogue.map((doc) => ({
    id: doc.id,
    group: GROUPS[doc.group],
    name: doc.name,
    reference,
    format: "PDF",
    madeBy: doc.madeBy,
    buyerCopy: { status: doc.buyerCopy, note: doc.buyerNote },
    supplierCopy: { status: doc.supplierCopy, note: doc.supplierNote },
    certificate: doc.certificate ?? undefined,
    buyerVisible: Boolean(visible[doc.id] ?? doc.defaultVisible) && doc.buyerSafe,
    href: doc.href,
  }));
  const certificates: Certificate[] = CERTS.map((type) => {
    const row = certs.find((item) => item.cert_type === type);
    const extracted = (row?.extracted ?? {}) as { product?: string; origin?: string; lab?: string; results?: string };
    return {
      type,
      name: CERT_NAME[type],
      fileName: row?.original_path || `${type}.pdf`,
      title: CERT_NAME[type],
      official: row?.state === "approved",
      fields: [
        { label: "Product", value: extracted.product || deal.product, rule: "product" },
        { label: "Origin", value: extracted.origin || deal.execution?.origin || "—", rule: "country_of_origin" },
        { label: "Issuing lab", value: extracted.lab || "—", rule: "issuing_lab_cert_no" },
      ],
      results: extracted.results ? [{ parameter: "Results", method: "—", specification: "—", result: extracted.results }] : [],
      rules: draftRules[type] ?? designRules(row?.rules),
      footer: "Aquifert copy. Supplier name, cost and letterhead stay on the desk.",
    };
  });
  const buyer = buyerLabel(deal);
  const history: AuditEvent[] = [
    ...deal.messages.map((message) => ({ id: message.id, at: message.at, channel: asChannel(message.channel), actor: message.from === "buyer" ? buyer : "Desk", what: message.text, area: "Trade Negotiation" })),
    ...audits.map((row) => ({ id: row.id, at: row.at, channel: asChannel(row.channel), actor: row.actor || "Desk", what: row.what, detail: row.detail || undefined, area: row.area || "Trade execution" })),
  ];
  const follow = deal.followUp;
  return {
    id: deal.id,
    reference,
    title: deal.product,
    subtitle: [`Specification: ${deal.specification || "to confirm"}`, `${deal.incoterm || "Incoterm to confirm"} → ${deal.destination || "destination to confirm"}`].join(" · "),
    shortLabel: `${deal.incoterm || "Trade"} ${deal.quantityMt ?? ""}`.trim(),
    buyerPricePerMT: deal.buyerPrice ?? 0,
    supplierCostPerMT: selectedOffer(deal)?.unitPrice ?? 0,
    buyer: { name: buyer, email: deal.buyerEmail || "", initials: initials(buyer) },
    supplier: { name: supplierName, email: supplierEmail, initials: initials(supplierName) },
    trackerStep: stepOf(step),
    documents,
    certificates,
    approved: { COA: approvedOf(certs, "COA"), COO: approvedOf(certs, "COO"), TDS: approvedOf(certs, "TDS"), FINAL_COA: approvedOf(certs, "FINAL_COA"), FINAL_TDS: approvedOf(certs, "FINAL_TDS") },
    uploaded: { COA: uploadedOf(certs, "COA"), COO: uploadedOf(certs, "COO"), TDS: uploadedOf(certs, "TDS"), FINAL_COA: uploadedOf(certs, "FINAL_COA"), FINAL_TDS: uploadedOf(certs, "FINAL_TDS") },
    cadences: [
      cadence("supplier", "Supplier updates", supplierEmail, follow?.supplierCadence),
      cadence("buyer", "Buyer updates", deal.buyerEmail || "", follow?.buyerCadence, true),
    ],
    replies: deal.messages.filter((message) => message.from === "buyer").map((message) => ({ id: message.id, from: "buyer" as const, name: buyer, initials: initials(buyer), channel: "Email" as const, at: message.at, text: message.text, action: "Update tracker" })),
    history,
  };
}

function completionOutstanding(deal: DeskDeal, certs: CertificateRow[], step: number | null) {
  const offer = selectedOffer(deal);
  const items: string[] = [];
  if (!finalAnswer(offer, "final_coa")) items.push("Final COA has not been uploaded.");
  if (!finalAnswer(offer, "final_tds")) items.push("Final TDS has not been uploaded.");
  if (!certs.some((row) => row.cert_type === "FINAL_COA" && row.state === "approved")) items.push("Final COA Aquifert copy is not approved.");
  if (!certs.some((row) => row.cert_type === "FINAL_TDS" && row.state === "approved")) items.push("Final TDS Aquifert copy is not approved.");
  if (!deal.buyerVisible?.final_coa) items.push("Final COA has not been sent to the buyer.");
  if (!deal.buyerVisible?.final_tds) items.push("Final TDS has not been sent to the buyer.");
  if ((step ?? 0) < 10) items.push("The tracker is not yet on Trade closed.");
  items.push("Cadence emails are not recorded as a required set, so completion stays closed until that record exists.");
  return items;
}

function approvedOf(certs: CertificateRow[], type: CertificateType) {
  return certs.some((row) => row.cert_type === type && row.state === "approved");
}

function uploadedOf(certs: CertificateRow[], type: CertificateType) {
  return certs.some((row) => row.cert_type === type && (row.state === "approved" || row.state === "ready_to_review" || Boolean(row.original_path)));
}

function cadence(id: "supplier" | "buyer", title: string, to: string, current: { enabled: boolean; frequency: string; subject: string; body: string; nextRunAt: string | null } | undefined, locked = false) {
  return {
    id,
    title,
    to,
    frequency: current?.frequency || "Every 2 days",
    frequencies: [...CADENCE_FREQUENCIES],
    enabled: current?.enabled ?? false,
    nextRun: current?.nextRunAt || "Not scheduled",
    subject: current?.subject || "",
    body: current?.body || "",
    onStepChange: id === "buyer",
    locked,
  };
}
