export type RemovedLine = { removed: string; replacement: string };

export type SpecRow = {
  item: string;
  unit: string;
  standard: string;
  analysis: string;
  method: string;
  mdl: string;
};

export type CertificateModel = {
  kind: "coa" | "tds";
  format: "independent" | "simple" | "tds";
  commodity: string;
  meta: { label: string; value: string }[];
  rows: SpecRow[];
  physical: SpecRow[];
  remarks: string;
};

export type TemplateRow = { label: string; value: string; state: "provided" | "missing" | "template" };

export const COA_TEMPLATE_FIELDS = [
  "Commodity",
  "Format",
  "Batch number",
  "Sampling date",
  "Report number",
  "Testing completed",
  "Issue date",
  "Results",
  "Remarks",
] as const;

export const TDS_TEMPLATE_FIELDS = [
  "Commodity",
  "Origin",
  "Formula",
  "Molecular weight",
  "HS code",
  "CAS number",
  "EC number",
  "Shelf life",
  "Properties",
  "Application",
  "Packing",
  "Storage",
  "Specification",
  "Physical",
  "Standards",
  "Labelling",
  "Safety",
  "Transport",
] as const;

const COA_FOOTER_LINES = [
  "www.aquifert.com",
  "LONDON OFFICE",
  "71-75 Shelton Street London WC2H 9JQ United Kingdom",
];
const TDS_FOOTER =
  "Aquifert Limited | 71-75 Shelton Street, Covent Garden, London WC2H 9JQ, United Kingdom | Tel: +44 (0)7401 608015 | mol@aquifert.com | www.aquifert.com | Company No. 14506592";

const PAGE_W = 595.28;
const PAGE_H = 841.89;

/** Bump when extraction changes, so a stored Aquifert copy is read from the supplier file again. */
export const CERTIFICATE_PARSER = 5;

/** The commodity on the Aquifert copy is the product on this trade. The uploaded file fills the name only when the trade has none, or when it is the same product written out more fully. */
export function commodityOnTrade(fromFile: string, fromTrade: string) {
  const file = fromFile.trim();
  const trade = fromTrade.trim();
  if (!trade) return file;
  if (!file) return trade;
  const left = file.toLowerCase();
  const right = trade.toLowerCase();
  if (left.includes(right) || right.includes(left)) return file.length >= trade.length ? file : trade;
  return trade;
}

