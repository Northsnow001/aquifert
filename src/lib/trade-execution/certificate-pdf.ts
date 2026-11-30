import "server-only";

import { readFile } from "fs/promises";
import path from "path";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import type { RedactionRule } from "@/lib/trade-execution/rules";

const LETTERHEAD = "Aquifert Limited · Company No. 14506592 · 71-75 Shelton Street, London WC2H 9JQ";

export type CertificateExtract = {
  product: string;
  origin: string;
  lab: string;
  results: string;
};

const kept = (rules: RedactionRule[], field: RedactionRule["field"]) => rules.find((rule) => rule.field === field)?.action !== "remove";

/** Aquifert copy only. Removed fields are left out. The supplier original is never copied into this file. */
export async function buildCertificatePdf(input: { type: "COA" | "COO" | "TDS"; reference: string; rules: RedactionRule[]; extracted: CertificateExtract }) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  doc.setProperties({ title: "", author: "", subject: "", keywords: "", creator: "" });
  try {
    const logo = await readFile(path.join(process.cwd(), "public", "brand", "logo-v2.png"));
    doc.addImage(`data:image/png;base64,${logo.toString("base64")}`, "PNG", 40, 32, 28, 36);
  } catch {
    /* The letterhead still identifies the copy. */
  }
  doc.setFontSize(11);
  doc.text("aquifert", 76, 54);
  doc.setFontSize(8);
  doc.setTextColor(90);
  doc.text(LETTERHEAD, 40, 78, { maxWidth: 520 });
  doc.setTextColor(12, 26, 46);
  doc.setFontSize(16);
  const title = input.type === "COA" ? "Certificate of analysis" : input.type === "COO" ? "Certificate of origin" : "Technical data sheet";
  doc.text(title, 40, 118);
  doc.setFontSize(10);
  const ref = displayRfqCode(input.reference);
  const lines = [`Trade reference: ${ref}`];
  if (kept(input.rules, "product") && input.extracted.product) lines.push(`Product: ${input.extracted.product}`);
  if (kept(input.rules, "country_of_origin") && input.extracted.origin) lines.push(`Country of origin: ${input.extracted.origin}`);
  if (kept(input.rules, "issuing_lab_cert_no") && input.extracted.lab) lines.push(`Issuing lab and certificate no.: ${input.extracted.lab}`);
  if (kept(input.rules, "test_results_methods") && input.extracted.results) lines.push(`Results and methods: ${input.extracted.results}`);
  if (input.type === "COO") lines.push("This Aquifert copy is for information. The original certificate of origin travels with the shipping documents.");
  doc.text(lines.join("\n"), 40, 148, { maxWidth: 520 });
  doc.setFontSize(8);
  doc.setTextColor(90);
  doc.text("Prepared by Aquifert Limited for the buyer. Supplier letterhead, name, address and signature are not on this copy.", 40, 800, { maxWidth: 520 });
  return new Uint8Array(doc.output("arraybuffer"));
}
