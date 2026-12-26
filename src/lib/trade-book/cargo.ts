import { buyerSafeText, supplierSafeText } from "@/lib/trade-book/rules";
import type { BookCargoMessage, BookMilestone, BookTrade, BookVesselTrack, CargoTrigger, MilestoneGroup } from "@/lib/trade-book/types";

export const TRIGGER_LABEL: Record<CargoTrigger, string> = {
  now: "Now",
  at_datetime: "At a date and time",
  after_supplier_reply: "After the supplier replies",
  vessel_reaches: "When the vessel reaches it",
  eta_moves_24h: "When the ETA moves by 24 hours",
  every_3_days: "Every 3 days until done",
};

export const GROUP_LABEL: Record<MilestoneGroup, string> = {
  pre_shipment: "Pre-shipment checks",
  loading_bl: "Loading and bill of lading",
  voyage: "Voyage checkpoints",
  arrival_discharge: "Arrival and discharge",
};

export type MilestonePlan = {
  key: string;
  group: MilestoneGroup;
  name: string;
  hint: string;
  supplierEnabled: boolean;
  supplierTrigger: CargoTrigger;
  supplierSendAt: string;
  buyerEnabled: boolean;
  buyerTrigger: CargoTrigger;
};

export function defaultMilestones(): MilestonePlan[] {
  return [
    { key: "bagging", group: "pre_shipment", name: "Bagging and labelling", hint: "Bags filled, markings match the approved design, photos", supplierEnabled: true, supplierTrigger: "now", supplierSendAt: "", buyerEnabled: true, buyerTrigger: "after_supplier_reply" },
    { key: "readiness", group: "pre_shipment", name: "Cargo readiness and SGS inspection", hint: "Production complete, quantity ready, inspection booked", supplierEnabled: true, supplierTrigger: "at_datetime", supplierSendAt: "2027-01-03T09:00:00.000Z", buyerEnabled: true, buyerTrigger: "after_supplier_reply" },
    { key: "vessel", group: "pre_shipment", name: "Vessel nominated, loading date", hint: "Vessel name, laycan, berth", supplierEnabled: true, supplierTrigger: "at_datetime", supplierSendAt: "2027-01-05T09:00:00.000Z", buyerEnabled: true, buyerTrigger: "after_supplier_reply" },
    { key: "loading_bl", group: "loading_bl", name: "Loading complete, B/L issued", hint: "Quantity loaded, draft survey, copy of the B/L", supplierEnabled: true, supplierTrigger: "vessel_reaches", supplierSendAt: "", buyerEnabled: true, buyerTrigger: "after_supplier_reply" },
    { key: "departed", group: "voyage", name: "Departed load port", hint: "Departure time and ETA at discharge", supplierEnabled: false, supplierTrigger: "vessel_reaches", supplierSendAt: "", buyerEnabled: true, buyerTrigger: "vessel_reaches" },
    { key: "singapore", group: "voyage", name: "Passed Singapore", hint: "Position and ETA confirmed", supplierEnabled: false, supplierTrigger: "vessel_reaches", supplierSendAt: "", buyerEnabled: true, buyerTrigger: "vessel_reaches" },
    { key: "cape", group: "voyage", name: "Rounded the Cape of Good Hope", hint: "Position and ETA confirmed", supplierEnabled: false, supplierTrigger: "vessel_reaches", supplierSendAt: "", buyerEnabled: true, buyerTrigger: "vessel_reaches" },
    { key: "eta", group: "voyage", name: "ETA change", hint: "The ETA moves by more than 24 hours", supplierEnabled: true, supplierTrigger: "eta_moves_24h", supplierSendAt: "", buyerEnabled: true, buyerTrigger: "eta_moves_24h" },
    { key: "arrived", group: "arrival_discharge", name: "Arrived at discharge anchorage", hint: "Notice of readiness tendered", supplierEnabled: false, supplierTrigger: "vessel_reaches", supplierSendAt: "", buyerEnabled: true, buyerTrigger: "vessel_reaches" },
    { key: "berthed", group: "arrival_discharge", name: "Berthed and discharging", hint: "Berth and discharge start", supplierEnabled: false, supplierTrigger: "vessel_reaches", supplierSendAt: "", buyerEnabled: true, buyerTrigger: "vessel_reaches" },
    { key: "discharge", group: "arrival_discharge", name: "Discharge complete", hint: "Quantity discharged, outturn", supplierEnabled: false, supplierTrigger: "vessel_reaches", supplierSendAt: "", buyerEnabled: true, buyerTrigger: "vessel_reaches" },
  ];
}

export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || "";
}