const pdfSafe = (value: string) =>
  value
    .replace(/≥/g, ">=")
    .replace(/≤/g, "<=")
    .replace(/³/g, "3")
    .replace(/²/g, "2")
    .replace(/℃/g, " C")
    .replace(/°/g, " ")
    .replace(/[μµ]/g, "u")
    .replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (digit) => String("₀₁₂₃₄₅₆₇₈₉".indexOf(digit)))
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (digit) => String("⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(digit)))
    .replace(/[–—]/g, "-")
    .replace(/·/g, ".")
    .replace(/•/g, " | ")
    .replace(/[“”]/g, "\"")
    .replace(/[‘’]/g, "'")
    .replace(/[^\n\r\t\x20-\x7E]/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();

const field = (fields: { label: string; value: string }[], label: string) =>
  fields.find((item) => item.label === label)?.value.trim() ?? "";

/** True when the supplier PDF actually embeds an image, logo, stamp or watermark. */
export function supplierPdfHasImage(bytes: Uint8Array) {
  const sample = bytes.subarray(0, Math.min(bytes.length, 1_500_000));
  return /\/Subtype\s*\/Image/.test(new TextDecoder("latin1").decode(sample));
}

export function supplierIdentityLeft(text: string) {
  const found: string[] = [];
  for (const email of text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) ?? []) {
    const domain = email.split("@")[1] || "";
    if (!/^aquifert\.com$/i.test(domain)) found.push(email);
  }
  if (/(?:\+\d[\d\s().-]{7,}\d)|(?:\b[TM]:\s*\+?\d[\d\s()-]{6,})/i.test(text)) found.push("a phone number");
  if (/[\u3400-\u9fff]/.test(text)) found.push("non-English text");
  if (/disclaimer/i.test(text)) found.push("a disclaimer");
  if (/sampling personnel|sampling location/i.test(text)) found.push("sampling details");
  if (/https?:\/\/(?!(?:[a-z0-9-]+\.)*aquifert\.com)/i.test(text) || /www\.(?!aquifert\.com)/i.test(text)) found.push("a website");
  return [...new Set(found)];
}

function pick(text: string, pattern: RegExp) {
  return text.match(pattern)?.[1]?.replace(/\s+/g, " ").trim() ?? "";
}

function unitOf(item: string, rest: string) {
  if (/^ph\b/i.test(item)) return "";
  if (/%/.test(`${item} ${rest}`)) return "%";
  return rest.match(/\b(ppm|mg\/kg|g\/l|g\/cm3|g\/ml)\b/i)?.[1] ?? (/\bC\b/.test(rest) ? "C" : "");
}

function methodOf(line: string) {
  return line.match(/\b((?:NY\/?T?|GB\/?T?|ISO|ASTM)[\w./-]*\d{2,}[\w./-]*)/i)?.[1] ?? "";
}

/** One test method named for the whole certificate, such as an implementation standard. */
function documentMethod(lines: string[]) {
  const header: string[] = [];
  const conclusion: string[] = [];
  for (const line of lines) {
    const code = methodOf(line);
    if (!code || rowFromLine(line)) continue;
    if (isConclusion(line)) conclusion.push(code);
    else if (/implementation|\bstandards?\b|PSOHPHQWDWLRQ|6WDQGDUGV/i.test(line)) header.push(code);
  }
  const chosen = [...new Set(header)];
  if (chosen.length === 1) return chosen[0];
  const fallback = [...new Set(conclusion)];
  return !chosen.length && fallback.length === 1 ? fallback[0] : "";
}

function withDocumentMethod(rows: SpecRow[], method: string) {
  if (!method) return rows;
  return rows.map((row) => (row.method.trim() ? row : { ...row, method }));
}

function coaRemarks(text: string, rows: SpecRow[]) {
  const notes: string[] = [];
  if (/\bND\b/.test(text)) notes.push("ND = Not detected");
  if (/external laboratory/i.test(text)) notes.push("*The test was carried out by an external laboratory.");
  const standards = rows
    .filter((row) => row.standard.trim() && row.analysis.trim())
    .map((row) => `${row.item}: ${row.standard}`);
  if (standards.length) notes.push(standards.join("\n"));
  return notes.join("\n");
}

function normalizeSpecLine(line: string) {
  return line
    .replace(/[≥＞]/g, ">=")
    .replace(/[≤＜]/g, "<=")
    .replace(/³/g, "3")
    .replace(/²/g, "2")
    .replace(/℃/g, " C")
    .replace(/°\s*C/gi, " C")
    .replace(/°/g, " ")
    .replace(/[μµ]/g, "u")
    .replace(/\s+/g, " ")
    .trim();
}

function isProductTitle(item: string, value: string) {
  if (!/^\d+(?:\.\d+)?%$/.test(value.trim())) return false;
  if (/content|concentration|purity|assay|nitrogen|moisture|min|max/i.test(item)) return false;
  return /acid|urea|nitrate|sulphate|sulfate|fertili[sz]er|phosphate|ammonia|chloride|solution/i.test(item);
}

function withoutCjk(line: string) {
  return line.replace(/[\u3400-\u9fff]+/g, " ").replace(/\s+/g, " ").trim();
}

function splitRepeated(value: string): [string, string] | null {
  const words = value.split(/\s+/).filter(Boolean);
  if (words.length < 2 || words.length % 2 !== 0) return null;
  const mid = words.length / 2;
  const left = words.slice(0, mid).join(" ");
  const right = words.slice(mid).join(" ");
  return left.toLowerCase() === right.toLowerCase() ? [left, right] : null;
}

function rowFromLine(line: string): SpecRow | null {
  const text = withoutCjk(normalizeSpecLine(line));
  if (text.length < 3 || text.length > 180) return null;
  if (isIdentityLine(text) || isMetaLine(text) || isHeading(text) || isTableHeader(text)) return null;
  let body = text.replace(/^\d{1,2}[.)]?\s+(?=[A-Za-z])/, "");
  let stated = "";
  const trailing = body.match(/^(.*\d.*)\s+((?:NY\/?T?|GB\/?T?|ISO|ASTM)[\w./-]*\d{2,}[\w./-]*)$/i);
  if (trailing && trailing[1].trim().length > 2) {
    stated = trailing[2];
    body = trailing[1].trim();
  }
  const stamp = (row: SpecRow | null) => (row && stated && !row.method ? { ...row, method: stated } : row);
  const ranged = body.match(/^(.+?)\s+([\d.]+\s*-\s*[\d.]+)\s+([\d.]+)$/i);
  if (ranged && /[A-Za-z]/.test(ranged[1]) && ranged[1].length <= 60) {
    return stamp({ item: cleanItem(ranged[1]), unit: "", standard: ranged[2].replace(/\s+/g, ""), analysis: ranged[3], method: "", mdl: "" });
  }
  const paired = stamp(measuredPair(body));
  if (paired) return paired;
  const qualitative = body.match(/^(appearance|colou?r|odou?r|form|physical state|solubility|clarity)\b[:\s-]+(.+)$/i);
  if (qualitative && qualitative[2].trim().length >= 2) {
    const repeated = splitRepeated(qualitative[2].trim());
    if (repeated) return { item: labelWord(qualitative[1]), unit: "", standard: repeated[0], analysis: repeated[1], method: "", mdl: "" };
    return { item: labelWord(qualitative[1]), unit: "", standard: qualitative[2].trim(), analysis: "", method: "", mdl: "" };
  }
  if (!/\d/.test(body)) return null;
  const comparison = "(?:>=|<=|>|<)";
  const num = "[\\d.]+";
  const limit = `(?:${comparison}\\s*${num}(?:\\s*-\\s*${num})?|${num}\\s*-\\s*${num}|min\\.?\\s*${num}%?)`;
  let match = body.match(new RegExp(`^(.+?)\\s+(${limit})\\s+(${num}%?)$`, "i"));
  if (match) {
    return stamp({ item: cleanItem(match[1]), unit: unitOf(match[1], body), standard: match[2].trim(), analysis: match[3], method: methodOf(body), mdl: "" });
  }
  match = body.match(new RegExp(`^(.+?)\\s+(${comparison}\\s*${num}\\s*(?:ppm|%|mg\\/kg)?)$`, "i"));
  if (match) {
    return { item: cleanItem(match[1]), unit: unitOf(match[1], match[2]), standard: match[2].trim(), analysis: "", method: methodOf(body), mdl: "" };
  }
  match = body.match(/^(.+?)\s+min\.?\s+([\d.]+%?)$/i);
  if (match) {
    return { item: cleanItem(match[1]), unit: match[2].includes("%") || body.includes("%") ? "%" : "", standard: `min ${match[2]}`, analysis: "", method: "", mdl: "" };
  }
  match = body.match(/^(.+?)\s+([\d.]+\s*-\s*[\d.]+\s*(?:ppm|%|mg\/kg|g\/cm3)?)$/i);
  if (match && match[1].length <= 48) {
    return { item: cleanItem(match[1]), unit: unitOf("", match[2]), standard: match[2].replace(/\s+/g, ""), analysis: "", method: "", mdl: "" };
  }
  match = body.match(/^(.+?)\s+([\d.]+\s*(?:ppm|%|g\/cm3|g\/ml|mg\/kg))$/i);
  if (match && match[1].length <= 48 && !isProductTitle(match[1], match[2])) {
    return { item: cleanItem(match[1]), unit: unitOf("", match[2]), standard: match[2].trim(), analysis: "", method: "", mdl: "" };
  }
  match = body.match(/^(boiling point|melting point|flash point)\s+(\d[\d.]*\s*C(?:\s*\([^)]*\))?)$/i);
  if (match) {
    return { item: cleanItem(match[1]), unit: "C", standard: match[2].trim(), analysis: "", method: "", mdl: "" };
  }
  match = body.match(/^(.+?[A-Za-z)])\s+([\d.]+\s*(?:ppm|%|g\/cm3|g\/ml|mg\/kg)?)$/i);
  if (match && match[1].length <= 48 && !isProductTitle(match[1], match[2])) {
    return { item: cleanItem(match[1]), unit: unitOf(match[1], match[2]), standard: match[2].trim(), analysis: "", method: methodOf(body), mdl: "" };
  }
  return null;
}

