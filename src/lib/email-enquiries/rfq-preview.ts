import type { EnquiryRfqFields } from "@/lib/email-enquiries/rfq-fields";
import { supplierNoticeText } from "@/lib/trade/supplier-wechat";
import { shownSpecification } from "@/lib/whatsapp/rfq-collect-logic";

function quantityLabel(quantity: string) {
  const raw = quantity.trim();
  if (!raw) return "";
  const n = raw.replace(/,/g, "").match(/(\d+(?:\.\d+)?)/);
  return n ? `${n[1]}MT` : raw;
}

/** The supplier RFQ as it will be sent, before an RFQ number exists. Buyer details stay out. */
export function supplierRfqPreview(fields: EnquiryRfqFields) {
  const product = fields.product.trim();
  const specification = shownSpecification(product, fields.specification);
  const notice = supplierNoticeText({
    code: "RFQ number assigned on approval",
    product,
    specification,
    quantity: quantityLabel(fields.quantity),
    destination: fields.dischargePort.trim() || fields.destination.trim(),
    timing: fields.shipment.trim(),
    deadline: "",
    packing: fields.packing,
    incoterm: fields.incoterm,
  });
  return `${notice}\n\nPlease reply to this email with the RFQ number, your price in USD/MT, Incoterms, quantity, packing, load port and validity — or NO OFFER.\n\nKind regards,\nAquifert`;
}