export function supplierRequestCopy(trade: BookTrade, milestone: Pick<BookMilestone, "key" | "name">) {
  const bags = Math.round((trade.quantityMt * 1000) / 50);
  const questions: Record<string, string[]> = {
    bagging: [
      `How many of the ${bags.toLocaleString("en-GB")} × 50 kg bags are filled and stitched so far?`,
      "Do the bag markings match the approved Bag / Label Design? Please attach photos.",
      "When will production and bagging be complete?",
      "Is the SGS inspection at the load port booked, and for which date?",
      `Is the cargo on track for loading ${trade.loadingWindowStart && trade.loadingWindowEnd ? `between ${trade.loadingWindowStart} and ${trade.loadingWindowEnd}` : trade.shipmentWindow}?`,
    ],
    readiness: [
      "Is production complete, and is the full quantity ready?",
      "Which date is the SGS inspection booked for?",
      "Please attach the latest packing photos.",
    ],
    vessel: [
      "Which vessel has been nominated, and what is the laycan?",
      "What is the planned berth and loading date?",
    ],
    loading_bl: [
      "Has loading finished, and what quantity was loaded?",
      "Please attach a copy of the bill of lading.",
    ],
    eta: [
      "The discharge ETA has moved by more than 24 hours. Please confirm the new ETA and the reason.",
    ],
  };
  const lines = [
    `Dear ${firstName(trade.supplier.contact) || trade.supplier.company},`,
    "",
    `For trade ${trade.ref} (${trade.product}, ${trade.quantityMt.toLocaleString("en-GB")} MT), please send an update on ${milestone.name.toLowerCase()}:`,
    "",
    ...(questions[milestone.key] ?? ["Please confirm the current position and attach any supporting files."]).map((line, index) => `${index + 1}. ${line}`),
    "",
    "You can reply to this email with your answers and any files.",
    "",
    "Kind regards,",
    "Aquifert Trade Operations",
  ];
  return {
    to: trade.supplier.email,
    cc: "trade-ops@aquifert.example.com",
    subject: `[${trade.ref}] Cargo update request: ${milestone.name}`,
    body: lines.join("\n"),
  };
}

export function buyerUpdateCopy(trade: BookTrade, milestone: Pick<BookMilestone, "name">, facts: string) {
  const lines = [
    `Dear ${firstName(trade.buyer.contact) || trade.buyer.company},`,
    "",
    `Here is the latest on your ${trade.quantityMt.toLocaleString("en-GB")} MT of ${trade.product} (trade ${trade.ref}):`,
    "",
    facts.trim() || `${milestone.name} is now recorded on the shipment.`,
    "",
    "We will update you again at the next milestone.",
    "",
    "Kind regards,",
    "Aquifert Trade Operations",
  ];
  return {
    to: trade.buyer.email,
    subject: `[${trade.ref}] Cargo update: ${milestone.name}`,
    body: lines.join("\n"),
  };
}

export function clock(value: string) {
  const at = Date.parse(value);
  if (!Number.isFinite(at)) return value;
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date(at));
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value || "";
  return `${get("day")}/${get("month")}/${get("year")}, ${get("hour")}:${get("minute")}:${get("second")}`;
}

export function isoToLondonLocal(value: string) {
  const at = Date.parse(value);
  if (!Number.isFinite(at)) return "";
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(at));
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value || "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

export function londonLocalToIso(value: string) {
  const local = value.trim();
  if (!local) return "";
  if (/Z$|[+-]\d\d:\d\d$/.test(local)) return new Date(local).toISOString();
  const stamp = local.length === 16 ? `${local}:00` : local;
  const utcGuess = Date.parse(`${stamp}Z`);
  if (!Number.isFinite(utcGuess)) return "";
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date(utcGuess));
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value || "00";
  const shown = Date.parse(`${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}:${get("second")}Z`);
  return new Date(utcGuess - (shown - utcGuess)).toISOString();
}