function measuredPair(text: string): SpecRow | null {
  const value = "((?:>=|<=|>|<)?\\s*[\\d.]+%?)";
  const match = text.match(new RegExp(`^(.+?)\\s+(?:(%|ppm|mg\\/kg|g\\/cm3|g\\/ml)\\s+)?${value}\\s+${value}$`, "i"));
  if (!match || match[1].length > 48) return null;
  const item = cleanItem(match[1]);
  if (!item || isProductTitle(item, match[3]) || isHeading(item)) return null;
  return {
    item,
    unit: match[2] || unitOf(match[1], text),
    standard: match[3].replace(/\s+/g, ""),
    analysis: match[4].replace(/\s+/g, ""),
    method: methodOf(text),
    mdl: "",
  };
}

function labelWord(value: string) {
  return value.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function looksLikeValue(line: string) {
  const text = normalizeSpecLine(line);
  if (!text || text.length > 80) return false;
  if (/^(?:min|max|>=|<=|>|<|\d)/i.test(text)) return true;
  return /^(?:clear|colou?rless|white|yellow|transparent|liquid|solid|crystal|flakes|granular|none|pass|slight)/i.test(text);
}

function looksLikeItem(line: string) {
  const text = normalizeSpecLine(line);
  if (text.length < 3 || text.length > 60) return false;
  if (isIdentityLine(text) || isMetaLine(text) || isHeading(text) || looksLikeValue(text) || rowFromLine(text)) return false;
  return /[A-Za-z]/.test(text);
}

/** A spec table often arrives as one line per cell, or as a row number followed by its cells. */
function specRowsFromLines(lines: string[]) {
  const rows: SpecRow[] = [];
  const prepared = lines.map((line) => withoutCjk(normalizeSpecLine(line))).filter(Boolean);
  for (let index = 0; index < prepared.length; index += 1) {
    const line = prepared[index] ?? "";
    if (isHeading(line) || isTableHeader(line)) continue;
    const block = indexedCells(prepared, index);
    if (block) {
      rows.push(block.row);
      index = block.next - 1;
      continue;
    }
    const direct = rowFromLine(line);
    if (direct) {
      rows.push(direct);
      continue;
    }
    const next = prepared[index + 1] ?? "";
    if (looksLikeItem(line) && looksLikeValue(next)) {
      const paired = rowFromLine(`${line} ${next}`);
      if (paired) {
        rows.push(paired);
        index += 1;
      }
    }
  }
  return rows;
}

function isRowIndex(lines: string[], cursor: number) {
  return /^\d{1,2}$/.test(lines[cursor] ?? "") && looksLikeItem(lines[cursor + 1] ?? "");
}

function indexedCells(lines: string[], start: number): { row: SpecRow; next: number } | null {
  if (!isRowIndex(lines, start)) return null;
  const item = lines[start + 1] ?? "";
  let cursor = start + 2;
  let unit = "";
  if (/^(%|ppm|mg\/kg|g\/cm3|g\/ml)$/i.test(lines[cursor] ?? "")) {
    unit = lines[cursor] ?? "";
    cursor += 1;
  }
  const values: string[] = [];
  while (cursor < lines.length && values.length < 2 && looksLikeValue(lines[cursor] ?? "") && !isRowIndex(lines, cursor)) {
    values.push(lines[cursor] ?? "");
    cursor += 1;
  }
  if (!values.length) return null;
  return {
    row: { item: cleanItem(item), unit: unit || unitOf(item, values.join(" ")), standard: values[0] ?? "", analysis: values[1] ?? "", method: "", mdl: "" },
    next: cursor,
  };
}

function cleanItem(value: string) {
  return value
    .replace(/[（]/g, "(")
    .replace(/[）]/g, ")")
    .replace(/[，]/g, ", ")
    .replace(/\s*,\s*(?=\()/g, " ")
    .replace(/[,.\s%]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isIdentityLine(line: string) {
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(line) && !/@aquifert\.com/i.test(line)) return true;
  if (/(?:\+\d[\d\s().-]{7,}\d)|(?:\b[TM]:\s*\+?\d)/i.test(line)) return true;
  if (/[\u3400-\u9fff]/.test(line) && !/[A-Za-z]{3,}/.test(withoutCjk(line))) return true;
  if (/disclaimer|sampling personnel|sampling location/i.test(line)) return true;
  if (/sampling/i.test(line) && /factory|personnel|location|[\u3400-\u9fff]/.test(line)) return true;
  if (/^(order quantity|location personnel)$/i.test(line.trim())) return true;
  if (/QVSHFWLRQ|PSOHPHQWDWLRQ/.test(line) && !methodOf(line)) return true;
  if (/https?:\/\/|www\./i.test(line) && !/aquifert\.com/i.test(line)) return true;
  if (/\bhong\s?kong\b|\bhongkong\b/i.test(line)) return true;
  if (/\b(?:RM|ROOM|FLOOR|TOWER)\b.+\d/i.test(line) && !/nitrogen|nitrate|acid/i.test(line)) return true;
  return false;
}

function isMetaLine(line: string) {
  if (/PSOHPHQWDWLRQ|6WDQGDUGV/.test(line)) return true;
  return /^(product name|commodity|chemical formula|formula|molecular weight|cas|hs code|ec number|shelf life|origin|batch|sampling date|report number|testing completed|issue date|implementation standard|certificate of analysis|technical data sheet|un no|imdg|packing group|approved packing|standards|labell?ing|safety)\b/i.test(line.trim());
}

function isConclusion(line: string) {
  return /^(in conclusion|conclusion|we hereby|we as beneficiary|the quality of this batch|\d{4}\s+standard\b)/i.test(line.trim());
}

/** Drops the spaced-out second copy a stamped PDF draws over the real line. */
function stripEcho(line: string) {
  const echo = (token: string) => token.length <= 1 || /^(?:>=|<=|>|<|≥|≤)$/.test(token);
  const tokens = line.split(/\s+/).filter(Boolean);
  const kept: string[] = [];
  let index = 0;
  while (index < tokens.length) {
    if (echo(tokens[index] ?? "")) {
      let end = index;
      while (end < tokens.length && echo(tokens[end] ?? "")) end += 1;
      const run = end - index;
      if (run >= 3 || (end === tokens.length && run >= 2)) {
        index = end;
        continue;
      }
    }
    kept.push(tokens[index] ?? "");
    index += 1;
  }
  return kept.join(" ").trim();
}

function rejoinSplitRows(lines: string[]) {
  const next: string[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    const following = lines[index + 1] ?? "";
    const valuesFirst = /^(?:>=|<=|>|<|≥|≤)\s*[\d.]/.test(line) && !/[A-Za-z]{3,}/.test(line);
    const itemNext = /[A-Za-z]{3,}/.test(following) && !/\d/.test(following);
    if (valuesFirst && itemNext) {
      next.push(`${following} ${line}`);
      index += 1;
      continue;
    }
    next.push(line);
  }
  return next;
}

function samplingDateFrom(lines: string[]) {
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    const same = line.match(/sampling date\s*[:：]?\s*(\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]+\s+\d{4}|\d{6,8}|\d{1,2}[./-]\d{1,2}[./-]\d{2,4})/i);
    if (same?.[1] && !/batch|product/i.test(same[1])) return same[1];
    if (/sampling date\s*$/i.test(line)) {
      const next = lines.slice(index + 1, index + 4).find((item) => /^\d{6,8}$/.test(item.trim()));
      if (next) return next.trim();
    }
  }
  return "";
}

function paragraphAfter(lines: string[], label: string) {
  const start = lines.findIndex((line) => new RegExp(`^${label}\\b`, "i").test(line));
  if (start < 0) return "";
  const first = (lines[start] ?? "").replace(new RegExp(`^${label}\\s*[:：]?\\s*`, "i"), "").trim();
  const body: string[] = [];
  if (first && first.toLowerCase() !== label.toLowerCase()) body.push(first);
  for (const line of lines.slice(start + 1)) {
    if (!line || isMetaLine(line) || isHeading(line) || isConclusion(line) || isIdentityLine(line) || rowFromLine(line)) break;
    if (/^un no\b/i.test(line)) break;
    body.push(line);
  }
  return body.join(" ").replace(/\s+/g, " ").trim();
}

function isHeading(line: string) {
  return /^(technical analysis|technical data\s*sheet|chemical\s*(?:&|and)\s*physical properties|chemical properties|physical properties|specification|inspection items|test items?|applications?)$/i.test(line.trim());
}

function isTableHeader(line: string) {
  return /^no\.?\s+item\b/i.test(line) || (/\bitem\b/i.test(line) && /\bunit\b/i.test(line));
}

function isProductLine(line: string) {
  return /\b(phosphate|sulphate|sulfate|nitrate|urea|ammonia|acid|chloride|map|mkp|dap|npk)\b/i.test(line);
}

function suitableCommodity(line: string, supplierName: string) {
  const text = withoutCjk(normalizeSpecLine(line));
  if (text.length < 3 || text.length > 90) return "";
  if (isIdentityLine(text) || isMetaLine(text) || isHeading(text) || isBrandLine(text) || isTableHeader(text)) return "";
  if (/^applications?\b/i.test(text) || /certificate|technical data|sampling|batch number|order quantity/i.test(text)) return "";
  if (rowFromLine(text)) return "";
  if (supplierName.length > 2 && text.toLowerCase().includes(supplierName.toLowerCase())) return "";
  return text;
}

function commodityFrom(lines: string[], supplierName: string) {
  const labelled = pick(lines.join("\n"), /(?:product name|commodity)\s*[:：]\s*(.+)/i);
  if (labelled) return labelled;
  const candidates = lines.map((line) => suitableCommodity(line, supplierName)).filter(Boolean);
  const products = candidates.filter((line) => isProductLine(line));
  const distinct = products.filter((line, index) => !products.some((other, otherIndex) => otherIndex !== index && other.length > line.length && other.toLowerCase().includes(line.toLowerCase())));
  if (distinct.length) return distinct.slice(0, 2).join(" / ");
  return candidates[0] || "";
}

function isBrandLine(line: string) {
  return /\b(group|ltd|limited|inc|corp|company|co\.)\b/i.test(line) && !/acid|urea|fertili/i.test(line);
}

function physicalRows(text: string): SpecRow[] {
  const lines = text.split("\n").map((line) => line.trim());
  const start = lines.findIndex((line) => /physical analysis/i.test(line));
  if (start < 0) return [];
  const rows: SpecRow[] = [];
  for (const line of lines.slice(start + 1)) {
    if (!line) continue;
    if (/^[A-Z][A-Z &]{6,}$/.test(line) || /^(chemical|specification|packing|storage|application|standards|labell?ing|safety)\b/i.test(line)) break;
    const row = rowFromLine(line);
    if (row) rows.push(row);
  }
  return rows;
}

function rowsToText(rows: SpecRow[], kind: "coa" | "tds") {
  return rows
    .map((row) => (kind === "tds"
      ? [row.item, row.unit, row.standard || row.analysis].join(" | ")
      : [row.item, row.unit, row.standard, row.analysis, row.method, row.mdl].join(" | ")))
    .join("\n");
}

function rowsFromText(value: string, kind: "coa" | "tds"): SpecRow[] {
  return value
    .split(/\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split("|").map((part) => part.trim());
      if (parts.length >= 2) {
        return {
          item: parts[0] || "",
          unit: parts[1] || "",
          standard: parts[2] || "",
          analysis: kind === "coa" ? parts[3] || "" : "",
          method: parts[4] || "",
          mdl: parts[5] || "",
        };
      }
      return rowFromLine(line);
    })
    .filter((row): row is SpecRow => Boolean(row?.item));
}

