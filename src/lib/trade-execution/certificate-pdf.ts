import "server-only";

import { readFile } from "fs/promises";
import path from "path";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { displayRfqCode } from "@/lib/trade/rfq-code";
import type { RedactionRule } from "@/lib/trade-execution/rules";
import { linesFromItems, reportIsUseful, tidyReport } from "@/lib/trade-execution/certificate-text";
import { applyRebrand, rebrandSwaps } from "@/lib/trade-execution/rebrand";
import { renderCertificatePdf, type CertificateModel } from "@/lib/trade-execution/certificate-template";

const LETTERHEAD = "Aquifert Limited · Company No. 14506592 · 71-75 Shelton Street, London WC2H 9JQ";
const PAGE_W = 595.28;
const PAGE_H = 841.89;

export type CertificateExtract = {
  product: string;
  origin: string;
  lab: string;
  results: string;
};

const kept = (rules: RedactionRule[], field: RedactionRule["field"]) => rules.find((rule) => rule.field === field)?.action !== "remove";

const pdfSafe = (value: string) =>
  value
    .replace(/≥/g, ">=")
    .replace(/≤/g, "<=")
    .replace(/[–—]/g, "-")
    .replace(/·/g, " | ")
    .replace(/[“”]/g, "\"")
    .replace(/[‘’]/g, "'")
    .replace(/[^\n\r\t\x20-\x7E]/g, "")
    .replace(/[ \t]{2,}/g, " ");

const isPdf = (bytes: Uint8Array) => bytes.length > 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;

/** Reads the supplier PDF as lines, using the font encoding instead of raw font names. */
export async function extractPdfText(bytes: Uint8Array, max = 6000): Promise<string> {
  try {
    const { extractTextItems } = await import("unpdf");
    // PDF.js takes ownership of the bytes it is given, so conversion reads a private copy.
    const { items } = await extractTextItems(Uint8Array.from(bytes));
    const pages = items.map((page) => linesFromItems(page));
    return tidyReport(pages.filter(Boolean).join("\n\n")).slice(0, max);
  } catch (error) {
    console.error("[certificate] text", error);
    return "";
  }
}

const shortFields = (details: { label: string; value: string }[] | undefined) =>
  (details ?? []).filter((field) => {
    const value = field.value.trim();
    return value.length > 0 && value.length <= 80 && !value.includes("\n") && !/adobe\s*ucs/i.test(value);
  });

function buyerReport(report: string, supplierName?: string) {
  if (!report) return "";
  return applyRebrand(report, rebrandSwaps(report, { name: supplierName }));
}

const reportBody = (details: { label: string; value: string }[] | undefined, body?: string) => {
  if (body && reportIsUseful(body)) return tidyReport(body).slice(0, 6000);
  const long = (details ?? []).find((field) => field.value.includes("\n") || field.value.length > 80);
  return long && reportIsUseful(long.value) ? tidyReport(long.value).slice(0, 6000) : "";
};

/** Typesets the Aquifert COA or TDS from the template fields. The supplier page is not embedded. */
export async function buildStructuredCertificate(model: CertificateModel) {
  let logo: Uint8Array | undefined;
  try {
    logo = new Uint8Array(await readFile(path.join(process.cwd(), "public", "brand", "logo-v2.png")));
  } catch (error) {
    console.error("[certificate] logo", error);
  }
  return renderCertificatePdf(model, logo);
}

/** Aquifert copy. The supplier pages stay in the frame. Edited fields are the record that follows them. */
export async function buildCertificatePdf(input: {
  type: "COA" | "COO" | "TDS";
  reference: string;
  rules: RedactionRule[];
  extracted: CertificateExtract;
  details?: { label: string; value: string }[];
  body?: string;
  source?: Uint8Array;
  supplierName?: string;
}) {
  const source = input.source && isPdf(input.source) ? input.source : null;
  if (source) {
    try {
      return await composeFromSource(input, source);
    } catch (error) {
      console.error("[certificate] compose", error);
    }
  }
  return composeFromText(input);
}

