import { extractEnquiryFields } from "@/lib/email-enquiries/draft-reply";
import type { EmailThread } from "@/lib/email-enquiries/logic";
import { shownSpecification, splitProductSpecification } from "@/lib/whatsapp/rfq-collect-logic";

export type EnquiryRfqFields = {
  product: string;
  specification: string;
  quantity: string;
  packing: string;
  dischargePort: string;
  destination: string;
  incoterm: string;
  shipment: string;
};

function stored(thread: EmailThread, name: string) {
  return thread.fields[name]?.value?.trim() ?? "";
}

/** Desk corrections win. A blank field is filled from the latest buyer letter. */
export function enquiryRfqFields(thread: EmailThread, latestText: string): EnquiryRfqFields {
  const guessed = extractEnquiryFields(`${thread.subject}\n${latestText}`);
  const pick = (name: string) => {
    const current = thread.fields[name];
    if (current?.source === "corrected") return current.value.trim();
    return stored(thread, name) || guessed[name]?.value?.trim() || "";
  };
  const dischargePort = pick("dischargePort") || pick("destination") || guessed.dischargePort?.value?.trim() || "";
  const destination = pick("destination");
  const split = splitProductSpecification(pick("product"), pick("specification"));
  return {
    product: split.product,
    specification: shownSpecification(split.product, split.specification),
    quantity: pick("quantity"),
    packing: pick("packing"),
    dischargePort,
    destination: destination && destination !== dischargePort ? destination : destination,
    incoterm: pick("incoterm"),
    shipment: pick("shipment"),
  };
}

export function enquiryRfqGap(fields: EnquiryRfqFields) {
  if (!fields.product) return "Add the product before sending the RFQ.";
  if (!fields.quantity) return "Add the quantity before sending the RFQ.";
  return "";
}