export function modelFromFields(kind: "coa" | "tds", fields: { label: string; value: string }[]): CertificateModel {
  const commodity = field(fields, "Commodity");
  if (kind === "tds") {
    const meta = [
      ["Commodity", commodity],
      ["Origin", field(fields, "Origin")],
      ["Formula", field(fields, "Formula")],
      ["Molecular weight", field(fields, "Molecular weight")],
      ["HS code", field(fields, "HS code")],
      ["CAS number", field(fields, "CAS number")],
      ["EC number", field(fields, "EC number")],
      ["Shelf life", field(fields, "Shelf life")],
      ["Properties", field(fields, "Properties")],
      ["Application", field(fields, "Application")],
      ["Packing", field(fields, "Packing")],
      ["Storage", field(fields, "Storage")],
      ["Standards", field(fields, "Standards")],
      ["Labelling", field(fields, "Labelling")],
      ["Safety", field(fields, "Safety")],
      ["Transport", field(fields, "Transport")],
    ].filter(([, value]) => value);
    return {
      kind,
      format: "tds",
      commodity,
      meta: meta.map(([label, value]) => ({ label, value })),
      rows: rowsFromText(field(fields, "Specification"), "tds"),
      physical: rowsFromText(field(fields, "Physical"), "tds"),
      remarks: "",
    };
  }
  const meta = [
    ["Report Number", field(fields, "Report number")],
    ["Testing Completed", field(fields, "Testing completed")],
    ["Issue Date", field(fields, "Issue date")],
    ["Batch number", field(fields, "Batch number")],
    ["Sampling date", field(fields, "Sampling date")],
  ].filter(([, value], index) => index < 3 || value);
  const rows = rowsFromText(field(fields, "Results"), "coa");
  const standards = rows
    .filter((row) => row.standard.trim() && row.analysis.trim())
    .map((row) => `${row.item}: ${row.standard}`)
    .join("\n");
  return {
    kind,
    format: "independent" as const,
    commodity,
    meta: meta.map(([label, value]) => ({ label, value })),
    rows,
    physical: [],
    remarks: field(fields, "Remarks") || standards,
  };
}

