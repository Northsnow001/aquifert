import "server-only";

import { readFile } from "fs/promises";
import path from "path";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { splitBodyTables, type StudioTable } from "@/lib/document-studio/tables";
import { applyRebrand, rebrandSwaps } from "@/lib/trade-execution/rebrand";

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const FOOTER = ["Aquifert Limited", "71-75 Shelton Street, Covent Garden, London WC2H 9JQ, United Kingdom", "mol@aquifert.com | www.aquifert.com"];

const pdfSafe = (value: string) =>
  value
    .replace(/≥/g, ">=")
    .replace(/≤/g, "<=")
    .replace(/[–—]/g, "-")
    .replace(/[“”]/g, "\"")
    .replace(/[‘’]/g, "'")
    .replace(/[^\n\r\t\x20-\x7E]/g, " ")
    .replace(/[ \t]{2,}/g, " ");

/** Takes supplier contact details off the text and puts Aquifert's in their place. */
export function rebrandSupplierText(report: string, supplier: { name?: string; email?: string }) {
  let next = applyRebrand(report, rebrandSwaps(report, supplier));
  const name = supplier.name?.trim() ?? "";
  if (name.length > 2) next = next.replace(new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "Aquifert Limited");
  next = next.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, (email) => (email.toLowerCase().endsWith("@aquifert.com") ? email : "mol@aquifert.com"));
  next = next.replace(/(?:\+\d{1,3}[\s.-]*)?(?:\(?\d{2,4}\)?[\s.-]+)\d{3,4}(?:[\s.-]*\d{2,4})+/g, (phone) => (phone.replace(/\D/g, "").length >= 8 ? "+44 (0)7401 608015" : phone));
  next = next.replace(/https?:\/\/(?!(?:[a-z0-9-]+\.)*aquifert\.com)\S+/gi, "www.aquifert.com");
  next = next.replace(/www\.(?!aquifert\.com)\S+/gi, "www.aquifert.com");
  return pdfSafe(next).replace(/\n{3,}/g, "\n\n").trim();
}

/** A new PDF. The supplier pages are not embedded, so their logo cannot travel with the copy. */
export async function buildRebrandedPdf(input: { title: string; reference: string; text: string; tables?: StudioTable[] }) {
  const doc = await PDFDocument.create();
  doc.setTitle(input.title);
  doc.setAuthor("Aquifert Limited");
  doc.setCreator("");
  doc.setProducer("");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let logo: Awaited<ReturnType<typeof doc.embedPng>> | null = null;
  try {
    logo = await doc.embedPng(await readFile(path.join(process.cwd(), "public", "brand", "logo-v2.png")));
  } catch (error) {
    console.error("[document-convert] logo", error);
  }
  const navy = rgb(7 / 255, 30 / 255, 54 / 255);
  const green = rgb(23 / 255, 143 / 255, 107 / 255);
  const grey = rgb(0.35, 0.4, 0.46);
  const wrap = (value: string, width: number, size: number, face = font) => {
    const words = pdfSafe(value).split(/\s+/).filter(Boolean);
    if (!words.length) return [""];
    const lines: string[] = [];
    let current = "";
    for (const word of words) {
      const joined = current ? `${current} ${word}` : word;
      if (face.widthOfTextAtSize(joined, size) > width && current) {
        lines.push(current);
        current = word;
      } else current = joined;
    }
    if (current) lines.push(current);
    return lines;
  };
  let page = doc.addPage([PAGE_W, PAGE_H]);
  const paint = () => {
    if (logo) page.drawImage(logo, { x: 40, y: PAGE_H - 48, width: 86, height: 22 });
    page.drawText("Aquifert Limited", { x: 136, y: PAGE_H - 40, size: 11, font: bold, color: navy });
    page.drawRectangle({ x: 40, y: PAGE_H - 62, width: PAGE_W - 80, height: 1.4, color: green });
    page.drawText(pdfSafe(input.title).slice(0, 80), { x: 40, y: PAGE_H - 84, size: 14, font: bold, color: navy });
    page.drawText(pdfSafe(`Trade reference: ${input.reference}`).slice(0, 80), { x: 40, y: PAGE_H - 102, size: 10, font, color: grey });
    FOOTER.forEach((line, index) => page.drawText(line, { x: 40, y: 36 - index * 10, size: 8, font, color: grey }));
  };
  paint();
  let y = PAGE_H - 128;
  const ensure = (need: number) => {
    if (y - need >= 72) return;
    page = doc.addPage([PAGE_W, PAGE_H]);
    paint();
    y = PAGE_H - 128;
  };
  const writeText = (text: string) => {
    for (const paragraph of text.split("\n")) {
      const lines = wrap(paragraph, 500, 10);
      for (const line of lines) {
        ensure(14);
        if (line) page.drawText(line.slice(0, 180), { x: 40, y, size: 10, font, color: navy });
        y -= 14;
      }
    }
  };
  const writeTable = (table: StudioTable) => {
    const width = PAGE_W - 80;
    const col = width / table.headers.length;
    const drawRow = (cells: string[], header: boolean) => {
      const wrapped = cells.map((cell) => wrap(cell, col - 8, 8, header ? bold : font));
      const height = Math.max(16, ...wrapped.map((lines) => lines.length * 10 + 6));
      ensure(height);
      page.drawRectangle({ x: 40, y: y - height + 10, width, height, color: header ? navy : rgb(0.97, 0.98, 0.97) });
      wrapped.forEach((lines, index) => {
        lines.forEach((line, lineIndex) => {
          page.drawText(line.slice(0, 80), { x: 44 + index * col, y: y - lineIndex * 10, size: 8, font: header ? bold : font, color: header ? rgb(1, 1, 1) : navy });
        });
      });
      y -= height;
    };
    if (table.title) {
      ensure(18);
      page.drawText(pdfSafe(table.title).slice(0, 80), { x: 40, y, size: 11, font: bold, color: navy });
      y -= 16;
    }
    drawRow(table.headers, true);
    table.rows.forEach((row) => drawRow(row, false));
    y -= 8;
  };
  const blocks = splitBodyTables(input.text);
  for (const block of blocks) {
    if (block.type === "text") writeText(block.text);
    else writeTable(block.table);
  }
  for (const table of input.tables ?? []) writeTable(table);
  return new Uint8Array(await doc.save());
}
