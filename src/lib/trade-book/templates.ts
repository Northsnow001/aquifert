import { contractValue, money, priceLine } from "@/lib/trade-book/rules";
import type { BookDocument, BookTrade, Party } from "@/lib/trade-book/types";

export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || "";
}

export function partyOf(trade: BookTrade, party: Party) {
  return party === "buyer" ? trade.buyer : trade.supplier;
}

export function requestTemplate(trade: BookTrade, party: Party, docs: BookDocument[], upload: boolean) {
  const who = partyOf(trade, party);
  const terms = party === "buyer"
    ? `${trade.product}, ${trade.quantityMt.toLocaleString("en-GB")} MT, shipment ${trade.shipmentWindow}, ${priceLine(trade.offer.sellPrice, trade.offer.currency, trade.offer.sellIncoterm)}`
    : `${trade.product}, ${trade.quantityMt.toLocaleString("en-GB")} MT, shipment ${trade.shipmentWindow}, ${priceLine(trade.offer.buyPrice, trade.offer.currency, trade.offer.buyIncoterm)}`;
  const lines = [
    `Dear ${firstName(who.contact) || who.company},`,
    "",
    `For trade ${trade.ref} (${terms}), please send us:`,
    "",
    ...docs.map((doc) => `- ${doc.name}`),
    "",
    upload ? "You can upload them with the secure button below, or simply reply to this email with the files attached." : "Please reply to this email with the files attached.",
    "",
    "Kind regards,",
    "Aquifert Trade Operations",
  ];
  return {
    to: who.email,
    cc: "trade-ops@aquifert.example.com",
    subject: `[${trade.ref}] Documents requested: ${docs.map((doc) => doc.name).join(", ")}`,
    body: lines.join("\n"),
  };
}

export function sendTemplate(trade: BookTrade, party: Party, signed: boolean, buttonText: string) {
  const who = partyOf(trade, party);
  const lines = [
    `Dear ${firstName(who.contact) || who.company},`,
    "",
    `Please find attached the documents for trade ${trade.ref} (${trade.product}, ${trade.quantityMt.toLocaleString("en-GB")} MT).`,
    "",
    signed ? `Once signed, you can send it back with the "${buttonText}" button below, or simply reply to this email with the signed copy attached.` : "Please review the attached documents.",
    "",
    "Kind regards,",
    "Aquifert Trade Operations",
  ];
  return {
    to: who.email,
    cc: "trade-ops@aquifert.example.com",
    subject: `[${trade.ref}] Documents for your review`,
    body: lines.join("\n"),
  };
}

export function summaryTemplate(trade: BookTrade) {
  return {
    to: trade.buyer.email,
    subject: `[${trade.ref}] Trade summary: ${trade.product}`,
    body: [
      `Dear ${firstName(trade.buyer.contact) || trade.buyer.company},`,
      "",
      `Your cargo for trade ${trade.ref} has been discharged at ${trade.dischargePort}.`,
      "Please find attached the trade summary with the agreed terms, documents, shipment and key dates.",
      "",
      "You can also see it, with your documents, on your trades page.",
      "",
      "Kind regards,",
      "Aquifert Trade Operations",
    ].join("\n"),
  };
}

export function buyerSummaryFacts(trade: BookTrade, prepayment: string) {
  return {
    seller: "Aquifert Ltd, London",
    buyer: `${trade.buyer.company}, ${trade.buyer.place}`,
    product: `${trade.product}${trade.offer.packing ? `, ${trade.offer.packing}` : ""}`,
    quantity: `${trade.quantityMt.toLocaleString("en-GB")} MT${trade.tolerance ? ` ${trade.tolerance}` : ""}`,
    price: priceLine(trade.offer.sellPrice, trade.offer.currency, trade.offer.sellIncoterm),
    value: money(contractValue(trade, "buyer"), trade.offer.currency),
    payment: prepayment ? `${trade.offer.paymentSell}. Prepayment ${prepayment}` : trade.offer.paymentSell,
    shipment: `${trade.loadPort} to ${trade.dischargePort}; ${trade.shipmentWindow}`,
    inspection: trade.offer.inspection,
  };
}

export function letterHtml(text: string, button?: { label: string; href: string; expires: string }) {
  const body = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>");
  const action = button
    ? `<p style="margin:20px 0 8px"><a href="${button.href}" style="display:inline-block;background:#13263A;color:#fff;text-decoration:none;padding:12px 16px;border-radius:10px">${button.label}</a></p><p style="color:#5B6670;font-size:13px">This link expires ${button.expires}.</p>`
    : "";
  return `<div style="font-family:Inter,Arial,sans-serif;color:#13263A;line-height:1.5">${body}${action}</div>`;
}
