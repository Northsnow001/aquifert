/** Welcome choices and the checks the subscriber screens share. Sample selections are not defaults. */

import { notePick, productOf, productThumb } from "@/lib/aq-modules/types";

export const WELCOME_RAIL = [
  ["Welcome", "What AQ Zero gives you"],
  ["Your business", "Type and countries"],
  ["Products", "What you buy"],
  ["Markets and regions", "Origins and ports"],
  ["Dashboard", "What you see"],
  ["Weekly updates", "Alerts and digest"],
  ["All set", "Your summary"],
] as const;

export const BUSINESS_TYPES = ["Importer", "Distributor", "Blender", "Retailer", "Cooperative", "Trader", "Grower or farm", "Other"] as const;
export const COUNTRIES = ["Nigeria", "South Africa", "Kenya", "Ghana", "Brazil", "India", "United Kingdom", "United States", "Other"] as const;
export const ORIGINS = ["Middle East", "Egypt", "Algeria", "Nigeria", "China", "Baltic", "Morocco", "Canada"] as const;
export const REGIONS = ["West Africa", "East Africa", "Southern Africa", "Latin America", "South Asia", "Europe", "North America"] as const;
export const PORTS = ["Lagos (Apapa)", "Onne", "Tema", "Abidjan", "Mombasa", "Durban", "Paranaguá", "Kandla"] as const;
export const TOPICS = ["New weekly prices", "Firm offer updates", "Shipment milestones", "Documents ready", "Market flashes", "Price moves over 3%"] as const;
export const FREQUENCIES = ["Thursday, when prices publish", "Monday summary", "Daily digest"] as const;

export const DASHBOARD_SECTIONS = [
  { id: "prices", label: "Weekly price board", desc: "This week’s at-cost prices for your products, with the change on last week." },
  { id: "tracker", label: "Trade tracker", desc: "Every trade from firm offer to delivery, stage by stage." },
  { id: "docs", label: "Shipment and documents", desc: "Vessel, ETA and which documents are in or still due." },
  { id: "offers", label: "Firm offer status", desc: "Open requests, offers issued and how long they stay valid." },
  { id: "news", label: "Market updates", desc: "Telex flashes and AQ View notes on your products and regions." },
  { id: "freight", label: "Freight indicators", desc: "Freight on your routes, to see delivered cost." },
] as const;

export const CHANNELS = [
  { id: "Email", label: "Email", desc: "Full weekly digest" },
  { id: "WhatsApp", label: "WhatsApp", desc: "Short alerts" },
  { id: "WeChat", label: "WeChat", desc: "Short alerts" },
  { id: "In-app", label: "In-app only", desc: "Bell in the header" },
] as const;

export type WelcomeLists = {
  biz: readonly string[];
  ctry: readonly string[];
  orig: readonly string[];
  reg: readonly string[];
  port: readonly string[];
  top: readonly string[];
  freq: readonly string[];
  chan: readonly { id: string; label: string; desc: string }[];
};

/** Saved welcome options replace a group. A blank group keeps the built-in choices. */
export function welcomeLists(saved?: Record<string, string[]> | null): WelcomeLists {
  const pick = (key: string, fallback: readonly string[]) => {
    const value = saved?.[key];
    return value && value.length ? value : [...fallback];
  };
  const channels = pick("chan", CHANNELS.map((channel) => channel.id));
  return {
    biz: pick("biz", BUSINESS_TYPES),
    ctry: pick("ctry", COUNTRIES),
    orig: pick("orig", ORIGINS),
    reg: pick("reg", REGIONS),
    port: pick("port", PORTS),
    top: pick("top", TOPICS),
    freq: pick("freq", FREQUENCIES),
    chan: channels.map((id) => CHANNELS.find((channel) => channel.id === id) ?? { id, label: id, desc: "" }),
  };
}

export type WelcomeAnswers = {
  biz: string[];
  ctry: string[];
  prod: string[];
  orig: string[];
  reg: string[];
  port: string[];
  mod: string[];
  top: string[];
  chan: string[];
  freq: string[];
};

export const EMPTY_WELCOME: WelcomeAnswers = {
  biz: [], ctry: [], prod: [], orig: [], reg: [], port: [], mod: [], top: [], chan: [], freq: [],
};

const GROUPS = Object.keys(EMPTY_WELCOME) as (keyof WelcomeAnswers)[];

function list(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value === "string" && value.trim()) return value.split(",").map((item) => item.trim()).filter(Boolean);
  return [];
}