export function buyerFactsFromReply(trade: BookTrade, reply: string) {
  const banned = [trade.supplier.company, trade.supplier.contact, trade.supplier.email, String(trade.offer.buyPrice)].filter(Boolean);
  return reply
    .split(/\n/)
    .map((line) => line.trim())
    .filter((line) => line && !/^dear\b/i.test(line) && !/^kind regards/i.test(line) && !/^best,/i.test(line) && !/^aquifert trade operations$/i.test(line))
    .map((line) => banned.reduce((text, item) => text.replaceAll(item, "").replace(new RegExp(item.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig"), ""), line).replace(/[ \t]{2,}/g, " ").trim())
    .filter((line) => line && !/\b(price|margin)\b/i.test(line) && !/\bUSD\s*\/?\s*MT\b/i.test(line) && !/\bUSD\s*\d/i.test(line))
    .join("\n");
}

export function buyerDraftBlocked(trade: BookTrade, body: string, attachments: { kind: string }[]) {
  if (buyerSafeText(trade, body)) return "The buyer update cannot include the supplier’s name, contact or price.";
  if (attachments.some((item) => item.kind === "supplier_raw")) return "A raw supplier file cannot go to the buyer. Convert it in Document Studio or remove it.";
  return "";
}

export function supplierDraftBlocked(trade: BookTrade, body: string) {
  return supplierSafeText(trade, body) ? "The supplier request cannot include the buyer’s name, contact or price." : "";
}

export function inSendWindow(at: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "short", hour: "2-digit", hourCycle: "h23" }).formatToParts(at);
  const weekday = parts.find((part) => part.type === "weekday")?.value || "";
  const hour = Number(parts.find((part) => part.type === "hour")?.value || "0");
  return !["Sat", "Sun"].includes(weekday) && hour >= 8 && hour < 18;
}

export function dueToSend(message: BookCargoMessage, now: Date, timeZone: string) {
  if (message.status !== "scheduled" || !message.scheduledFor) return false;
  if (Date.parse(message.scheduledFor) > now.getTime()) return false;
  return inSendWindow(now, timeZone);
}

const TRACK: { waypoint: string; lat: number; lon: number; statusText: string; speedKn: number; courseDeg: number; distanceToGoNm: number; etaDestination: string; key: string }[] = [
  { waypoint: "Qingdao", lat: 36.07, lon: 120.38, statusText: "Sailing to Qingdao to load", speedKn: 11.8, courseDeg: 352, distanceToGoNm: 9800, etaDestination: "2027-02-14", key: "" },
  { waypoint: "Loading", lat: 36.05, lon: 120.32, statusText: "Alongside at the load port", speedKn: 0, courseDeg: 0, distanceToGoNm: 9600, etaDestination: "2027-02-14", key: "loading_bl" },
  { waypoint: "Departed", lat: 35.4, lon: 122.1, statusText: "Departed the load port", speedKn: 12.4, courseDeg: 188, distanceToGoNm: 9400, etaDestination: "2027-02-14", key: "departed" },
  { waypoint: "Singapore", lat: 1.26, lon: 103.82, statusText: "Passed Singapore", speedKn: 12.8, courseDeg: 240, distanceToGoNm: 7800, etaDestination: "2027-02-14", key: "singapore" },
  { waypoint: "Indian Ocean", lat: -18.4, lon: 62.1, statusText: "Under way, Indian Ocean", speedKn: 12.6, courseDeg: 235, distanceToGoNm: 6650, etaDestination: "2027-02-15", key: "eta" },
  { waypoint: "Cape of Good Hope", lat: -34.36, lon: 18.47, statusText: "Rounded the Cape of Good Hope", speedKn: 12.2, courseDeg: 310, distanceToGoNm: 4200, etaDestination: "2027-02-15", key: "cape" },
  { waypoint: "Apapa anchorage", lat: 6.4, lon: 3.35, statusText: "Arrived at the discharge anchorage", speedKn: 0.4, courseDeg: 20, distanceToGoNm: 12, etaDestination: "2027-02-15", key: "arrived" },
  { waypoint: "Apapa", lat: 6.44, lon: 3.37, statusText: "Berthed and discharging", speedKn: 0, courseDeg: 0, distanceToGoNm: 0, etaDestination: "2027-02-15", key: "berthed" },
  { waypoint: "Discharged", lat: 6.44, lon: 3.37, statusText: "Discharge complete", speedKn: 0, courseDeg: 0, distanceToGoNm: 0, etaDestination: "2027-02-20", key: "discharge" },
];

export function mockTrackAt(step: number, previousEta = "") {
  const row = TRACK[Math.max(0, Math.min(TRACK.length - 1, step))];
  return { ...row, etaPrevious: previousEta || row.etaDestination, step: Math.max(0, Math.min(TRACK.length - 1, step)), last: TRACK.length - 1 };
}

export function trackStep(track: BookVesselTrack | null) {
  if (!track) return 0;
  const index = TRACK.findIndex((row) => row.waypoint === track.waypoint);
  return index < 0 ? 0 : index;
}

export function cadenceCounts(milestones: BookMilestone[]) {
  return {
    supplier: milestones.filter((row) => row.supplierEnabled).length,
    buyer: milestones.filter((row) => row.buyerEnabled).length,
    milestones: milestones.length,
  };
}