async function composeFromSource(
  input: {
    type: "COA" | "COO" | "TDS";
    reference: string;
    details?: { label: string; value: string }[];
    body?: string;
    supplierName?: string;
  },
  source: Uint8Array,
) {
  const src = await PDFDocument.load(source.slice(), { ignoreEncryption: true });
  const out = await PDFDocument.create();
  out.setTitle("");
  out.setAuthor("Aquifert Limited");
  out.setSubject("");
  out.setCreator("");
  out.setProducer("");
  const font = await out.embedFont(StandardFonts.Helvetica);
  const bold = await out.embedFont(StandardFonts.HelveticaBold);
  let logo: Awaited<ReturnType<typeof out.embedPng>> | null = null;
  try {
    logo = await out.embedPng(await readFile(path.join(process.cwd(), "public", "brand", "logo-v2.png")));
  } catch {
    logo = null;
  }
  const navy = rgb(12 / 255, 26 / 255, 46 / 255);
  const green = rgb(14 / 255, 91 / 255, 69 / 255);
  const grey = rgb(0.4, 0.45, 0.48);
  const title = input.type === "COA" ? "Certificate of analysis" : input.type === "COO" ? "Certificate of origin" : "Technical data sheet";
  const reference = `Trade reference: ${displayRfqCode(input.reference)}`;
  const shorts = shortFields(input.details).slice(0, 4);
  const pages = src.getPages();
  for (let index = 0; index < pages.length; index += 1) {
    const srcPage = pages[index]!;
    const size = srcPage.getSize();
    const embedded = await out.embedPage(srcPage, {
      left: 0,
      bottom: 0,
      right: size.width,
      top: size.height * 0.84,
    });
    const page = out.addPage([PAGE_W, PAGE_H]);
    const headerH = index === 0 ? 102 + shorts.length * 12 : 46;
    const footerH = 22;
    const boxW = PAGE_W - 48;
    const boxH = PAGE_H - headerH - footerH - 8;
    const scale = Math.min(boxW / embedded.width, boxH / embedded.height);
    const drawnW = embedded.width * scale;
    const drawnH = embedded.height * scale;
    page.drawPage(embedded, {
      x: (PAGE_W - drawnW) / 2,
      y: footerH + (boxH - drawnH) / 2,
      xScale: scale,
      yScale: scale,
    });
    page.drawRectangle({ x: 0, y: PAGE_H - headerH, width: PAGE_W, height: headerH, color: rgb(1, 1, 1) });
    page.drawRectangle({ x: 40, y: PAGE_H - headerH, width: PAGE_W - 80, height: 1.2, color: green });
    if (logo) page.drawImage(logo, { x: 40, y: PAGE_H - 42, width: 22, height: 28 });
    page.drawText("aquifert", { x: 68, y: PAGE_H - 32, size: 12, font: bold, color: navy });
    if (index > 0) page.drawText(pdfSafe(`${title} · ${displayRfqCode(input.reference)}`), { x: 140, y: PAGE_H - 30, size: 9, font, color: grey });
    if (index === 0) {
      page.drawText(pdfSafe(LETTERHEAD), { x: 40, y: PAGE_H - 56, size: 7.5, font, color: grey, maxWidth: 515 });
      page.drawText(title, { x: 40, y: PAGE_H - 74, size: 13, font: bold, color: navy });
      page.drawText(pdfSafe(reference), { x: 40, y: PAGE_H - 90, size: 9, font, color: navy });
      shorts.forEach((field, fieldIndex) => {
        page.drawText(pdfSafe(`${field.label}: ${field.value.trim()}`), {
          x: 40,
          y: PAGE_H - 104 - fieldIndex * 12,
          size: 9,
          font,
          color: navy,
          maxWidth: 515,
        });
      });
    }
    page.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: footerH, color: rgb(1, 1, 1) });
    page.drawText("Prepared by Aquifert Limited for the buyer.", { x: 40, y: 8, size: 7.5, font, color: grey });
  }
  const report = buyerReport(reportBody(input.details, input.body), input.supplierName);
  if (report) addRecord(out, font, bold, title, reference, shorts, report);
  return new Uint8Array(await out.save());
}