export function templateCoverage(kind: "coa" | "tds", fields: { label: string; value: string }[]): TemplateRow[] {
  const value = (label: string) => field(fields, label);
  const row = (label: string, text: string, state?: TemplateRow["state"]): TemplateRow => ({
    label,
    value: text,
    state: state ?? (text.trim() ? "provided" : "missing"),
  });
  if (kind === "tds") {
    return [
      row("Commodity", value("Commodity")),
      row("Origin", value("Origin")),
      row("Formula", value("Formula")),
      row("Molecular weight", value("Molecular weight")),
      row("HS code", value("HS code")),
      row("CAS number", value("CAS number")),
      row("EC number", value("EC number")),
      row("Shelf life", value("Shelf life")),
      row("Properties", value("Properties")),
      row("Application", value("Application")),
      row("Packing", value("Packing")),
      row("Storage", value("Storage")),
      row("Specification", value("Specification")),
      row("Physical", value("Physical")),
      row("Standards", value("Standards")),
      row("Labelling", value("Labelling")),
      row("Safety", value("Safety")),
      row("Transport", value("Transport")),
      row("Footer", "Aquifert letterhead", "template"),
    ];
  }
  const rows: TemplateRow[] = [
    row("Commodity", value("Commodity")),
    row("Report number", value("Report number")),
    row("Testing completed", value("Testing completed")),
    row("Issue date", value("Issue date")),
  ];
  if (value("Batch number")) rows.push(row("Batch number", value("Batch number")));
  if (value("Sampling date")) rows.push(row("Sampling date", value("Sampling date")));
  rows.push(
    row("Results (test item, unit, method, MDL, result)", value("Results")),
    row("Remarks", value("Remarks")),
    row("Footer", "Aquifert letterhead", "template"),
  );
  return rows;
}

