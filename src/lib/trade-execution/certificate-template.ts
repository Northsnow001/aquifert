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

const CERTIFICATION = "WE AS BENEFICIARY HEREBY CERTIFYING THAT THE ABOVE PRODUCTS ANLAYSIS ARE TRUE AND UP TO STANDARD.";
const COA_FOOTER = "LONDON OFFICE  71-75 Shelton Street London WC2H 9JQ United Kingdom  |  www.aquifert.com";
const TDS_FOOTER =
  "Aquifert Limited | 71-75 Shelton Street, Covent Garden, London WC2H 9JQ, United Kingdom | Tel: +44 (0)7401 608015 | mol@aquifert.com | www.aquifert.com | Company No. 14506592";

const PAGE_W = 595.28;
const PAGE_H = 841.89;

/** Bump when extraction changes, so a stored Aquifert copy is read from the supplier file again. */
export const CERTIFICATE_PARSER = 3;

const pdfSafe = (value: string) =>
  value
    .replace(/≥/g, ">=")
    .replace(/≤/g, "<=")
    .replace(/³/g, "3")
    .replace(/²/g, "2")
    .replace(/℃/g, " C")
    .replace(/°/g, " ")
    .replace(/[μµ]/g, "u")
    .replace(/[–—]/g, "-")
    .replace(/[·•]/g, " | ")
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
  if (/%/.test(`${item} ${rest}`)) return "%";
  return rest.match(/\b(ppm|mg\/kg|g\/cm3|g\/ml)\b/i)?.[1] ?? (/\bC\b/.test(rest) ? "C" : "");
}

function methodOf(line: string) {
  return line.match(/\b((?:NY\/?T?|GB\/?T?|ISO|ASTM)[\w./-]*\d{2,}[\w./-]*)/i)?.[1] ?? "";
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
  const body = text.replace(/^\d{1,2}[.)]?\s+(?=[A-Za-z])/, "");
  const paired = measuredPair(body);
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
    return { item: cleanItem(match[1]), unit: unitOf(match[1], body), standard: match[2].trim(), analysis: match[3], method: methodOf(body), mdl: "" };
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
  return value.replace(/[,.%]+$/g, "").replace(/\s+/g, " ").trim();
}

function isIdentityLine(line: string) {
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(line) && !/@aquifert\.com/i.test(line)) return true;
  if (/(?:\+\d[\d\s().-]{7,}\d)|(?:\b[TM]:\s*\+?\d)/i.test(line)) return true;
  if (/[\u3400-\u9fff]/.test(line) && !/[A-Za-z]{3,}/.test(withoutCjk(line))) return true;
  if (/disclaimer|sampling personnel|sampling location/i.test(line)) return true;
  if (/https?:\/\/|www\./i.test(line) && !/aquifert\.com/i.test(line)) return true;
  if (/\bhong\s?kong\b|\bhongkong\b/i.test(line)) return true;
  if (/\b(?:RM|ROOM|FLOOR|TOWER)\b.+\d/i.test(line) && !/nitrogen|nitrate|acid/i.test(line)) return true;
  return false;
}

function isMetaLine(line: string) {
  return /^(product name|commodity|chemical formula|formula|molecular weight|cas|hs code|ec number|shelf life|origin|batch|sampling date|report number|testing completed|issue date|implementation standard|certificate of analysis|technical data sheet|un no|imdg|packing group|approved packing|standards|labell?ing|safety)\b/i.test(line.trim());
}

function isConclusion(line: string) {
  return /^(in conclusion|conclusion|we hereby|we as beneficiary|the quality of this batch)/i.test(line.trim());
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
  if (/^applications?\b/i.test(text) || /certificate|technical data/i.test(text)) return "";
  if (rowFromLine(text)) return "";
  if (supplierName.length > 2 && text.toLowerCase().includes(supplierName.toLowerCase())) return "";
  return text;
}

