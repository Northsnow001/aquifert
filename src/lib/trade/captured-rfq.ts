const INCOTERM = /\b(EXW|FCA|FAS|FOB|CFR|CIF|CPT|CIP|DPU|DDP)\b/i;
const DAP_TERM = /\b(?:incoterms?|terms?|on)\s+DAP\b|\bDAP\s+(?:terms?|incoterm)/i;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim());

function first(...values: unknown[]) {
  for (const value of values) {
    const next = text(value);
    if (next) return next;
  }
  return "";
}

function extractBag(extras: Record<string, unknown>) {
  const nested = extras.rfq_extract;
  const extract = nested && typeof nested === "object" && !Array.isArray(nested) ? (nested as Record<string, unknown>) : {};
  return { ...extras, ...extract };
}

function labelled(blob: string, label: string) {
  const match = blob.match(new RegExp(`${label}\\s*:\\s*([^\\n•]+)`, "i"));
  return match ? match[1].replace(/\s+/g, " ").trim() : "";
}

/** Grade written beside the product, for example NPK 8-12-20 or Urea 46%. */
function gradeBesideProduct(blob: string, product: string) {
  const name = product.trim();
  if (!name || !blob.trim()) return "";
  const escaped = escapeRegExp(name);
  const match = blob.match(
    new RegExp(
      `\\b${escaped}\\s*[-–:]?\\s*(\\d{1,2}\\s*[-–]\\s*\\d{1,2}\\s*[-–]\\s*\\d{1,2}(?:\\s*\\+\\s*\\d+(?:\\.\\d+)?\\s*[A-Za-z]?)?|\\d+(?:\\.\\d+)?\\s*%)`,
      "i",
    ),
  );
  return match ? match[1].replace(/\s+/g, " ").trim() : "";
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Fills blank RFQ columns from the agent extract and from what the buyer actually wrote. */
export function resolveCapturedRfq(input: {
  specification: string;
  incoterm: string;
  destinationPort: string;
  destinationCountry: string;
  rawMessage: string;
  extras: Record<string, unknown>;
  thread: string[];
  product?: string;
}) {
  const bag = extractBag(input.extras);
  const blob = [input.rawMessage, ...input.thread].filter(Boolean).join("\n");
  const specification = first(
    input.specification,
    bag.form_grade,
    bag.specs_notes,
    bag.specification,
    labelled(blob, "specifications?"),
    gradeBesideProduct(blob, input.product || ""),
  );
  const spec = /no specific specs/i.test(specification) ? "" : specification;
  const fromText = blob.match(INCOTERM)?.[1] || (DAP_TERM.test(blob) ? "DAP" : "");
  const incoterm = first(input.incoterm, bag.incoterm_pref, bag.incoterm, bag.incoterms, fromText).toUpperCase();
  const destinationPort = first(input.destinationPort, bag.discharge_port, bag.destination_port, bag.destination);
  let destinationCountry = first(input.destinationCountry, bag.destination_country, bag.country, bag.destination, labelled(blob, "destination country"));
  if (!destinationCountry && destinationPort.includes(",")) destinationCountry = destinationPort.split(",").pop()?.trim() || "";
  if (!destinationCountry && destinationPort && new RegExp(`\\bto\\s+${escapeRegExp(destinationPort)}\\b`, "i").test(blob)) {
    destinationCountry = destinationPort;
  }
  if (!destinationCountry) {
    const toCountry = blob.match(/\bto\s+([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)?)\b/);
    if (toCountry) destinationCountry = toCountry[1];
  }
  const known = /^(EXW|FCA|FAS|FOB|CFR|CIF|CPT|CIP|DAP|DPU|DDP)$/.test(incoterm);
  return {
    specification: spec,
    incoterm: known ? incoterm : "",
    destinationPort,
    destinationCountry,
  };
}