export function parseSupplierDocument(kind: "coa" | "tds", source: string, options?: { supplierName?: string }) {
  const supplierName = options?.supplierName?.trim() ?? "";
  const text = source.replace(/\r/g, "");
  const removed: RemovedLine[] = [];
  const lines = rejoinSplitRows(text.split("\n").map((line) => stripEcho(line.trim())).filter(Boolean));
  for (const line of lines) {
    const named = supplierName.length > 2 && line.toLowerCase().includes(supplierName.toLowerCase());
    if (/disclaimer/i.test(line)) {
      removed.push({ removed: line.slice(0, 180), replacement: kind === "tds" ? TDS_FOOTER : "" });
      continue;
    }
    if (isConclusion(line)) {
      removed.push({ removed: line.slice(0, 180), replacement: "" });
      continue;
    }
    if (named || isIdentityLine(line)) removed.push({ removed: line.slice(0, 180), replacement: "" });
  }

  const commodity = commodityFrom(lines, supplierName);
  const physical = physicalRows(text);
  const physicalItems = new Set(physical.map((row) => row.item.toLowerCase()));
  const rows = withDocumentMethod(specRowsFromLines(lines), kind === "coa" ? documentMethod(lines) : "");
  const unique = rows
    .filter((row, index) => rows.findIndex((item) => item.item.toLowerCase() === row.item.toLowerCase()) === index)
    .filter((row) => !physicalItems.has(row.item.toLowerCase()));

  const transport = ["UN No", "IMDG Class", "Packing Group", "Approved Packing"].map((label) => {
    const found = pick(text, new RegExp(`${label.replace(" ", "\\s")}\\.?\\s*[:：]\\s*(.+)`, "i"));
    return found ? `${label}: ${found}` : "";
  }).filter(Boolean).join("\n");

  const values: Record<string, string> = kind === "tds"
    ? {
        Commodity: commodity,
        Origin: pick(text, /^origin\s*[:：]\s*(.+)/im),
        Formula: pick(text, /(?:chemical\s*)?formula\s*[:：]\s*(.+)/i).replace(/([A-Za-z])\s+(?=\d)/g, "$1"),
        "Molecular weight": pick(text, /molecular weight\s*[:：]\s*([\d.]+)/i),
        "HS code": pick(text, /HS(?:\s*code)?\s*[:：]\s*([0-9.]{4,})/i),
        "CAS number": pick(text, /CAS(?:\s*(?:number|no\.?))?\s*[:：]\s*([0-9]{2,}-[0-9-]+)/i),
        "EC number": pick(text, /EC(?:\s*(?:number|no\.?))?\s*[:：]\s*([0-9][0-9-]{4,})/i),
        "Shelf life": pick(text, /shelf\s*life\s*[:：]\s*(.+)/i),
        Properties: pick(text, /description\s*[:：]\s*(.+)/i) || unique.find((row) => /^appearance$/i.test(row.item))?.standard || "",
        Application: pick(text, /application\s*[:：]\s*(.+)/i) || paragraphAfter(lines, "Description"),
        Packing: pick(text, /^(?!approved\s)packing\s*[:：]\s*(.+)/im) || pick(text, /approved packing\s*[:：]\s*(.+)/i),
        Storage: pick(text, /storage\s*[:：]\s*(.+)/i),
        Specification: rowsToText(unique, "tds"),
        Physical: rowsToText(physical, "tds"),
        Standards: pick(text, /standards?(?:\s*(?:&|and)\s*directive references)?\s*[:：]\s*(.+)/i),
        Labelling: pick(text, /labell?ing\s*[:：]\s*(.+)/i),
        Safety: pick(text, /safety(?:\s*(?:&|and)\s*storage(?:\s*conditions)?)?\s*[:：]\s*(.+)/i),
        Transport: transport,
      }
    : {
        Commodity: commodity,
        Format: "independent",
        "Batch number": pick(text, /batch(?:\s*(?:number|no\.?))?\s*[:：]?\s*([A-Z0-9][A-Z0-9-]{3,})/i),
        "Sampling date": samplingDateFrom(lines),
        "Report number": pick(text, /report(?:\s*(?:number|no\.?))?\s*[:：]\s*([A-Z0-9-]+)/i),
        "Testing completed": pick(text, /testing completed\s*[:：]\s*(.+)/i),
        "Issue date": pick(text, /issue date\s*[:：]\s*(.+)/i),
        Results: rowsToText(unique, "coa"),
        Remarks: coaRemarks(text, unique),
      };

  const labels = kind === "tds" ? TDS_TEMPLATE_FIELDS : COA_TEMPLATE_FIELDS;
  const fields = labels.map((label) => ({ label, value: pdfSafe(values[label] || "") }));
  return { fields, removed, model: modelFromFields(kind, fields) };
}

