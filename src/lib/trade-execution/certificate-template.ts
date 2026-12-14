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

const TDS_FOOTER =
  "Aquifert Limited | 71-75 Shelton Street, Covent Garden, London WC2H 9JQ, United Kingdom | Tel: +44 (0)7401 608015 | mol@aquifert.com | www.aquifert.com | Company No. 14506592";

const PAGE_W = 595.28;
const PAGE_H = 841.89;

/** Bump when extraction changes, so a stored Aquifert copy is read from the supplier file again. */
export const CERTIFICATE_PARSER = 7;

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
    .replace(/•/g, " | ")
    .replace(/[“”]/g, "\"")
    .replace(/[‘’]/g, "'")
    .replace(/[^\n\r\t\x20-\x7E₀₁₂₃₄₅₆₇₈₉·–]/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();

const field = (fields: { label: string; value: string }[], label: string) =>
  fields.find((item) => item.label === label)?.value.trim() ?? "";

/** True when the supplier PDF actually embeds an image, logo, stamp or watermark. */
export function supplierPdfHasImage(bytes: Uint8Array) {
  const sample = bytes.subarray(0, Math.min(bytes.length, 1_500_000));
  return /\/Subtype\s*\/Image/.test(new TextDecoder("latin1").decode(sample));
}

/** A supplier disclaimer stays off the Aquifert copy. Product facts on the same line are kept. */
export function stripSupplierDisclaimer(text: string) {
  return text
    .split(/\n/)
    .map((line) => line.replace(/\bdisclaimer\b\s*[:：.]?\s*.*$/i, "").trim())
    .filter((line) => line && !/\bdisclaimer\b/i.test(line))
    .join("\n")
    .trim();
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function supplierEmailPattern() {
  return /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
}

function supplierPhonePattern() {
  return /(?:\+\d[\d\s().-]{7,}\d)|(?:\b[TM]:\s*\+?\d[\d\s()-]{6,})/gi;
}

function supplierSitePattern() {
  return /https?:\/\/(?!(?:[a-z0-9-]+\.)*aquifert\.com)\S+|www\.(?!aquifert\.com)\S+/gi;
}

/** Drop supplier contact lines from one certificate field. Product numbers and names stay. */
export function cleanCertificateValue(value: string, supplierName = "") {
  const name = supplierName.trim();
  const kept: string[] = [];
  for (const raw of stripSupplierDisclaimer(value).split("\n")) {
    let line = raw.replace(supplierEmailPattern(), (email) => (/@aquifert\.com$/i.test(email) ? email : ""));
    line = line.replace(supplierPhonePattern(), "");
    line = line.replace(supplierSitePattern(), "");
    if (name.length > 2) line = line.replace(new RegExp(escapeRegExp(name), "ig"), "");
    line = line.replace(/\s{2,}/g, " ").replace(/\s+([,.:])/g, "$1").trim();
    if (!line) continue;
    if (/sampling personnel|sampling location/i.test(line)) continue;
    if (/[\u3400-\u9fff]/.test(line) && !/[A-Za-z]{3,}/.test(line.replace(/[\u3400-\u9fff]/g, " "))) continue;
    if (/^(supplier|company|manufacturer|address|tel|fax|email|e-mail|contact)\s*[:：]?$/i.test(line)) continue;
    kept.push(line);
  }
  return kept.join("\n").trim();
}

export function cleanCertificateFields(fields: { label: string; value: string }[], supplierName = "") {
  return fields.map((field) => ({ label: field.label, value: cleanCertificateValue(field.value, supplierName) }));
}

export function supplierIdentityLeft(text: string) {
  const found: string[] = [];
  const source = cleanCertificateValue(text);
  for (const email of source.match(supplierEmailPattern()) ?? []) {
    const domain = email.split("@")[1] || "";
    if (!/^aquifert\.com$/i.test(domain)) found.push(email);
  }
  if (supplierPhonePattern().test(source)) found.push("a phone number");
  for (const line of source.split("\n")) {
    if (/[\u3400-\u9fff]/.test(line) && !/[A-Za-z]{3,}/.test(line.replace(/[\u3400-\u9fff]/g, " "))) found.push("non-English text");
  }
  if (/disclaimer/i.test(source)) found.push("a disclaimer");
  if (/sampling personnel|sampling location/i.test(source)) found.push("sampling details");
  if (supplierSitePattern().test(source)) found.push("a website");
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
  if (text.length < 2 || text.length > 60) return false;
  if (/^(no|unit|mdl|result|test item|test method|remark:?)$/i.test(text)) return false;
  if (isIdentityLine(text) || isMetaLine(text) || isHeading(text) || looksLikeValue(text) || rowFromLine(text)) return false;
  return /[A-Za-z]/.test(text) && (text.length >= 3 || /^ph$/i.test(text));
}

function certificateRow(line: string): SpecRow | null {
  const match = line.match(/^(\d{1,2})\s+(.+?)\s+(%|ppm|mg\/kg|g\/l|g\/cm3|g\/ml|\/)\s+((?:NY\/?T?|GB\/?T?|ISO|ASTM)\s+[\w./-]+(?:\s+Clause\s+[\d.]+)?|In house method)\s+(\/|[\d.]+)\s+(ND|\/|[\d.]+)$/i);
  if (!match) return null;
  return {
    item: cleanItem(match[2] ?? ""),
    unit: match[3] === "/" ? "" : match[3] ?? "",
    standard: "",
    analysis: match[6] === "/" ? "" : match[6] ?? "",
    method: match[4] ?? "",
    mdl: match[5] === "/" ? "" : match[5] ?? "",
  };
}

/** A method printed above its row, with the clause printed below, belongs to that row. */
function attachSplitMethods(lines: string[]) {
  const next: string[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    const methodOnly = /^(?:NY\/?T?|GB\/?T?|ISO|ASTM)\s+[\w./-]+$/i.test(line);
    const row = lines[index + 1] ?? "";
    const clause = lines[index + 2] ?? "";
    const split = row.match(/^(\d{1,2}\s+.+?)\s+(\/|[\d.]+)\s+(ND|\/|[\d.]+)$/i);
    if (methodOnly && split) {
      const clauseText = /^Clause\s+[\d.]+$/i.test(clause) ? ` ${clause}` : "";
      next.push(`${split[1]} ${line}${clauseText} ${split[2]} ${split[3]}`.replace(/\s+/g, " "));
      index += clauseText ? 2 : 1;
      continue;
    }
    next.push(line);
  }
  return next;
}

/** A spec table often arrives as one line per cell, or as a row number followed by its cells. */
function specRowsFromLines(lines: string[]) {
  const rows: SpecRow[] = [];
  const prepared = attachSplitMethods(lines.map((line) => withoutCjk(normalizeSpecLine(line))).filter(Boolean));
  for (let index = 0; index < prepared.length; index += 1) {
    const line = prepared[index] ?? "";
    if (isHeading(line) || isTableHeader(line)) continue;
    const shaped = certificateRow(line);
    if (shaped) {
      rows.push(shaped);
      continue;
    }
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

function isUnitToken(line: string) {
  return /^(%|ppm|mg\/kg|g\/l|g\/cm3|g\/ml|\/)$/i.test(line);
}

function isMethodToken(line: string) {
  return /^(?:NY\/?T?|GB\/?T?|ISO|ASTM)\b/i.test(line) || /^in house\b/i.test(line);
}

function isResultToken(line: string) {
  return /^(?:ND|\/|[\d.]+%?)$/i.test(line);
}

function indexedCells(lines: string[], start: number): { row: SpecRow; next: number } | null {
  if (!isRowIndex(lines, start)) return null;
  const item = lines[start + 1] ?? "";
  let cursor = start + 2;
  let unit = "";
  if (isUnitToken(lines[cursor] ?? "") && (isMethodToken(lines[cursor + 1] ?? "") || isUnitToken(lines[cursor] ?? ""))) {
    unit = (lines[cursor] ?? "") === "/" ? "" : lines[cursor] ?? "";
    cursor += 1;
  }
  if (isMethodToken(lines[cursor] ?? "")) {
    let method = lines[cursor] ?? "";
    cursor += 1;
    if (/^clause\b/i.test(lines[cursor] ?? "")) {
      method = `${method} ${lines[cursor]}`;
      cursor += 1;
    }
    const mdl = lines[cursor] ?? "";
    const result = lines[cursor + 1] ?? "";
    if (isResultToken(mdl) && isResultToken(result) && !isRowIndex(lines, cursor)) {
      return {
        row: {
          item: cleanItem(item),
          unit,
          standard: "",
          analysis: result === "/" ? "" : result,
          method,
          mdl: mdl === "/" ? "" : mdl,
        },
        next: cursor + 2,
      };
    }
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

const TDS_STACK: Record<string, string> = {
  commodity: "Commodity",
  origin: "Origin",
  formula: "Formula",
  "molecular weight": "Molecular weight",
  "hs code": "HS code",
  "cas no": "CAS number",
  "cas no.": "CAS number",
  properties: "Properties",
  application: "Application",
  packing: "Packing",
  storage: "Storage",
};

function tdsSpecLine(line: string): SpecRow | null {
  const text = normalizeSpecLine(line);
  const withUnit = text.match(/^(.+?)\s+(%|ppm|mg\/kg|g\/l|g\/cm3|g\/ml)\s+(.+)$/i);
  if (withUnit && (withUnit[1]?.length ?? 0) <= 60 && !/^inspection items$/i.test(withUnit[1] ?? "")) {
    return { item: cleanItem(withUnit[1] ?? ""), unit: withUnit[2] ?? "", standard: (withUnit[3] ?? "").trim(), analysis: "", method: "", mdl: "" };
  }
  const ranged = text.match(/^(.+?)\s+([\d.]+\s*[\-–]\s*[\d.]+)\s+([\d.]+)$/i);
  if (ranged && (ranged[1]?.length ?? 0) <= 40) {
    return { item: cleanItem(ranged[1] ?? ""), unit: (ranged[2] ?? "").replace(/\s+/g, " "), standard: ranged[3] ?? "", analysis: "", method: "", mdl: "" };
  }
  return null;
}

/** Reads a TDS whose labels sit beside, or just above, their values. */
function readTdsSheet(lines: string[]) {
  const fields: Record<string, string> = {};
  const rows: SpecRow[] = [];
  let spec = false;
  let current = "";
  let pending: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || /^technical data sheet$/i.test(line)) continue;
    if (/\bdisclaimer\b/i.test(line)) {
      current = "";
      pending = [];
      continue;
    }
    if (/^specification$/i.test(line)) {
      spec = true;
      current = "";
      continue;
    }
    if (/^(inspection items|unit|standard)$/i.test(line)) continue;
    if (!spec) {
      const match = line.match(/^(commodity|origin|formula|molecular weight|hs code|cas no\.?|properties|application|packing|storage)(?:\s+|$)(.*)$/i);
      if (match) {
        const key = (match[1] ?? "").toLowerCase().replace(/\.$/, "");
        current = TDS_STACK[key] || TDS_STACK[`${key}.`] || "";
        const rest = (match[2] ?? "").trim();
        if (current && rest) fields[current] = rest;
        continue;
      }
      if (current && !/^[A-Z0-9 .()\-]{8,}$/.test(line)) {
        fields[current] = `${fields[current] ?? ""} ${line}`.replace(/\s+/g, " ").trim();
      }
      continue;
    }
    const row = tdsSpecLine(line);
    if (row) {
      pending = [];
      rows.push(row);
      continue;
    }
    pending.push(normalizeSpecLine(line));
    if (pending.length < 3) continue;
    const [item, unit, standard] = pending;
    pending = [];
    if (!item || !standard || /^(inspection items|unit|standard)$/i.test(item)) continue;
    rows.push({ item: cleanItem(item), unit: unit ?? "", standard, analysis: "", method: "", mdl: "" });
  }
  return { fields, rows };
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

  const sheet = kind === "tds" ? readTdsSheet(lines) : { fields: {}, rows: [] as SpecRow[] };
  const sheetRows = sheet.rows.length ? sheet.rows : unique;
  const values: Record<string, string> = kind === "tds"
    ? {
        Commodity: sheet.fields.Commodity || commodity,
        Origin: pick(text, /^origin\s*[:：]\s*(.+)/im) || sheet.fields.Origin || "",
        Formula: (pick(text, /(?:chemical\s*)?formula\s*[:：]\s*(.+)/i) || sheet.fields.Formula || "").replace(/([A-Za-z])\s+(?=\d)/g, "$1"),
        "Molecular weight": pick(text, /molecular weight\s*[:：]\s*([\d.]+)/i) || sheet.fields["Molecular weight"] || "",
        "HS code": pick(text, /HS(?:\s*code)?\s*[:：]\s*([0-9.]{4,})/i) || sheet.fields["HS code"] || "",
        "CAS number": pick(text, /CAS(?:\s*(?:number|no\.?))?\s*[:：]\s*([0-9]{2,}-[0-9-]+)/i) || sheet.fields["CAS number"] || "",
        "EC number": pick(text, /EC(?:\s*(?:number|no\.?))?\s*[:：]\s*([0-9][0-9-]{4,})/i),
        "Shelf life": pick(text, /shelf\s*life\s*[:：]\s*(.+)/i),
        Properties: pick(text, /description\s*[:：]\s*(.+)/i) || sheet.fields.Properties || unique.find((row) => /^appearance$/i.test(row.item))?.standard || "",
        Application: pick(text, /application\s*[:：]\s*(.+)/i) || sheet.fields.Application || paragraphAfter(lines, "Description"),
        Packing: pick(text, /^(?!approved\s)packing\s*[:：]\s*(.+)/im) || sheet.fields.Packing || pick(text, /approved packing\s*[:：]\s*(.+)/i),
        Storage: pick(text, /storage\s*[:：]\s*(.+)/i) || sheet.fields.Storage || "",
        Specification: rowsToText(sheetRows, "tds"),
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
  const fields = labels.map((label) => ({ label, value: pdfSafe(stripSupplierDisclaimer(values[label] || "")) }));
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

/** Letter page laid out to the Magnesium Nitrate certificate: Carlito, the same columns, and the same footer. */
async function renderCoaReplica(model: CertificateModel) {
  const { PDFDocument, rgb } = await import("pdf-lib");
  const { readFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const fontkit = (await import("@pdf-lib/fontkit")).default;
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle("Independent Certificate of Analysis");
  doc.setAuthor("Aquifert Limited");
  doc.setCreator("Aquifert");
  doc.setProducer("Aquifert");
  const root = process.cwd();
  const read = (parts: string[]) => readFile(join(root, ...parts));
  const font = await doc.embedFont(await read(["src", "lib", "trade-execution", "fonts", "Carlito-Regular.ttf"]), { features: { liga: false } });
  const bold = await doc.embedFont(await read(["src", "lib", "trade-execution", "fonts", "Carlito-Bold.ttf"]), { features: { liga: false } });
  const logo = await doc.embedPng(await read(["public", "brand", "coa-logo.png"]));
  const footerArt = await doc.embedPng(await read(["public", "brand", "coa-footer.png"]));
  const pageW = 612;
  const pageH = 792;
  const navy = rgb(0.039, 0.184, 0.255);
  const ink = rgb(0, 0, 0);
  const link = rgb(0.404, 0.659, 0.569);
  const grey = rgb(0x73 / 255, 0x73 / 255, 0x73 / 255);
  const white = rgb(1, 1, 1);
  const cols = [44, 78, 243, 294, 426, 469, 532];
  const headers = ["No", "Test Item", "Unit", "Test Method", "MDL", "Result"];
  type Face = typeof font;
  const rise = (face: Face, size: number) => {
    const metrics = (face as unknown as { embedder?: { font?: { ascent?: number; unitsPerEm?: number } } }).embedder?.font;
    if (metrics?.ascent && metrics.unitsPerEm) return (metrics.ascent / metrics.unitsPerEm) * size;
    return size * 0.75;
  };
  const baseline = (glyphTop: number, size: number, face: Face) => pageH - glyphTop - rise(face, size);
  const pages: ReturnType<typeof doc.addPage>[] = [];
  const addPage = () => {
    const item = doc.addPage([pageW, pageH]);
    pages.push(item);
    item.drawImage(footerArt, { x: 0, y: 0, width: pageW, height: 240 });
    item.drawImage(logo, { x: 162, y: pageH - 92, width: 255, height: 92 });
    return item;
  };
  const textAt = (item: ReturnType<typeof doc.addPage>, value: string, x: number, glyphTop: number, size: number, face: Face, color = ink) => {
    const safe = pdfSafe(value);
    if (!safe) return;
    item.drawText(safe, { x, y: baseline(glyphTop, size, face), size, font: face, color });
  };
  const centered = (value: string, face: Face, size: number, left: number, right: number) => {
    const width = face.widthOfTextAtSize(pdfSafe(value), size);
    return left + (right - left - width) / 2;
  };
  const rule = (item: ReturnType<typeof doc.addPage>, x1: number, x2: number, y1: number, y2: number) => {
    item.drawLine({ start: { x: x1, y: pageH - y1 }, end: { x: x2, y: pageH - y2 }, thickness: 0.6, color: ink });
  };
  const banner = (item: ReturnType<typeof doc.addPage>) => {
    item.drawRectangle({ x: 49, y: pageH - 146, width: 480, height: 24, color: navy });
    const title = "Independent Certificate of Analysis";
    textAt(item, title, centered(title, bold, 20, 49, 529), 126, 20, bold, white);
  };
  const methodLines = (method: string) => {
    const text = pdfSafe(method).trim();
    if (!text) return ["/"];
    const clause = text.match(/^(.*)\s+(Clause\s+.+)$/i);
    if (clause) return [clause[1], clause[2]];
    if (font.widthOfTextAtSize(text, 14) <= 124) return [text];
    return wrap(text, font, 14, 124);
  };
  const records = model.rows.map((row, index) => {
    const lines = [
      [String(index + 1)],
      [pdfSafe(row.item) || ""],
      [pdfSafe(row.unit) || "/"],
      methodLines(row.method),
      [pdfSafe(row.mdl) || "/"],
      [pdfSafe(row.analysis || row.standard) || ""],
    ];
    const depth = Math.max(...lines.map((line) => line.length), 1);
    return { lines, height: depth === 1 ? 19 : 19 + (depth - 1) * 16.5 };
  });
  let page = addPage();
  banner(page);
  const facts: [string, string][] = [
    ["COMMODITY", model.commodity],
    ["Report Number", model.meta.find((item) => item.label === "Report Number")?.value ?? ""],
    ["Testing Completed", model.meta.find((item) => item.label === "Testing Completed")?.value ?? ""],
    ["Issue Date", model.meta.find((item) => item.label === "Issue Date")?.value ?? ""],
  ];
  facts.forEach(([label, value], index) => {
    const glyphTop = 164 + index * 19.5;
    const tag = `${label}: `;
    textAt(page, tag, 50, glyphTop, 16, bold);
    textAt(page, value, 50 + bold.widthOfTextAtSize(tag, 16), glyphTop, 16, font);
  });
  let cursor = 0;
  let tableTop = 272;
  const paintRows = (from: number, top: number) => {
    const bands = [top, top + 19];
    let rowTop = top + 19;
    let index = from;
    page.drawRectangle({ x: 44, y: pageH - (top + 19), width: 488, height: 19, color: navy });
    headers.forEach((label, cellIndex) => {
      const left = cols[cellIndex] ?? 0;
      const right = cols[cellIndex + 1] ?? left;
      textAt(page, label, centered(label, bold, 14, left, right), top + 4, 14, bold, white);
    });
    while (index < records.length) {
      const record = records[index];
      if (!record || rowTop + record.height > 640) break;
      record.lines.forEach((cell, cellIndex) => {
        const left = cols[cellIndex] ?? 0;
        const right = cols[cellIndex + 1] ?? left;
        const face = cellIndex === 0 ? bold : font;
        const offset = cell.length > 1 ? 4 : 4 + ((record.lines.reduce((max, item) => Math.max(max, item.length), 1) - 1) * 16.5) / 2;
        cell.forEach((line, lineIndex) => {
          textAt(page, line, centered(line, face, 14, left, right), rowTop + offset + lineIndex * 16.5, 14, face);
        });
      });
      rowTop += record.height;
      bands.push(rowTop);
      index += 1;
    }
    for (const band of bands) rule(page, 44, 532, band, band);
    rule(page, 44, 44, top, rowTop);
    rule(page, 532, 532, top, rowTop);
    for (let edge = 1; edge < cols.length - 1; edge += 1) rule(page, cols[edge] ?? 0, cols[edge] ?? 0, top, rowTop);
    return { index, bottom: rowTop };
  };
  let first = true;
  while (cursor < records.length || first) {
    if (!first) {
      page = addPage();
      banner(page);
      tableTop = 168;
    }
    const previous = cursor;
    const painted = paintRows(cursor, tableTop);
    cursor = painted.index;
    if (first && model.remarks.trim()) {
      let glyphTop = painted.bottom + 4;
      textAt(page, "Remark:", 50, glyphTop, 16, bold);
      for (const line of model.remarks.split(/\n/).map((item) => item.trim()).filter(Boolean)) {
        const size = /^ND = Not detected$/i.test(line) ? 16 : 11;
        glyphTop += size === 16 ? 19 : 16;
        textAt(page, line, 50, glyphTop, size, bold);
      }
    }
    if (cursor >= records.length || cursor === previous) break;
    first = false;
  }
  for (const item of pages) {
    const site = "www.aquifert.com";
    textAt(item, site, 49, 685, 12, bold, link);
    item.drawLine({
      start: { x: 49, y: pageH - 697 },
      end: { x: 49 + bold.widthOfTextAtSize(site, 12), y: pageH - 697 },
      thickness: 1,
      color: link,
    });
    textAt(item, "LONDON OFFICE", 49, 714.2, 9, font, grey);
    textAt(item, "71-75 Shelton Street  London", 49, 727.8, 9, font, grey);
    textAt(item, "WC2H 9JQ  United Kingdom", 49, 741.2, 9, font, grey);
  }
  return doc.save();
}

/** A4 sheet laid out to the Magnesium Nitrate technical data sheet. */
async function renderTdsReplica(model: CertificateModel) {
  const { PDFDocument, rgb } = await import("pdf-lib");
  const { readFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const fontkit = (await import("@pdf-lib/fontkit")).default;
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle("Technical Data Sheet");
  doc.setAuthor("Aquifert Limited");
  doc.setCreator("Aquifert");
  doc.setProducer("Aquifert");
  const root = process.cwd();
  const read = (parts: string[]) => readFile(join(root, ...parts));
  const font = await doc.embedFont(await read(["src", "lib", "trade-execution", "fonts", "Arimo-Regular.ttf"]), { subset: false, features: { liga: false } });
  const bold = await doc.embedFont(await read(["src", "lib", "trade-execution", "fonts", "Arimo-Bold.ttf"]), { subset: false, features: { liga: false } });
  const logo = await doc.embedPng(await read(["public", "brand", "tds-logo.png"]));
  const pageW = 595.3;
  const pageH = 841.89;
  const navy = rgb(0.1216, 0.2314, 0.3529);
  const green = rgb(0.4, 0.6824, 0.5725);
  const blue = rgb(0x0d / 255, 0x73 / 255, 0xb1 / 255);
  const ink = rgb(0, 0, 0);
  const body = rgb(0x1a / 255, 0x1a / 255, 0x1a / 255);
  const grey = rgb(0x55 / 255, 0x55 / 255, 0x55 / 255);
  const pale = rgb(0.9333, 0.9647, 0.949);
  const hair = rgb(0.749, 0.851, 0.8);
  const white = rgb(1, 1, 1);
  const left = 56.7;
  const right = 538.6;
  const valueX = 192.8;
  type Face = typeof font;
  const rise = (face: Face, size: number) => {
    const metrics = (face as unknown as { embedder?: { font?: { ascent?: number; unitsPerEm?: number } } }).embedder?.font;
    if (metrics?.ascent && metrics.unitsPerEm) return (metrics.ascent / metrics.unitsPerEm) * size;
    return size * 0.9;
  };
  const shown = (value: string) => pdfSafe(value).replace(/>=/g, "≥").replace(/<=/g, "≤");
  const pages: ReturnType<typeof doc.addPage>[] = [];
  const addPage = () => {
    const item = doc.addPage([pageW, pageH]);
    pages.push(item);
    item.drawImage(logo, { x: 56.7, y: pageH - 84, width: 150, height: 39 });
    item.drawRectangle({ x: 56.7, y: pageH - 116.7, width: 481.8, height: 20.7, color: navy });
    item.drawRectangle({ x: 56.7, y: pageH - 130.5, width: 481.8, height: 13.8, color: green });
    const title = "TECHNICAL DATA SHEET";
    const titleSize = 18;
    const titleWidth = bold.widthOfTextAtSize(title, titleSize);
    item.drawText(title, { x: 56.7 + (481.8 - titleWidth) / 2, y: pageH - 96.6 - rise(bold, titleSize), size: titleSize, font: bold, color: white });
    const product = shown(model.commodity).toUpperCase();
    let productSize = 12;
    while (productSize > 8 && bold.widthOfTextAtSize(product, productSize) > 460) productSize -= 0.5;
    const productWidth = bold.widthOfTextAtSize(product, productSize);
    if (product) item.drawText(product, { x: 56.7 + (481.8 - productWidth) / 2, y: pageH - 117.1 - rise(bold, productSize), size: productSize, font: bold, color: white });
    return item;
  };
  const textAt = (item: ReturnType<typeof doc.addPage>, value: string, x: number, glyphTop: number, size: number, face: Face, color = ink, raw = false) => {
    const safe = raw ? value : shown(value);
    if (!safe) return;
    item.drawText(safe, { x, y: pageH - glyphTop - rise(face, size), size, font: face, color });
  };
  let page = addPage();
  let glyphTop = 150.3;
  const facts = model.meta.filter((item) => !["Standards", "Labelling", "Safety", "Transport"].includes(item.label));
  const paintFact = (label: string, value: string) => {
    const lines = wrap(shown(value), font, 9.5, right - valueX);
    const ruleAt = glyphTop + 14.4 + Math.max(0, lines.length - 1) * 10.9;
    if (ruleAt > 760) {
      page = addPage();
      glyphTop = 150.3;
      return paintFact(label, value);
    }
    textAt(page, label, left, glyphTop, 9, bold, blue);
    lines.forEach((line, index) => textAt(page, line, valueX, glyphTop + index * 10.9, 9.5, font));
    page.drawLine({ start: { x: left, y: pageH - ruleAt }, end: { x: right, y: pageH - ruleAt }, thickness: 0.5, color: hair });
    glyphTop = ruleAt + 4;
  };
  for (const fact of facts) paintFact(TDS_FACE[fact.label] || fact.label.toUpperCase(), fact.value);
  glyphTop += 16.5;
  textAt(page, "SPECIFICATION", left, glyphTop, 11, bold, blue);
  let tableTop = glyphTop + 19.4;
  const cols = [57, 288.8, 388.8, 538.8];
  const records = model.rows.map((row) => [row.item, row.unit, row.standard || row.analysis]);
  const paintTable = (rows: string[][], top: number) => {
    const height = 20.4;
    let cursor = top;
    const drawHeader = () => {
      page.drawRectangle({ x: cols[0], y: pageH - (cursor + height), width: cols[3] - cols[0], height, color: green });
      const headers = ["Inspection Items", "Unit", "Standard"];
      headers.forEach((label, index) => {
        const x0 = cols[index] ?? 0;
        const x1 = cols[index + 1] ?? x0;
        const x = index === 0 ? x0 + 7.1 : x0 + ((x1 - x0) - bold.widthOfTextAtSize(label, 9.5)) / 2;
        textAt(page, label, x, cursor + 5.3, 9.5, bold, white);
      });
      cursor += height;
    };
    drawHeader();
    let index = 0;
    while (index < rows.length) {
      if (cursor + height > 770) break;
      const stripe = index % 2 === 0 ? white : pale;
      for (let cell = 0; cell < 3; cell += 1) {
        const x0 = cols[cell] ?? 0;
        const x1 = cols[cell + 1] ?? x0;
        page.drawRectangle({ x: x0, y: pageH - (cursor + height), width: x1 - x0, height, color: stripe });
      }
      const record = rows[index] ?? [];
      record.forEach((cell, cellIndex) => {
        const x0 = cols[cellIndex] ?? 0;
        const x1 = cols[cellIndex + 1] ?? x0;
        const text = shown(cell);
        const x = cellIndex === 0 ? x0 + 7.1 : x0 + ((x1 - x0) - font.widthOfTextAtSize(text, 9.5)) / 2;
        textAt(page, text, x, cursor + 5.3, 9.5, font, body);
      });
      cursor += height;
      index += 1;
    }
    const bottom = cursor;
    page.drawLine({ start: { x: cols[0], y: pageH - top }, end: { x: cols[3], y: pageH - top }, thickness: 0.5, color: hair });
    page.drawLine({ start: { x: cols[0], y: pageH - bottom }, end: { x: cols[3], y: pageH - bottom }, thickness: 0.5, color: hair });
    for (const edge of cols) page.drawLine({ start: { x: edge, y: pageH - top }, end: { x: edge, y: pageH - bottom }, thickness: 0.5, color: hair });
    let band = top + height;
    for (let row = 0; row < index; row += 1) {
      page.drawLine({ start: { x: cols[0], y: pageH - band }, end: { x: cols[3], y: pageH - band }, thickness: 0.5, color: hair });
      band += height;
    }
    return { index, bottom };
  };
  let remaining = records;
  let firstTable = true;
  while (remaining.length || firstTable) {
    if (!firstTable) {
      page = addPage();
      tableTop = 150.3;
    }
    const painted = paintTable(remaining, tableTop);
    remaining = remaining.slice(painted.index);
    glyphTop = painted.bottom + 16;
    firstTable = false;
    if (!remaining.length) break;
  }
  const tail = model.meta.filter((item) => ["Standards", "Labelling", "Safety", "Transport"].includes(item.label));
  for (const fact of tail) paintFact(TDS_FACE[fact.label] || fact.label.toUpperCase(), fact.value);
  if (model.physical.length) {
    glyphTop += 8;
    textAt(page, "PHYSICAL ANALYSIS", left, glyphTop, 11, bold, blue);
    paintTable(model.physical.map((row) => [row.item, row.unit, row.standard || row.analysis]), glyphTop + 19.4);
  }
  const address = "  |  71-75 Shelton Street, Covent Garden, London WC2H 9JQ, United Kingdom";
  const phone = "Tel: +44 (0)7401 608015  |  mol@aquifert.com  |  www.aquifert.com  |  Company No. 14506592";
  for (const item of pages) {
    item.drawLine({ start: { x: 56.7, y: pageH - 789.4 }, end: { x: 538.5, y: pageH - 789.4 }, thickness: 1, color: green });
    const name = "Aquifert Limited";
    const lineWidth = bold.widthOfTextAtSize(name, 8.5) + font.widthOfTextAtSize(address, 8);
    let x = 56.7 + (481.8 - lineWidth) / 2;
    textAt(item, name, x, 796.2, 8.5, bold, blue, true);
    x += bold.widthOfTextAtSize(name, 8.5);
    textAt(item, address, x, 796.7, 8, font, grey, true);
    const phoneWidth = font.widthOfTextAtSize(phone, 8);
    textAt(item, phone, 56.7 + (481.8 - phoneWidth) / 2, 808, 8, font, grey, true);
  }
  return doc.save();
}

export async function renderCertificatePdf(model: CertificateModel, logo?: Uint8Array) {
  void logo;
  if (model.kind === "coa") return renderCoaReplica(model);
  return renderTdsReplica(model);
}
