import { selectedOffer } from "@/lib/desk-hitl/logic";
import type { DeskDeal, ShipmentStage } from "@/lib/desk-hitl/types";
import { displayRfqCode } from "@/lib/trade/rfq-code";

const STAGE_LABEL: Record<ShipmentStage, string> = {
  contract_signed: "Contract signed",
  sblc_issued: "SBLC issued",
  cargo_ready: "Cargo ready",
  loading: "Loading",
  sailed: "Sailed",
  arrived: "Arrived",
  discharged: "Discharged",
  delivered: "Delivered",
};

export function fillCadence(template: string, deal: DeskDeal) {
  const offer = selectedOffer(deal);
  const tracking = deal.followUp?.tracking;
  const stage = tracking?.stage ? STAGE_LABEL[tracking.stage] : "to confirm";
  return template
    .replaceAll("[RFQ]", displayRfqCode(deal.requestId))
    .replaceAll("[PRODUCT]", deal.product || "the product")
    .replaceAll("[QTY]", deal.quantityMt ? `${deal.quantityMt} MT` : "the quantity")
    .replaceAll("[STAGE]", stage)
    .replaceAll("[VESSEL NAME]", tracking?.vessel.trim() || "to confirm")
    .replaceAll("[LOAD PORT]", tracking?.loadPort.trim() || "to confirm")
    .replaceAll("[ETA]", tracking?.eta.trim() || "to confirm")
    .replaceAll("[SUPPLIER EMAIL]", offer?.supplierEmail?.trim() || "the supplier");
}