function addRecord(
  out: PDFDocument,
  font: Awaited<ReturnType<PDFDocument["embedFont"]>>,
  bold: Awaited<ReturnType<PDFDocument["embedFont"]>>,
  title: string,
  reference: string,
  shorts: { label: string; value: string }[],
  report: string,
) {
  const navy = rgb(12 / 255, 26 / 255, 46 / 255);
  const grey = rgb(0.4, 0.45, 0.48);
  const lines: { text: string; size: number; bold?: boolean }[] = [
    { text: title, size: 14, bold: true },
    { text: reference, size: 10 },
  ];
  for (const field of shorts) lines.push({ text: `${field.label}: ${field.value.trim()}`, size: 10 });
  if (report) {
    lines.push({ text: "Report", size: 12, bold: true });
    for (const paragraph of pdfSafe(report).split("\n")) {
      const words = paragraph.split(/\s+/).filter(Boolean);
      if (!words.length) {
        lines.push({ text: "", size: 9 });
        continue;
      }
      let current = "";
      for (const word of words) {
        const next = current ? `${current} ${word}` : word;
        if (font.widthOfTextAtSize(next, 9) > 515 && current) {
          lines.push({ text: current, size: 9 });
          current = word;
        } else current = next;
      }
      if (current) lines.push({ text: current, size: 9 });
    }
  }
  let page = out.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - 48;
  const paintHead = () => {
    page.drawText("aquifert", { x: 40, y: PAGE_H - 32, size: 11, font: bold, color: navy });
    y = PAGE_H - 56;
  };
  paintHead();
  for (const line of lines) {
    if (y < 48) {
      page = out.addPage([PAGE_W, PAGE_H]);
      paintHead();
    }
    if (line.text) page.drawText(pdfSafe(line.text).slice(0, 240), { x: 40, y, size: line.size, font: line.bold ? bold : font, color: line.bold ? navy : grey });
    y -= line.size + 5;
  }
}

async function composeFromText(input: {
  type: "COA" | "COO" | "TDS";
  reference: string;
  rules: RedactionRule[];
  extracted: CertificateExtract;
  details?: { label: string; value: string }[];
  body?: string;
  supplierName?: string;
}) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  doc.setProperties({ title: "", author: "Aquifert Limited", subject: "", keywords: "", creator: "" });
  let logo: string | null = null;
  try {
    logo = `data:image/png;base64,${(await readFile(path.join(process.cwd(), "public", "brand", "logo-v2.png"))).toString("base64")}`;
  } catch {
    logo = null;
  }
  const title = input.type === "COA" ? "Certificate of analysis" : input.type === "COO" ? "Certificate of origin" : "Technical data sheet";
  const shorts = shortFields(input.details);
  const lines = [`Trade reference: ${displayRfqCode(input.reference)}`];
  if (shorts.length) lines.push(...shorts.map((field) => `${field.label}: ${field.value.trim()}`));
  else {
    if (kept(input.rules, "product") && input.extracted.product) lines.push(`Product: ${input.extracted.product}`);
    if (kept(input.rules, "country_of_origin") && input.extracted.origin) lines.push(`Country of origin: ${input.extracted.origin}`);
    if (kept(input.rules, "issuing_lab_cert_no") && input.extracted.lab) lines.push(`Issuing lab and certificate no.: ${input.extracted.lab}`);
    if (kept(input.rules, "test_results_methods") && input.extracted.results && reportIsUseful(input.extracted.results)) lines.push(input.extracted.results);
  }
  if (input.type === "COO") lines.push("This Aquifert copy is for information. The original certificate of origin travels with the shipping documents.");
  const body = reportBody(input.details, input.body);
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
  const write = (text: string, size: number) => {
    doc.setFontSize(size);
    doc.setTextColor(12, 26, 46);
    for (const line of doc.splitTextToSize(pdfSafe(text), 515) as string[]) {
      if (!line) continue;
      if (y > 780) {
        doc.addPage();
        pageHead();
      }
      doc.text(line, 40, y);
      y += size + 4;
    }
  };
  for (const line of lines) write(line, 11);
  if (body) {
    y += 10;
    write("Report", 12);
    y += 2;
    write(buyerReport(body, input.supplierName), 10);
  }
  doc.setFontSize(8);
  doc.setTextColor(90);
  doc.text("Prepared by Aquifert Limited for the buyer.", 40, 820, { maxWidth: 520 });
  return new Uint8Array(doc.output("arraybuffer"));
}
