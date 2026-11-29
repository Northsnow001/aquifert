export type AqzQuestionType = "single" | "multiple" | "number" | "text" | "products" | "locations" | "months" | "phone";

export type AqzQuestion = {
  id: string;
  step: number;
  order: number;
  prompt: string;
  type: AqzQuestionType;
  required: boolean;
  active: boolean;
  audience: string[];
  mapsTo: string;
  options: string[];
};

export const AQZ_QUESTIONS: AqzQuestion[] = [
  { id: "company_type", step: 1, order: 1, prompt: "Company type", type: "single", required: true, active: true, audience: ["AQ_ZERO"], mapsTo: "company_type", options: ["Importer", "Distributor", "Blender", "Retailer", "Cooperative", "Trader", "Grower or farm", "Other"] },
  { id: "country", step: 2, order: 2, prompt: "Country you operate in", type: "single", required: true, active: true, audience: ["AQ_ZERO"], mapsTo: "country", options: ["Nigeria", "South Africa", "Kenya", "Ghana", "Brazil", "India", "United Kingdom", "United States", "Other"] },
  { id: "destinations", step: 3, order: 3, prompt: "Destination ports or delivery towns", type: "locations", required: true, active: true, audience: ["AQ_ZERO"], mapsTo: "destinations", options: [] },
  { id: "followed_products", step: 4, order: 4, prompt: "Products you buy", type: "products", required: true, active: true, audience: ["AQ_ZERO"], mapsTo: "followed_products", options: [] },
  { id: "default_quantity", step: 5, order: 5, prompt: "Typical order size per product, in tonnes", type: "number", required: true, active: true, audience: ["AQ_ZERO"], mapsTo: "default_quantity", options: [] },
  { id: "buying_frequency", step: 6, order: 6, prompt: "How often you buy", type: "single", required: false, active: true, audience: ["AQ_ZERO"], mapsTo: "buying_frequency", options: ["Weekly", "Monthly", "Quarterly", "Seasonal"] },
  { id: "buying_months", step: 7, order: 7, prompt: "Months you usually buy", type: "months", required: false, active: true, audience: ["AQ_ZERO"], mapsTo: "buying_months", options: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] },
  { id: "preferred_bases", step: 8, order: 8, prompt: "Preferred price basis or Incoterm", type: "multiple", required: false, active: true, audience: ["AQ_ZERO"], mapsTo: "preferred_bases", options: ["FOB", "CFR", "CIF", "FCA", "DAP"] },
  { id: "packing", step: 9, order: 9, prompt: "Packing", type: "multiple", required: false, active: true, audience: ["AQ_ZERO"], mapsTo: "packing", options: ["Bulk", "50 kg bags", "1 t big bags"] },
  { id: "currency", step: 10, order: 10, prompt: "Currency", type: "single", required: false, active: true, audience: ["AQ_ZERO"], mapsTo: "currency", options: ["USD", "EUR", "GBP"] },
  { id: "alert_channels", step: 11, order: 11, prompt: "How should we send weekly prices?", type: "multiple", required: false, active: true, audience: ["AQ_ZERO"], mapsTo: "alert_channels", options: ["Email", "WhatsApp"] },
  { id: "whatsapp_number", step: 12, order: 12, prompt: "WhatsApp number", type: "phone", required: false, active: true, audience: ["AQ_ZERO"], mapsTo: "whatsapp_number", options: [] },
  { id: "interests", step: 13, order: 13, prompt: "Market topics you follow", type: "multiple", required: false, active: true, audience: ["AQ_ZERO"], mapsTo: "interests", options: ["Freight", "Supply and demand", "Policy and tariffs", "Crop calendars"] },
];

const STEPS = [
  { step: 1, title: "About your business", ids: ["company_type", "country", "destinations"] },
  { step: 2, title: "What you buy", ids: ["followed_products", "default_quantity", "buying_frequency", "buying_months"] },
  { step: 3, title: "How you buy", ids: ["preferred_bases", "packing", "currency"] },
  { step: 4, title: "Alerts and interests", ids: ["alert_channels", "whatsapp_number", "interests"] },
];

export function aqzQuestions(saved: unknown): AqzQuestion[] {
  if (!Array.isArray(saved) || saved.length === 0) return AQZ_QUESTIONS;
  const parsed = saved.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const item = row as Partial<AqzQuestion>;
    if (!item.id || !item.prompt || !item.mapsTo) return [];
    return [{
      id: String(item.id),
      step: Number(item.step) || 1,
      order: Number(item.order) || 1,
      prompt: String(item.prompt),
      type: (item.type ?? "text") as AqzQuestionType,
      required: Boolean(item.required),
      active: item.active !== false,
      audience: Array.isArray(item.audience) && item.audience.length ? item.audience.map(String) : ["AQ_ZERO"],
      mapsTo: String(item.mapsTo),
      options: Array.isArray(item.options) ? item.options.map(String) : [],
    }];
  });
  return parsed.length ? parsed.sort((a, b) => a.order - b.order) : AQZ_QUESTIONS;
}

export function questionsForStep(questions: AqzQuestion[], step: number) {
  const group = STEPS.find((item) => item.step === step);
  const live = questions.filter((question) => question.active && question.audience.includes("AQ_ZERO"));
  if (!group) return [];
  return group.ids.map((id) => live.find((question) => question.id === id)).filter((question): question is AqzQuestion => Boolean(question));
}

export const ONBOARDING_STEPS = STEPS;
