import "server-only";

import { inflateSync } from "node:zlib";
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

const decodeLiteral = (value: string) =>
  value
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\r")
    .replace(/\\t/g, "\t")
    .replace(/\\(.)/g, "$1");

/** Pulls readable text out of a supplier PDF so the Aquifert copy can keep the report. */
export function extractPdfText(bytes: Uint8Array): string {
  const latin = Buffer.from(bytes).toString("latin1");
  const chunks: string[] = [];
  const re = /stream\r?\n([\s\S]*?)endstream/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(latin))) {
    const header = latin.slice(Math.max(0, match.index - 240), match.index);
    let content = match[1] ?? "";
    if (/FlateDecode/.test(header)) {
      try {
        content = inflateSync(Buffer.from(content, "latin1")).toString("latin1");
      } catch {
        continue;
      }
    }
    const found: string[] = [];
    for (const hit of content.matchAll(/\((?:\\.|[^\\)]){2,400}\)/g)) found.push(decodeLiteral(hit[0].slice(1, -1)));
    const piece = found.join(" ").replace(/[^\S\n]+/g, " ").trim();
    if (/[A-Za-z]{3,}/.test(piece)) chunks.push(piece);
  }
  return chunks.join("\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, 4000);
}

/** Aquifert copy only. Removed fields are left out. The supplier original is never copied into this file. */
export async function buildCertificatePdf(input: {
  type: "COA" | "COO" | "TDS";
  reference: string;
  rules: RedactionRule[];
  extracted: CertificateExtract;
  details?: { label: string; value: string }[];
  body?: string;
}) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  doc.setProperties({ title: "", author: "", subject: "", keywords: "", creator: "" });
  const paintHeader = () => {
    try {
      /* Logo is read once below and reused. */
    } catch {
      /* The letterhead still identifies the copy. */
    }
  };
  let logo: string | null = null;
  try {
    logo = `data:image/png;base64,${(await readFile(path.join(process.cwd(), "public", "brand", "logo-v2.png"))).toString("base64")}`;
  } catch {
    logo = null;
  }
  const title = input.type === "COA" ? "Certificate of analysis" : input.type === "COO" ? "Certificate of origin" : "Technical data sheet";
  const details = (input.details ?? []).filter((field) => field.value.trim());
  const lines = details.length
    ? [`Trade reference: ${displayRfqCode(input.reference)}`, ...details.map((field) => `${field.label}: ${field.value.trim()}`)]
    : [`Trade reference: ${displayRfqCode(input.reference)}`];
  if (!details.length) {
    if (kept(input.rules, "product") && input.extracted.product) lines.push(`Product: ${input.extracted.product}`);
    if (kept(input.rules, "country_of_origin") && input.extracted.origin) lines.push(`Country of origin: ${input.extracted.origin}`);
    if (kept(input.rules, "issuing_lab_cert_no") && input.extracted.lab) lines.push(`Issuing lab and certificate no.: ${input.extracted.lab}`);
    if (kept(input.rules, "test_results_methods") && input.extracted.results) lines.push(`Results and methods: ${input.extracted.results}`);
  }
  if (input.type === "COO") lines.push("This Aquifert copy is for information. The original certificate of origin travels with the shipping documents.");
  const body = input.body?.trim() && !lines.some((line) => line.includes(input.body!.trim().slice(0, 80))) ? input.body.trim() : "";
  let y = 148;
  const pageHead = () => {
    if (logo) doc.addImage(logo, "PNG", 40, 32, 28, 36);
    doc.setFontSize(11);
    doc.setTextColor(12, 26, 46);
    doc.text("aquifert", 76, 54);
    doc.setFontSize(8);
    doc.setTextColor(90);
    doc.text(LETTERHEAD, 40, 78, { maxWidth: 520 });
    doc.setTextColor(12, 26, 46);
    doc.setFontSize(16);
    doc.text(title, 40, 118);
    y = 148;
  };
  pageHead();
  paintHeader();
  const write = (text: string, size: number) => {
    doc.setFontSize(size);
    doc.setTextColor(12, 26, 46);
    for (const line of doc.splitTextToSize(text, 515) as string[]) {
      if (y > 760) {
        doc.addPage();
        pageHead();
      }
      doc.text(line, 40, y);
      y += size + 5;
    }
  };
  for (const line of lines) write(line, 11);
  if (body) {
    y += 8;
    write(body, 10);
  }
  if (y > 760) {
    doc.addPage();
    pageHead();
  }
  doc.setFontSize(8);
  doc.setTextColor(90);
  doc.text("Prepared by Aquifert Limited for the buyer. Supplier letterhead, name, address and signature are not on this copy.", 40, 800, { maxWidth: 520 });
  return new Uint8Array(doc.output("arraybuffer"));
}
