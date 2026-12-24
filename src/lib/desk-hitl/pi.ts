import { parseFirmOrder, type FirmOrderDraft } from "@/lib/firm-order/types";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";

const emptySupplier: FirmOrderDraft["supplier"] = {
  name: "",
  attention: "",
  address: "",
  city: "",
  country: "",
  wechat_open_id: "",
};

export type PiEditorValues = {
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  product: string;
  specification: string;
  quantityMt: string;
  unitPrice: string;
  packing: string;
  incoterm: string;
  loadPort: string;
  dischargePort: string;
  origin: string;
  shipping: string;
  paymentTerms: string;
  additionalInformation: string;
  invoiceNumber: string;
  invoiceDate: string;
  /** Firm-offer terms. Omitted on the proforma and sales-contract forms, which leave the stored values as they are. */
  freeDays?: string;
  law?: string;
  validity?: string;
  inspection?: string;
};

const str = (value: unknown) => (typeof value === "string" ? value : "");

export function valuesFromPi(order: FirmOrderDraft): PiEditorValues {
  return {
    buyerName: str(order.buyer?.name),
    buyerEmail: str(order.buyer?.email),
    buyerPhone: str(order.buyer?.phone),
    product: str(order.product),
    specification: shownSpecification(str(order.product), str(order.form_grade)),
    quantityMt: order.quantity_mt ? String(order.quantity_mt) : "",
    unitPrice: order.unit_price_usd != null ? String(order.unit_price_usd) : "",
    packing: str(order.packing),
    incoterm: str(order.incoterm),
    loadPort: str(order.load_port),
    dischargePort: str(order.discharge_port || order.price_basis),
    origin: str(order.origin),
    shipping: str(order.shipping),
    paymentTerms: str(order.payment_terms),
    additionalInformation: str(order.additional_information),
    invoiceNumber: str(order.order_ref),
    invoiceDate: str(order.po_date),
    freeDays: str(order.free_days),
    law: str(order.law),
    validity: str(order.validity),
    inspection: str(order.inspection),
  };
}

function num(value: string) {
  const n = Number(String(value ?? "").replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : NaN;
}

/** Matt’s form → stored PI. Always proforma; supplier identity never written. */
export function applyPiEditor(order: FirmOrderDraft, values: PiEditorValues): FirmOrderDraft | { error: string } {
  const product = values.product.trim();
  if (!product) return { error: "Product is required." };
  const quantity_mt = num(values.quantityMt);
  if (!Number.isFinite(quantity_mt) || quantity_mt <= 0) return { error: "Quantity must be a number greater than 0." };
  const unit_price_usd = num(values.unitPrice);
  if (!Number.isFinite(unit_price_usd) || unit_price_usd <= 0) return { error: "Buyer unit price must be a number greater than 0." };
  const email = values.buyerEmail.trim();
  if (email && !email.includes("@")) return { error: "Buyer email looks invalid." };

  return {
    ...order,
    document: "proforma",
    product,
    form_grade: shownSpecification(product, values.specification) || values.specification.trim() || order.form_grade,
    quantity_mt,
    unit_price_usd,
    packing: values.packing.trim(),
    incoterm: values.incoterm.trim(),
    load_port: values.loadPort.trim(),
    discharge_port: values.dischargePort.trim(),
    price_basis: values.dischargePort.trim() || order.price_basis,
    origin: values.origin.trim(),
    shipping: values.shipping.trim(),
    payment_terms: values.paymentTerms.trim(),
    additional_information: values.additionalInformation.trim(),
    order_ref: values.invoiceNumber.trim() || order.order_ref,
    po_date: values.invoiceDate.trim() || order.po_date,
    supplier: emptySupplier,
    buyer: {
      name: values.buyerName.trim() || null,
      email: email || null,
      phone: values.buyerPhone.trim() || null,
    },
  };
}

/** Matt’s form → stored sales contract. Buyer price only; supplier identity never written. */
export function applySalesContractEditor(order: FirmOrderDraft, values: PiEditorValues): FirmOrderDraft | { error: string } {
  const next = applyPiEditor(order, values);
  if ("error" in next) return next;
  return { ...next, document: "sales_contract", status: "SALES_CONTRACT" };
}

/** Matt’s form → stored firm offer. Buyer price only; supplier identity never written. */
export function applyFirmOfferEditor(order: FirmOrderDraft, values: PiEditorValues): FirmOrderDraft | { error: string } {
  const next = applyPiEditor(order, values);
  if ("error" in next) return next;
  return {
    ...next,
    document: "firm_offer",
    status: "FIRM_OFFER",
    free_days: str(values.freeDays ?? order.free_days).trim(),
    law: str(values.law ?? order.law).trim(),
    validity: str(values.validity ?? order.validity).trim(),
    inspection: str(values.inspection ?? order.inspection).trim(),
  };
}

/** n8n PI payload → stored draft. Rejects firm offer / PO / supplier pack. */
export function proformaFromN8n(body: unknown): FirmOrderDraft | null {
  const parsed = parseFirmOrder(body);
  if (!parsed || parsed.document !== "proforma") return null;
  return { ...parsed, document: "proforma", supplier: emptySupplier };
}
