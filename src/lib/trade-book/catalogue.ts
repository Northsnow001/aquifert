import type { Party } from "@/lib/trade-book/types";

export type StandardDoc = { type: string; name: string; party: Party; converts: boolean; optional?: boolean; created?: boolean };

export const STANDARD_DOCS: StandardDoc[] = [
  { type: "sales_contract", name: "Sales Contract", party: "buyer", converts: false, created: true },
  { type: "proforma_invoice", name: "Proforma Invoice", party: "buyer", converts: false },
  { type: "documentary_instructions", name: "Documentary Instructions", party: "buyer", converts: true },
  { type: "import_permit", name: "Import Permit", party: "buyer", converts: false, optional: true },
  { type: "purchase_contract", name: "Purchase Contract", party: "supplier", converts: true },
  { type: "coa", name: "Certificate of Analysis", party: "supplier", converts: true },
  { type: "tds", name: "Technical Data Sheet", party: "supplier", converts: true, optional: true },
  { type: "bag_label", name: "Bag / Label Design", party: "supplier", converts: false },
  { type: "packing_list", name: "Packing List", party: "supplier", converts: true, optional: true },
  { type: "purchase_order", name: "Purchase Order", party: "supplier", converts: false, created: true },
];

export function standardDoc(type: string) {
  return STANDARD_DOCS.find((item) => item.type === type) ?? null;
}

export const ALLOWED_UPLOAD = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "image/jpeg",
  "image/png",
]);

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export function uploadAllowed(name: string, mime: string, size: number) {
  const lower = name.toLowerCase();
  const typeOk = ALLOWED_UPLOAD.has(mime) || /\.(pdf|docx|xlsx|jpg|jpeg|png)$/.test(lower);
  if (!typeOk) return "Use a PDF, DOCX, XLSX, JPG or PNG file.";
  if (size <= 0) return "That file is empty.";
  if (size > MAX_UPLOAD_BYTES) return "Each file must be 25 MB or smaller.";
  return "";
}