function wrap(text: string, font: { widthOfTextAtSize: (value: string, size: number) => number }, size: number, width: number) {
  const words = pdfSafe(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) > width && current) {
      lines.push(current);
      current = word;
    } else current = next;
  }
  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

const TDS_FACE: Record<string, string> = {
  Commodity: "COMMODITY",
  Origin: "ORIGIN",
  Formula: "FORMULA",
  "Molecular weight": "MOLECULAR WEIGHT",
  "HS code": "HS CODE",
  "CAS number": "CAS NO.",
  "EC number": "EC NUMBER",
  "Shelf life": "SHELF LIFE",
  Properties: "PROPERTIES",
  Application: "APPLICATION",
  Packing: "PACKING",
  Storage: "STORAGE",
  Standards: "STANDARDS",
  Labelling: "LABELLING",
  Safety: "SAFETY",
  Transport: "TRANSPORT",
};

export async function renderCertificatePdf(model: CertificateModel, logo?: Uint8Array) {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const NAVY = rgb(9 / 255, 46 / 255, 65 / 255);
  const GREEN = rgb(14 / 255, 91 / 255, 69 / 255);
  const INK = rgb(0.1, 0.12, 0.14);
  const RULE = rgb(0.75, 0.78, 0.8);
  const WHITE = rgb(1, 1, 1);
  const MUTED = rgb(0.28, 0.33, 0.36);
  const doc = await PDFDocument.create();
  doc.setTitle(model.kind === "tds" ? "Technical Data Sheet" : "Independent Certificate of Analysis");
  doc.setAuthor("Aquifert Limited");
  doc.setCreator("Aquifert");
  doc.setProducer("Aquifert");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mark = logo ? await doc.embedPng(logo).catch(() => null) : null;
  const pages: ReturnType<typeof doc.addPage>[] = [];
  let page = doc.addPage([PAGE_W, PAGE_H]);
  pages.push(page);
  let y = PAGE_H - 32;
  const left = 36;
  const width = PAGE_W - 72;
  const floor = 78;

  const fresh = () => {
    page = doc.addPage([PAGE_W, PAGE_H]);
    pages.push(page);
    y = PAGE_H - 36;
  };
  const room = (height: number) => {
    if (y - height < floor) fresh();
  };
  const banner = (text: string, color: ReturnType<typeof rgb>) => {
    room(26);
    page.drawRectangle({ x: left, y: y - 22, width, height: 22, color });
    const size = 11;
    const textWidth = bold.widthOfTextAtSize(text, size);
    page.drawText(text, { x: left + Math.max(8, (width - textWidth) / 2), y: y - 15, size, font: bold, color: WHITE });
    y -= 32;
  };
  const paint = (text: string, options: { size: number; face?: typeof font; color?: ReturnType<typeof rgb> }) => {
    const face = options.face ?? font;
    for (const line of wrap(text, face, options.size, width)) {
      room(options.size + 4);
      page.drawText(line, { x: left, y, size: options.size, font: face, color: options.color ?? INK });
      y -= options.size + 4;
    }
  };
  const pair = (label: string, value: string, valueFace: typeof font = font) => {
    const size = 9;
    const tag = `${label}:`;
    const tagWidth = bold.widthOfTextAtSize(`${tag} `, size);
    const lines = wrap(value, valueFace, size, Math.max(80, width - tagWidth));
    lines.forEach((line, index) => {
      room(size + 4);
      if (index === 0) page.drawText(tag, { x: left, y, size, font: bold, color: INK });
      if (line) page.drawText(line, { x: left + tagWidth, y, size, font: valueFace, color: INK });
      y -= size + 4;
    });
  };
  const blockLines = (text: string, face: typeof font, size: number, max: number) =>
    text.split(/\n/).flatMap((part) => wrap(part, face, size, max)).filter(Boolean);
  const grid = (rows: { label: string; value: string }[]) => {
    const labelWidth = 150;
    for (const item of rows) {
      const face = TDS_FACE[item.label] || item.label.toUpperCase();
      const lines = blockLines(item.value, font, 9, width - labelWidth - 8);
      const height = Math.max(lines.length, 1) * 12 + 8;
      room(height);
      const top = y;
      page.drawRectangle({ x: left, y: top - height, width, height, borderColor: RULE, borderWidth: 0.4, color: WHITE });
      page.drawText(face, { x: left + 6, y: top - 14, size: 8, font: bold, color: NAVY });
      lines.forEach((line, index) => {
        page.drawText(line, { x: left + labelWidth, y: top - 14 - index * 12, size: 9, font, color: INK });
      });
      y = top - height;
    }
  };
  const table = (columns: string[], weights: number[], records: string[][], header: ReturnType<typeof rgb>) => {
    const colW = weights.map((weight) => width * weight);
    const paintHeader = () => {
      room(20);
      const top = y;
      const height = 18;
      page.drawRectangle({ x: left, y: top - height, width, height, color: header });
      let x = left;
      columns.forEach((column, index) => {
        page.drawText(column, { x: x + 4, y: top - 13, size: 8, font: bold, color: WHITE });
        x += colW[index] ?? 0;
      });
      y = top - height;
    };
    paintHeader();
    if (!records.length) {
      paint("No analytical rows were read from the supplier document.", { size: 9 });
      return;
    }
    records.forEach((record) => {
      const wrapped = record.map((cell, index) => blockLines(cell, font, 8, Math.max(16, (colW[index] ?? 40) - 8)));
      const lines = Math.max(...wrapped.map((item) => Math.max(item.length, 1)), 1);
      const height = lines * 11 + 8;
      if (y - height < floor) {
        fresh();
        paintHeader();
      }
      const top = y;
      let x = left;
      wrapped.forEach((item, index) => {
        const cell = item.length ? item : [""];
        page.drawRectangle({
          x,
          y: top - height,
          width: colW[index] ?? 0,
          height,
          borderColor: RULE,
          borderWidth: 0.4,
          color: WHITE,
        });
        cell.forEach((line, lineIndex) => {
          if (line) page.drawText(line, { x: x + 4, y: top - 12 - lineIndex * 11, size: 8, font, color: INK });
        });
        x += colW[index] ?? 0;
      });
      y = top - height;
    });
  };

  if (mark) {
    const height = 34;
    const markWidth = Math.min(120, (mark.width / mark.height) * height);
    page.drawImage(mark, { x: (PAGE_W - markWidth) / 2, y: y - height, width: markWidth, height });
    y -= height + 10;
  }

  if (model.kind === "tds") {
    banner("TECHNICAL DATA SHEET", NAVY);
    if (model.commodity) banner(pdfSafe(model.commodity).slice(0, 70), GREEN);
    const tail = new Set(["Standards", "Labelling", "Safety", "Transport"]);
    grid(model.meta.filter((item) => !tail.has(item.label)));
    y -= 10;
    paint("SPECIFICATION", { size: 10, face: bold, color: NAVY });
    y -= 4;
    table(
      ["Inspection Items", "Unit", "Standard"],
      [0.46, 0.16, 0.38],
      model.rows.map((row) => [row.item, row.unit, row.standard || row.analysis]),
      GREEN,
    );
    if (model.physical.length) {
      y -= 8;
      paint("PHYSICAL ANALYSIS", { size: 10, face: bold, color: NAVY });
      y -= 4;
      table(
        ["Inspection Items", "Unit", "Standard"],
        [0.46, 0.16, 0.38],
        model.physical.map((row) => [row.item, row.unit, row.standard || row.analysis]),
        GREEN,
      );
    }
    const after = model.meta.filter((item) => tail.has(item.label));
    if (after.length) {
      y -= 8;
      grid(after);
    }
  } else {
    banner("Independent Certificate of Analysis", NAVY);
    pair("COMMODITY", model.commodity, bold);
    for (const item of model.meta) pair(item.label, item.value);
    y -= 8;
    table(
      ["No", "Test Item", "Unit", "Test Method", "MDL", "Result"],
      [0.08, 0.26, 0.12, 0.24, 0.12, 0.18],
      model.rows.map((row, index) => [String(index + 1), row.item, row.unit, row.method, row.mdl, row.analysis || row.standard]),
      NAVY,
    );
    if (model.remarks.trim()) {
      y -= 10;
      room(14);
      page.drawText("Remark:", { x: left, y, size: 9, font: bold, color: INK });
      y -= 14;
      for (const line of model.remarks.split(/\n/).map((item) => item.trim()).filter(Boolean)) paint(line, { size: 8 });
    }
  }

  const foot = model.kind === "tds"
    ? ["Aquifert Limited | 71-75 Shelton Street, Covent Garden, London WC2H 9JQ, United Kingdom", "Tel: +44 (0)7401 608015 | mol@aquifert.com | www.aquifert.com | Company No. 14506592"]
    : COA_FOOTER_LINES;
  for (const item of pages) {
    if (model.kind === "coa") {
      item.drawSvgPath("M 0 0 L 92 0 L 92 -70 Z", { x: PAGE_W - 92, y: 0, color: rgb(0.55, 0.78, 0.48) });
      item.drawSvgPath("M 0 0 L 54 0 L 54 -40 Z", { x: PAGE_W - 54, y: 0, color: rgb(0.18, 0.55, 0.32) });
    }
    foot.forEach((line, index) => {
      item.drawText(line, {
        x: left,
        y: model.kind === "tds" ? 36 - index * 10 : 46 - index * 11,
        size: model.kind === "tds" ? 7 : 8,
        font: index === 0 && model.kind === "coa" ? bold : font,
        color: index === 0 && model.kind === "coa" ? GREEN : MUTED,
      });
    });
  }
  return doc.save();
}