function commodityFrom(lines: string[], supplierName: string) {
  const labelled = pick(lines.join("\n"), /(?:product name|commodity)\s*[:：]\s*(.+)/i);
  if (labelled) return labelled;
  const candidates = lines.map((line) => suitableCommodity(line, supplierName)).filter(Boolean);
  const products = candidates.filter((line) => isProductLine(line));
  if (products.length) return products.slice(0, 2).join(" / ");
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
  const format = field(fields, "Format").toLowerCase() === "independent" ? "independent" : "simple";
  const meta = (format === "independent"
    ? [["Report number", field(fields, "Report number")], ["Testing completed", field(fields, "Testing completed")], ["Issue date", field(fields, "Issue date")]]
    : [["Batch number", field(fields, "Batch number")], ["Sampling date", field(fields, "Sampling date")]]
  ).filter(([, value]) => value);
  return {
    kind,
    format,
    commodity,
    meta: meta.map(([label, value]) => ({ label, value })),
    rows: rowsFromText(field(fields, "Results"), "coa"),
    physical: [],
    remarks: field(fields, "Remarks"),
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
  const independent = value("Format").toLowerCase() === "independent";
  const rows: TemplateRow[] = [
    row("Commodity", value("Commodity")),
    independent ? row("Report number", value("Report number")) : row("Batch number", value("Batch number")),
    independent ? row("Testing completed", value("Testing completed")) : row("Sampling date", value("Sampling date")),
  ];
  if (independent) rows.push(row("Issue date", value("Issue date")));
  rows.push(row(independent ? "Results (test item, unit, method, MDL, result)" : "Results (item, standard, analysis, method)", value("Results")));
  if (independent) rows.push(row("Remarks", value("Remarks")));
  if (!independent) rows.push(row("Certification wording", CERTIFICATION, "template"));
  rows.push(row("Footer", "Aquifert letterhead", "template"));
  return rows;
}

export function parseSupplierDocument(kind: "coa" | "tds", source: string, options?: { supplierName?: string }) {
  const supplierName = options?.supplierName?.trim() ?? "";
  const text = source.replace(/\r/g, "");
  const removed: RemovedLine[] = [];
  const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
  for (const line of lines) {
    const named = supplierName.length > 2 && line.toLowerCase().includes(supplierName.toLowerCase());
    if (/disclaimer/i.test(line)) {
      removed.push({ removed: line.slice(0, 180), replacement: kind === "tds" ? TDS_FOOTER : "" });
      continue;
    }
    if (isConclusion(line)) {
      removed.push({ removed: line.slice(0, 180), replacement: kind === "coa" ? CERTIFICATION : "" });
      continue;
    }
    if (named || isIdentityLine(line)) removed.push({ removed: line.slice(0, 180), replacement: "" });
  }

  const independent = kind === "coa" && /independent certificate|report number|testing completed|\bMDL\b/i.test(text);
  const commodity = commodityFrom(lines, supplierName);
  const physical = physicalRows(text);
  const physicalItems = new Set(physical.map((row) => row.item.toLowerCase()));
  const rows = specRowsFromLines(lines);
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
        Formula: pick(text, /(?:chemical\s*)?formula\s*[:：]\s*(.+)/i),
        "Molecular weight": pick(text, /molecular weight\s*[:：]\s*([\d.]+)/i),
        "HS code": pick(text, /HS(?:\s*code)?\s*[:：]\s*([0-9.]{4,})/i),
        "CAS number": pick(text, /CAS(?:\s*(?:number|no\.?))?\s*[:：]\s*([0-9]{2,}-[0-9-]+)/i),
        "EC number": pick(text, /EC(?:\s*(?:number|no\.?))?\s*[:：]\s*([0-9][0-9-]{4,})/i),
        "Shelf life": pick(text, /shelf\s*life\s*[:：]\s*(.+)/i),
        Properties: pick(text, /description\s*[:：]\s*(.+)/i) || unique.find((row) => /^appearance$/i.test(row.item))?.standard || "",
        Application: pick(text, /application\s*[:：]\s*(.+)/i),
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
        Format: independent ? "independent" : "simple",
        "Batch number": pick(text, /batch(?:\s*(?:number|no\.?))?\s*[:：]?\s*([A-Z0-9][A-Z0-9-]{3,})/i),
        "Sampling date": pick(text, /sampling date\s*[:：]?\s*([^\n]+)/i).replace(/sampling location[\s\S]*$/i, "").trim(),
        "Report number": pick(text, /report(?:\s*(?:number|no\.?))?\s*[:：]\s*([A-Z0-9-]+)/i),
        "Testing completed": pick(text, /testing completed\s*[:：]\s*(.+)/i),
        "Issue date": pick(text, /issue date\s*[:：]\s*(.+)/i),
        Results: rowsToText(unique, "coa"),
        Remarks: /\bND\b/.test(text) ? "ND = Not detected" : "",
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

export async function renderCertificatePdf(model: CertificateModel, logo?: Uint8Array) {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const NAVY = rgb(0.07, 0.16, 0.28);
  const GREEN = rgb(0.08, 0.42, 0.3);
  const INK = rgb(0.11, 0.11, 0.11);
  const RULE = rgb(0.82, 0.84, 0.86);
  const WHITE = rgb(1, 1, 1);
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mark = logo ? await doc.embedPng(logo).catch(() => null) : null;
  let page = doc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - 36;
  const left = 36;
  const width = PAGE_W - 72;

  const fresh = () => {
    page = doc.addPage([PAGE_W, PAGE_H]);
    y = PAGE_H - 36;
  };
  const room = (height: number) => {
    if (y - height < 56) fresh();
  };
  const paint = (text: string, options: { size: number; face?: typeof font; color?: ReturnType<typeof rgb>; indent?: number }) => {
    const face = options.face ?? font;
    const lines = wrap(text, face, options.size, width - (options.indent ?? 0));
    for (const line of lines) {
      room(options.size + 4);
      page.drawText(line, { x: left + (options.indent ?? 0), y, size: options.size, font: face, color: options.color ?? INK });
      y -= options.size + 4;
    }
  };

  if (mark) {
    const height = 28;
    const markWidth = (mark.width / mark.height) * height;
    page.drawImage(mark, { x: left, y: y - height + 8, width: markWidth, height });
    y -= height + 8;
  }

  if (model.kind === "tds") {
    page.drawRectangle({ x: left, y: y - 22, width, height: 22, color: NAVY });
    page.drawText("TECHNICAL DATA SHEET", { x: left + 8, y: y - 16, size: 11, font: bold, color: WHITE });
    y -= 34;
    if (model.commodity) {
      page.drawRectangle({ x: left, y: y - 20, width, height: 20, color: GREEN });
      page.drawText(pdfSafe(model.commodity).slice(0, 80), { x: left + 8, y: y - 14, size: 10, font: bold, color: WHITE });
      y -= 32;
    }
  } else {
    paint(model.format === "independent" ? "INDEPENDENT CERTIFICATE OF ANALYSIS" : "CERTIFICATE OF ANALYSIS", { size: 13, face: bold, color: NAVY });
    y -= 6;
    if (model.commodity) paint(model.commodity, { size: 11, face: bold });
  }

  for (const item of model.meta) {
    paint(`${item.label}:  ${item.value}`, { size: 9 });
  }
  y -= 8;

  const columns = model.kind === "tds"
    ? ["Inspection items", "Unit", "Standard"]
    : model.format === "independent"
      ? ["No", "Test item", "Unit", "Test method", "MDL", "Result"]
      : ["Item", "Standard", "Analysis", "Test method"];
  const weights = model.kind === "tds" ? [0.5, 0.15, 0.35] : model.format === "independent" ? [0.08, 0.28, 0.12, 0.22, 0.12, 0.18] : [0.34, 0.22, 0.2, 0.24];
  const drawHeader = () => {
    room(18);
    page.drawRectangle({ x: left, y: y - 4, width, height: 16, color: GREEN });
    let x = left + 4;
    columns.forEach((column, index) => {
      page.drawText(column, { x, y, size: 8, font: bold, color: WHITE });
      x += width * weights[index];
    });
    y -= 18;
  };
  drawHeader();
  model.rows.forEach((row, index) => {
    const cells = model.kind === "tds"
      ? [row.item, row.unit, row.standard || row.analysis]
      : model.format === "independent"
        ? [String(index + 1), row.item, row.unit, row.method, row.mdl, row.analysis || row.standard]
        : [row.item, row.standard, row.analysis, row.method];
    room(16);
    if (index % 2 === 0) page.drawRectangle({ x: left, y: y - 4, width, height: 14, color: rgb(0.96, 0.97, 0.96) });
    let x = left + 4;
    cells.forEach((cell, cellIndex) => {
      page.drawText(pdfSafe(cell).slice(0, 42), { x, y, size: 8, font, color: INK });
      x += width * weights[cellIndex];
    });
    y -= 14;
  });
  if (!model.rows.length) paint("No analytical rows were read from the supplier document.", { size: 9 });
  if (model.physical.length && model.kind === "tds") {
    y -= 10;
    paint("Physical analysis", { size: 10, face: bold, color: NAVY });
    drawHeader();
    model.physical.forEach((row, index) => {
      room(16);
      if (index % 2 === 0) page.drawRectangle({ x: left, y: y - 4, width, height: 14, color: rgb(0.96, 0.97, 0.96) });
      let x = left + 4;
      [row.item, row.unit, row.standard || row.analysis].forEach((cell, cellIndex) => {
        page.drawText(pdfSafe(cell).slice(0, 42), { x, y, size: 8, font, color: INK });
        x += width * weights[cellIndex];
      });
      y -= 14;
    });
  }

  y -= 8;
  if (model.remarks) paint(model.remarks, { size: 8 });
  if (model.format === "simple") {
    y -= 6;
    paint(CERTIFICATION, { size: 8, face: bold });
    paint("ISSUED BY: AQUIFERT LTD", { size: 9, face: bold });
    y -= 16;
    page.drawLine({ start: { x: left, y }, end: { x: left + 180, y }, thickness: 0.6, color: RULE });
    y -= 12;
    paint("Authorised signatory", { size: 8 });
  }

  y -= 12;
  room(36);
  page.drawLine({ start: { x: left, y }, end: { x: left + width, y }, thickness: 0.4, color: RULE });
  y -= 14;
  paint(model.kind === "tds" ? TDS_FOOTER : COA_FOOTER, { size: 7, color: rgb(0.35, 0.35, 0.35) });
  return doc.save();
}