export function welcomeFromAnswers(raw: unknown): WelcomeAnswers {
  const row = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const next = { ...EMPTY_WELCOME };
  for (const key of GROUPS) next[key] = list(row[key]);
  if (!next.biz.length) next.biz = list(row.company_type);
  if (!next.ctry.length) next.ctry = list(row.country);
  if (!next.prod.length) next.prod = list(row.followed_product_names);
  if (!next.port.length) next.port = list(row.destinations);
  if (!next.top.length) next.top = list(row.interests);
  if (!next.chan.length) next.chan = list(row.alert_channels);
  if (!next.freq.length && typeof row.buying_frequency === "string" && row.buying_frequency.trim()) next.freq = [row.buying_frequency.trim()];
  return next;
}

export function showWelcome(completedAt: string | null | undefined, replay: boolean) {
  return replay || !completedAt;
}

export function sectionOn(answers: WelcomeAnswers, id: string) {
  return answers.mod.includes(id);
}

export function profileComplete(answers: WelcomeAnswers) {
  const filled = GROUPS.filter((key) => answers[key].length > 0).length;
  return Math.round((filled / GROUPS.length) * 100);
}

export type CatalogueProduct = { id: string; name: string; grade: string; category: string; origin: string };

export function visibleCatalogue<T extends CatalogueProduct>(
  products: T[],
  filter: { query: string; category: string; mineOnly: boolean; mine: string[] },
) {
  const query = filter.query.trim().toLowerCase();
  const mine = new Set(filter.mine.map((name) => name.toLowerCase()));
  return products.filter((product) => {
    if (filter.category && filter.category !== "All" && product.category !== filter.category) return false;
    if (filter.mineOnly && !mine.has(product.name.toLowerCase())) return false;
    if (!query) return true;
    return [product.name, product.grade, product.origin, product.category].join(" ").toLowerCase().includes(query);
  });
}

export function offerValidity(validUntil: string | null, issuedAt: string | null, now = Date.now()) {
  const end = validUntil ? Date.parse(validUntil) : NaN;
  if (!Number.isFinite(end)) return { known: false, expired: false, left: "", pct: 0 };
  const start = issuedAt ? Date.parse(issuedAt) : end - 48 * 60 * 60 * 1000;
  const span = Math.max(end - (Number.isFinite(start) ? start : end), 1);
  const remaining = end - now;
  const expired = remaining <= 0;
  const pct = expired ? 0 : Math.max(0, Math.min(100, Math.round((remaining / span) * 100)));
  const hours = Math.max(0, Math.ceil(remaining / (60 * 60 * 1000)));
  return { known: true, expired, left: expired ? "This offer has expired" : `${hours} h left`, pct };
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function nextReleaseLabel(days: string[], timeZone = "Europe/London", now = new Date()) {
  const wanted = new Set(days.map((day) => day.toLowerCase()));
  if (!wanted.size) return "";
  for (let add = 0; add < 8; add += 1) {
    const date = new Date(now.getTime() + add * 24 * 60 * 60 * 1000);
    const name = new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone }).format(date).toLowerCase();
    if (!wanted.has(name)) continue;
    if (add === 0) {
      const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone }).format(date));
      if (hour >= 17) continue;
    }
    return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone }).format(date);
  }
  return "";
}

/** A product photograph when we have one. Otherwise a picture for that product family, so the tile is never blank. */
export function productImage(name: string, category = "") {
  const value = `${name} ${category}`.toLowerCase();
  if (value.includes("prill")) return "/assets/images/product-urea-prilled.jpg";
  if (value.includes("urea")) return "/assets/images/product-urea-granular.jpg";
  if (value.includes("dap")) return "/assets/images/product-dap.jpg";
  if (/\bmap\b/.test(value)) return "/assets/images/product-map.jpg";
  if (value.includes("mop") || value.includes("potash")) return "/assets/images/product-mop.jpg";
  if (value.includes("amsul") || value.includes("sulphate") || value.includes("sulfate")) return "/assets/images/product-ammonium-sulphate.jpg";
  if (value.includes("npk") || value.includes("compound")) return "/assets/images/product-npk.jpg";
  if (value.includes("uan")) return "/assets/images/product-uan.jpg";
  if (/\bcan\b/.test(value) || value.includes("calcium ammonium")) return "/assets/images/product-can.jpg";
  return productThumb(productOf(`${name} ${category}`), notePick(name.toLowerCase()));
}

export { WEEKDAYS };
