/** Published Aquifert details already used on the letterhead, the desk email, and the contact page. */
export const AQUIFERT_DETAILS = {
  name: "Aquifert Limited",
  address: "71-75 Shelton Street, London WC2H 9JQ",
  email: "enquiry@aquifert.com",
  phone: "+44 7401 608015",
  logo: "Aquifert logo",
};

export type RebrandSwap = {
  kind: "logo" | "name" | "email" | "phone" | "address";
  removed: string;
  replacement: string | null;
};

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE = /(?:\+\d{1,3}[\s.-]*)?(?:\(?\d{2,4}\)?[\s.-]+)\d{3,4}(?:[\s.-]*\d{2,4})+/g;

function found(text: string, pattern: RegExp) {
  return text.match(pattern) ?? [];
}

/** Pairs actually present in the supplier text with the Aquifert detail that replaces them. */
export function rebrandSwaps(report: string, supplier: { name?: string; email?: string }): RebrandSwap[] {
  const text = report.replace(/\s+/g, " ").trim();
  if (!text) return [];
  const swaps: RebrandSwap[] = [];
  const name = supplier.name?.trim() ?? "";
  if (name.length > 2 && text.toLowerCase().includes(name.toLowerCase())) {
    swaps.push({ kind: "name", removed: name, replacement: AQUIFERT_DETAILS.name });
  }
  const emails = [...new Set(found(text, EMAIL).map((item) => item.trim()))].filter((item) => !item.toLowerCase().endsWith("@aquifert.com"));
  const supplierEmail = supplier.email?.trim() ?? "";
  if (supplierEmail && !emails.some((item) => item.toLowerCase() === supplierEmail.toLowerCase()) && text.toLowerCase().includes(supplierEmail.toLowerCase())) {
    emails.unshift(supplierEmail);
  }
  for (const email of emails) swaps.push({ kind: "email", removed: email, replacement: AQUIFERT_DETAILS.email });
  const phones = [...new Set(found(text, PHONE).map((item) => item.trim()))].filter((item) => item.replace(/\D/g, "").length >= 8);
  for (const phone of phones) {
    if (phone.replace(/\D/g, "") === AQUIFERT_DETAILS.phone.replace(/\D/g, "")) continue;
    swaps.push({ kind: "phone", removed: phone, replacement: AQUIFERT_DETAILS.phone });
  }
  const addressLine = report.split(/\n/).map((line) => line.trim()).find((line) => {
    if (line.length < 8 || line.toLowerCase().includes("shelton street")) return false;
    return /\b(street|road|avenue|district|tower|floor|city|industrial|zone)\b/i.test(line);
  });
  if (addressLine) swaps.push({ kind: "address", removed: addressLine, replacement: AQUIFERT_DETAILS.address });
  if (swaps.length) swaps.unshift({ kind: "logo", removed: "Supplier logo", replacement: AQUIFERT_DETAILS.logo });
  return swaps;
}

/** Rewrites the supplier details that were found. The analysis figures stay. */
export function applyRebrand(report: string, swaps: RebrandSwap[]) {
  let next = report;
  const textual = swaps.filter((swap) => swap.kind !== "logo" && swap.replacement && swap.removed.length > 2);
  textual.sort((a, b) => b.removed.length - a.removed.length);
  for (const swap of textual) {
    const pattern = new RegExp(swap.removed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    next = next.replace(pattern, swap.replacement ?? "");
  }
  return next;
}
