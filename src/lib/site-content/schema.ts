/**
 * The editable public website and the signed-in app. One definition drives the admin editor, saving and validation,
 * and the shape the pages read. Every value is a string; lists hold rows of strings.
 */

import { EXTRA_SCHEMAS } from "@/lib/site-content/app-sections";
import { APP_PAGES, type AppPageKey } from "@/lib/site-content/app-pages";

type Base = { label: string; hint?: string; required?: boolean };

export type TextField = Base & { kind: "text"; max: number };
export type LongTextField = Base & { kind: "textarea"; max: number; rows?: number };
/** One entry per line, e.g. bullet points. */
export type LinesField = Base & { kind: "lines"; max: number };
export type LinkField = Base & { kind: "link" };
export type ImageField = Base & { kind: "image" };
export type VideoField = Base & { kind: "video" };
export type IconField = Base & { kind: "icon" };
export type LeafField = TextField | LongTextField | LinesField | LinkField | ImageField | VideoField | IconField;
export type ListField = Base & { kind: "list"; item: Record<string, LeafField>; itemTitle: string; min: number; max: number };
export type Field = LeafField | ListField;

/** `hideable` sections can be switched off on the page without losing their content; `pinned` ones stay put when the rest are reordered. */
export type SectionSchema = { label: string; description?: string; hideable: boolean; pinned?: boolean; fields: Record<string, Field> };
/** `reorderable` pages store their section order in `_order`. */
export type PageSchema = { label: string; path: string | null; description: string; area?: "site" | "hub" | "app"; reorderable?: boolean; sections: Record<string, SectionSchema> };

type Opts = { hint?: string; required?: boolean };

const text = (label: string, opts: Opts & { max?: number } = {}): TextField => ({ kind: "text", label, max: opts.max ?? 160, hint: opts.hint, required: opts.required });
const long = (label: string, opts: Opts & { max?: number; rows?: number } = {}): LongTextField => ({ kind: "textarea", label, max: opts.max ?? 1200, rows: opts.rows, hint: opts.hint, required: opts.required });
const lines = (label: string, opts: Opts & { max?: number } = {}): LinesField => ({ kind: "lines", label, max: opts.max ?? 1500, hint: opts.hint ?? "One per line.", required: opts.required });
const link = (label: string, opts: Opts = {}): LinkField => ({ kind: "link", label, ...opts });
const image = (label: string, opts: Opts = {}): ImageField => ({ kind: "image", label, ...opts });
const video = (label: string, opts: Opts = {}): VideoField => ({ kind: "video", label, hint: "A direct link to an MP4 file.", ...opts });
const icon = (label = "Icon"): IconField => ({ kind: "icon", label });
function list<I extends Record<string, LeafField>>(label: string, itemTitle: keyof I & string, item: I, opts: Opts & { min?: number; max?: number } = {}) {
  return { kind: "list" as const, label, item, itemTitle, min: opts.min ?? 1, max: opts.max ?? 12, hint: opts.hint };
}
const section = <F extends Record<string, Field>>(label: string, description: string, fields: F, opts: { hideable?: boolean; pinned?: boolean } = {}) => ({
  label,
  description,
  hideable: opts.hideable ?? true,
  ...(opts.pinned ? { pinned: true } : {}),
  fields,
});

const seo = () =>
  section(
    "Search & sharing",
    "What Google, LinkedIn and WhatsApp show for this page.",
    {
      title: text("Page title", { max: 160, required: true, hint: "Shown in the browser tab and as the Google headline. Aim for under 65 characters." }),
      description: long("Description", { max: 600, rows: 5, required: true, hint: "Shown under the Google headline. Aim for under 160 characters." }),
    },
    { hideable: false },
  );

/** Menu and footer links: a name and where it goes. */
const navLinks = (label: string, opts: { min: number; max: number; hint?: string }) =>
  list(label, "label", { label: text("Name", { max: 40, required: true }), link: link("Goes to", { required: true, hint: "A page such as /platform, or a full web address." }) }, opts);

const ORDINAL = { primary: "Main", secondary: "Second", tertiary: "Third" } as const;

function button<N extends keyof typeof ORDINAL>(name: N) {
  const word = ORDINAL[name];
  return {
    [`${name}Label`]: text(`${word} button text`, { max: 80, hint: "Leave empty to hide the button." }),
    [`${name}Link`]: link(`${word} button link`),
  } as Record<`${N}Label`, TextField> & Record<`${N}Link`, LinkField>;
}

const backdrop = () => ({
  video: video("Background video", { hint: "Plays muted on a loop behind the text. Leave empty to show the still image only." }),
  image: image("Still image", { hint: "Shown while the video loads, and instead of it when there is no video." }),
  label: text("Video description", { max: 200, hint: "Read out by screen readers." }),
});

const planCard = () => ({
  name: text("Name", { max: 60, required: true }),
  tagline: text("Tagline", { max: 160 }),
  features: lines("Included", { max: 1500, hint: "One per line, shown with a tick." }),
  missing: lines("Not included", { max: 800, hint: "One per line, shown greyed out. Leave empty for none." }),
});

const compareRows = {
  feature: text("First column heading", { max: 40, required: true }),
  yourPlan: text("Label under the member's plan", { max: 40, required: true }),
  hubRow: text("Hub, Telex, analysis and library row", { max: 120, required: true }),
  costRow: text("Cost-to-cost quotes row", { max: 120, required: true }),
  modules: text("Modules heading", { max: 80, required: true }),
  nitrogen: text("Nitrogen reports row", { max: 80, required: true }),
  saved: text("Saved reports row", { max: 80, required: true }),
  freight: text("Freight calculator row", { max: 80, required: true }),
  netback: text("Netback row", { max: 80, required: true }),
  aquibot: text("Aquibot row", { max: 80, required: true }),
  unlimited: text("Word for an unlimited allowance", { max: 30, required: true }),
};

const faq = (description = "Questions and answers. Search engines read these too.") =>
  section("Questions (FAQ)", description, {
    kicker: text("Small heading", { max: 80 }),
    title: text("Heading", { max: 160, required: true }),
    sub: long("Intro", { max: 400, rows: 2 }),
    items: list("Questions", "q", { q: text("Question", { max: 200, required: true }), a: long("Answer", { max: 1200, rows: 4, required: true }) }, { min: 1, max: 12 }),
  });

const ctaBand = () =>
  section("Closing banner", "The navy banner at the bottom of the page.", {
    title: text("Heading", { max: 160, required: true }),
    subtitle: long("Text", { max: 400, rows: 2 }),
    buttonLabel: text("Button text", { max: 80, required: true, hint: "Sends visitors to sign in, or to the hub when signed in." }),
  });

const videoCard = () => ({
  tagline: text("Card statement", { max: 120, required: true }),
  cta: text("Card button text", { max: 60, required: true }),
  link: link("Card link", { required: true }),
  video: video("Video"),
  image: image("Still image"),
  label: text("Video description", { max: 200, hint: "Read out by screen readers." }),
});

const headline = () => ({
  title: text("Headline", { max: 120, required: true }),
  highlight: text("Highlighted ending", { max: 80, hint: "Shown in teal straight after the headline." }),
});

function tierCard<T extends string>(tier: T, word: string) {
  return {
    [`${tier}Name`]: text(`${word} name`, { max: 60, required: true }),
    [`${tier}Tagline`]: text(`${word} tagline`, { max: 120 }),
    [`${tier}Blurb`]: long(`${word} description`, { max: 300, rows: 2 }),
    [`${tier}Features`]: lines(`${word} included`, { max: 1200, hint: "One per line, shown with a tick." }),
    [`${tier}Missing`]: lines(`${word} not included`, { max: 800, hint: "One per line, shown greyed out. Leave empty for none." }),
  } as Record<`${T}Name` | `${T}Tagline`, TextField> & Record<`${T}Blurb`, LongTextField> & Record<`${T}Features` | `${T}Missing`, LinesField>;
}

/** Field prefixes for the AQ Analytics module cards; the page maps each module onto one. */
export const MODULE_CARD_FIELDS = {
  telex: "AQ TELEX",
  marketData: "Market Data",
  signal: "AQ Signal",
  freight: "Freight Analytics",
  supplyDemand: "Supply & Demand",
  briefing: "The Briefing",
  alerts: "Alerts & Brief",
} as const;
type ModuleCardKey = keyof typeof MODULE_CARD_FIELDS;

function moduleCards() {
  const fields: Record<string, LeafField> = {};
  for (const [key, name] of Object.entries(MODULE_CARD_FIELDS)) {
    fields[`${key}Name`] = text(`${name} card title`, { max: 60, required: true });
    fields[`${key}Pitch`] = long(`${name} card text`, { max: 300, rows: 2 });
  }
  return fields as Record<`${ModuleCardKey}Name`, TextField> & Record<`${ModuleCardKey}Pitch`, LongTextField>;
}

const crossSell = () =>
  section("Other plan", "The card pointing members to the other plan.", {
    eyebrow: text("Small heading", { max: 40 }),
    line: text("Statement", { max: 200, required: true }),
    buttonLabel: text("Button text", { max: 60, required: true }),
    buttonLink: link("Button link", { required: true }),
  });

const closingBanner = () =>
  section("Closing banner", "The navy banner at the bottom of the page.", {
    title: text("Heading", { max: 160, required: true }),
    body: long("Text", { max: 400, rows: 3 }),
    ...button("primary"),
    ...button("secondary"),
  });

const appPageSchema = (page: (typeof APP_PAGES)[number]) => ({
  label: page.label,
  path: page.path,
  description: page.about,
  area: "app" as const,
  sections: {
    heading: section("Page heading", "The title and introduction on this page.", {
      eyebrow: text("Small heading", { max: 80, hint: "Leave empty to hide it." }),
      title: text("Title", { max: 160, required: true }),
      description: long("Introduction", { max: 800, rows: 3, hint: "Leave empty to hide it." }),
      tip: long("Help tip", { max: 800, rows: 3, hint: "Shown beside the title where this page has a help tip. Leave empty to hide it." }),
    }, { hideable: false }),
  },
});

const APP_PAGE_SCHEMA = Object.fromEntries(APP_PAGES.map((page) => [page.key, appPageSchema(page)])) as { [K in AppPageKey]: ReturnType<typeof appPageSchema> };

const HUB_CONTACT_SCHEMA = {
  ...APP_PAGE_SCHEMA.hubContact,
  description: "How a member reaches the desk: the heading, the four ways in, and the message form. The calendar and where the message is delivered stay fixed.",
  sections: {
    ...APP_PAGE_SCHEMA.hubContact.sections,
    channels: section("Ways to reach the desk", "The four cards under the heading.", {
      whatsappTitle: text("WhatsApp title", { max: 60, required: true }),
      whatsappBody: long("WhatsApp text", { max: 240, rows: 2 }),
      whatsappAction: text("WhatsApp action", { max: 60, required: true }),
      whatsappLink: link("WhatsApp link", { required: true }),
      meetingTitle: text("Meeting title", { max: 60, required: true }),
      meetingBody: long("Meeting text", { max: 240, rows: 2 }),
      meetingAction: text("Meeting action", { max: 60, required: true }),
      meetingDialog: text("Meeting window title", { max: 60, required: true }),
      messageTitle: text("Message title", { max: 60, required: true }),
      messageBody: long("Message text", { max: 240, rows: 2 }),
      messageAction: text("Message action", { max: 60, required: true }),
      buyTitle: text("Buy Fertiliser title", { max: 60, required: true }),
      buyBody: long("Buy Fertiliser text", { max: 240, rows: 2 }),
      buyAction: text("Buy Fertiliser action", { max: 60, required: true }),
      buyLink: link("Buy Fertiliser link", { required: true }),
    }, { hideable: false }),
    form: section("Message form", "The form opened from Send us a message. The member's name and email stay filled from their account.", {
      title: text("Heading", { max: 80, required: true }),
      intro: text("Line under the heading", { max: 120 }),
      nameLabel: text("Name label", { max: 40, required: true }),
      emailLabel: text("Email label", { max: 40, required: true }),
      companyLabel: text("Company label", { max: 60, required: true }),
      messageLabel: text("Message label", { max: 40, required: true }),
      placeholder: text("Message prompt", { max: 120 }),
      topicPrompt: text("Prompt when a topic is already chosen", { max: 160, hint: "{topic} is the subject they arrived with." }),
      topicNote: text("Note under the message", { max: 160 }),
      sendLabel: text("Send button", { max: 40, required: true }),
      sendingLabel: text("Send button while sending", { max: 40, required: true }),
      sent: long("Confirmation after it is delivered", { max: 240, rows: 2, required: true }),
      captured: long("Confirmation when delivery is not connected", { max: 240, rows: 2 }),
    }, { hideable: false }),
  },
};

const HUB_HOME_SCHEMA = {
  ...APP_PAGE_SCHEMA.hubHome,
  sections: {
    ...APP_PAGE_SCHEMA.hubHome.sections,
    aqView: section(
      "AQ View",
      "The market analysis card on the hub home, beside TELEX. The stories inside the card stay the notes published in AQ View.",
      {
        title: text("Title", { max: 40, required: true }),
        subtitle: text("Subtitle", { max: 80, hint: "Leave empty to hide it." }),
        button: text("Button", { max: 40, required: true }),
        link: link("Button link", { required: true }),
        empty: long("Empty message", { max: 240, rows: 2, hint: "Shown when the desk has not published a note yet." }),
      },
      { hideable: false },
    ),
    telex: section(
      "TELEX",
      "The flashes card beside AQ View. The flashes themselves stay the ones the desk publishes.",
      {
        title: text("Title", { max: 40, required: true }),
        subtitle: text("Subtitle", { max: 80, hint: "Leave empty to hide it." }),
        button: text("Button", { max: 40, required: true }),
        link: link("Button link", { required: true }),
        empty: long("Empty message", { max: 240, rows: 2 }),
        filtered: long("Empty message when a member has saved products", { max: 240, rows: 2 }),
        savedNote: text("Saved-products line", { max: 160, hint: "{products} is the member's saved list." }),
        changeLabel: text("Change-products link", { max: 60 }),
        changeLink: link("Change-products link destination"),
      },
      { hideable: false },
    ),
    free: section(
      "Free on AQ ONE",
      "The row of free tools under the greeting.",
      {
        title: text("Heading", { max: 80, required: true }),
        subtitle: text("Line beside the heading", { max: 160, hint: "Leave empty to hide it." }),
        cards: list(
          "Cards",
          "title",
          {
            eyebrow: text("Small heading", { max: 40 }),
            title: text("Title", { max: 60, required: true }),
            body: long("Text", { max: 240, rows: 2 }),
            button: text("Button", { max: 40, required: true }),
            link: link("Button link", { required: true }),
          },
          { min: 1, max: 8 },
        ),
      },
      { hideable: false },
    ),
    hedge: section(
      "Direct Hedge",
      "The paper-forward card. The curves stay the report the desk publishes.",
      {
        title: text("Title", { max: 40, required: true }),
        subtitle: text("Subtitle", { max: 80, hint: "Leave empty to hide it." }),
        empty: long("Empty message", { max: 240, rows: 2, hint: "Shown when the desk has not published a curve yet." }),
        emptyCurve: long("Empty curve", { max: 240, rows: 2, hint: "Shown when a report has no priced months." }),
        commentary: text("Commentary label", { max: 40 }),
      },
      { hideable: false },
    ),
    rail: section(
      "Side column",
      "The column beside the feeds. Orders, the next call time, and whether the member is registered stay live.",
      {
        ordersTitle: text("Orders heading", { max: 40, required: true }),
        ordersBody: long("Orders introduction", { max: 240, rows: 2 }),
        ordersEmpty: text("No-orders line", { max: 80 }),
        ordersButton: text("No-orders button", { max: 40 }),
        ordersLink: link("No-orders button link"),
        callEyebrow: text("Call label", { max: 40 }),
        callTitle: text("Call heading", { max: 60, required: true }),
        callFallback: text("Call line when none is scheduled", { max: 120 }),
        callButton: text("Register button", { max: 40, required: true }),
        callRegistered: text("Button once registered", { max: 40 }),
        callLink: link("Call button link", { required: true }),
        depthTitle: text("More-depth heading", { max: 60, required: true }),
        analyticsLabel: text("AQ Analytics link", { max: 40, required: true }),
        analyticsBody: text("AQ Analytics line", { max: 120 }),
        analyticsLink: link("AQ Analytics link destination", { required: true }),
        zeroLabel: text("AQ Zero link", { max: 40, required: true }),
        zeroBody: text("AQ Zero line", { max: 160 }),
        zeroLink: link("AQ Zero link destination", { required: true }),
      },
      { hideable: false },
    ),
  },
};

const HUB_DASHBOARD_SCHEMA = {
  ...APP_PAGE_SCHEMA.hubDashboard,
  description: "The dashboard: the greeting, the plan line, the action buttons, the four totals, requests, the upgrade card, the call, Telex and AQ View. Counts, prices and the member's name stay live.",
  sections: {
    ...APP_PAGE_SCHEMA.hubDashboard.sections,
    plan: section("Plan line", "The line under the greeting. {plan} is the plan name.", {
      personal: text("When their interests are saved", { max: 200, required: true }),
      core: text("On AQ ONE", { max: 200, required: true }),
      analytics: text("When AQ Analytics is included", { max: 200, required: true }),
    }, { hideable: false }),
    actions: section("Actions", "The heading, the two buttons, and the first shortcut under Ask Aquibot.", {
      title: text("Heading", { max: 40, required: true }),
      nitrogen: text("Nitrogen Report button", { max: 40, required: true }),
      buy: text("Buy Fertiliser button", { max: 40, required: true }),
      freight: text("First shortcut under Ask Aquibot", { max: 40, required: true }),
      freightLink: link("First shortcut destination", { required: true }),
    }, { hideable: false }),
    totals: section("Totals", "The four boxes. The numbers stay live. {date}, {freight} and {netback} are filled in.", {
      orders: text("Order requests label", { max: 40, required: true }),
      ordersHint: text("Hint when there are requests", { max: 40 }),
      ordersEmpty: text("Hint when there are none", { max: 40 }),
      reports: text("Nitrogen reports label", { max: 60, required: true }),
      reportsReset: text("Hint with the reset date", { max: 60 }),
      reportsUnlimited: text("Hint when unlimited", { max: 60 }),
      calculators: text("Calculator runs label", { max: 60, required: true }),
      calculatorsHint: text("Hint under calculator runs", { max: 80 }),
      alerts: text("Price alerts label", { max: 40, required: true }),
      alertsHit: text("Value when alerts have hit", { max: 40, hint: "{count} is the number." }),
      alertsWatching: text("Hint while watching", { max: 80 }),
      alertsOpen: text("Hint when prices moved", { max: 80 }),
      alertsLocked: text("Value when locked", { max: 40 }),
      alertsLockedHint: text("Hint when locked", { max: 80 }),
    }, { hideable: false }),
    requests: section("Recent requests", "The orders panel. The orders themselves stay live.", {
      title: text("Heading", { max: 40, required: true }),
      sub: text("Subtitle", { max: 80 }),
      newRequest: text("New request link", { max: 40, required: true }),
      status: text("Status on each request", { max: 40, required: true }),
      emptyTitle: text("Empty heading", { max: 60, required: true }),
      emptyBody: text("Empty text", { max: 200 }),
      emptyButton: text("Empty button", { max: 40, required: true }),
    }, { hideable: false }),
    upgrade: section("Upgrade card", "Shown until the member is on AQ Zero.", {
      title: text("Heading", { max: 60, required: true }),
      body: text("Text", { max: 200 }),
      points: lines("Included lines", { max: 400 }),
      button: text("Button", { max: 40, required: true }),
    }),
    call: section("Next call", "Shown when a call is scheduled. The topic and time stay live.", {
      eyebrow: text("Label", { max: 40, required: true }),
      register: text("Register link", { max: 40, required: true }),
      registered: text("Link once registered", { max: 40, required: true }),
    }),
    feeds: section("Telex and AQ View", "The lower panels. The flashes, notes and prices stay the live records.", {
      alerts: text("Alerts heading", { max: 40, required: true }),
      telexTitle: text("Telex heading", { max: 40, required: true }),
      telexSub: text("Telex subtitle", { max: 80 }),
      telexButton: text("Telex link", { max: 40, required: true }),
      telexEmpty: text("Telex empty line", { max: 160 }),
      viewTitle: text("AQ View heading", { max: 40, required: true }),
      viewSub: text("AQ View subtitle", { max: 80 }),
      viewEmpty: text("AQ View empty line", { max: 160 }),
      viewFallback: text("Line when a note has no product", { max: 40 }),
      argusTitle: text("ARGUS heading", { max: 40, required: true }),
      argusSub: text("ARGUS subtitle", { max: 160 }),
      argusEmpty: text("ARGUS empty line", { max: 200 }),
    }, { hideable: false }),
  },
};

const HUB_LIBRARY_SCHEMA = {
  ...APP_PAGE_SCHEMA.hubLibrary,
  description: "The library page: the heading, the search and filters, and the empty messages. The files themselves stay the ones published in Library.",
  sections: {
    ...APP_PAGE_SCHEMA.hubLibrary.sections,
    filters: section("Search and filters", "The bar under the heading.", {
      searchLabel: text("Search label", { max: 40, required: true }),
      searchPlaceholder: text("Search prompt", { max: 80 }),
      collectionLabel: text("Collection label", { max: 40, required: true }),
      allCollections: text("All collections option", { max: 40, required: true }),
      yearLabel: text("Year label", { max: 40, required: true }),
      anyYear: text("Any year option", { max: 40, required: true }),
      accessLabel: text("Access label", { max: 40, required: true }),
      allAccess: text("All access option", { max: 40, required: true }),
      accessFree: text("Free option", { max: 40, required: true }),
      accessAnalytics: text("AQ Analytics option", { max: 40, required: true }),
      accessZero: text("AQ Zero option", { max: 40, required: true }),
      sortLabel: text("Sort label", { max: 40, required: true }),
      sortNewest: text("Newest option", { max: 40, required: true }),
      sortOldest: text("Oldest option", { max: 40, required: true }),
      sortAz: text("A to Z option", { max: 40, required: true }),
    }, { hideable: false }),
    results: section("Results", "The count line and the empty messages. {count}, {page} and {pages} are filled in.", {
      one: text("One file", { max: 40, required: true, hint: "{count} is the number." }),
      many: text("Several files", { max: 40, required: true }),
      matched: text("Ending when filters are on", { max: 40 }),
      library: text("Ending when showing everything", { max: 40 }),
      page: text("Page count", { max: 40, hint: "{page} and {pages} are the numbers." }),
      clear: text("Clear filters", { max: 40, required: true }),
      emptyTitle: text("Empty library heading", { max: 80, required: true }),
      emptyBody: text("Empty library text", { max: 200 }),
      noneTitle: text("No matches heading", { max: 80, required: true }),
      noneBody: text("No matches text", { max: 200 }),
    }, { hideable: false }),
  },
};

const HUB_AQUIBOT_SCHEMA = {
  ...APP_PAGE_SCHEMA.hubAquibot,
  description: "Aquibot: the heading, the journey, and the chat box. Answers stay the assistant's. The opening message is set under Aquibot in the admin.",
  sections: {
    ...APP_PAGE_SCHEMA.hubAquibot.sections,
    journey: section("Journey", "The steps above the chat. The links stay fixed.", {
      title: text("Heading", { max: 40, required: true }),
      join: text("First step", { max: 40, required: true }),
      read: text("Second step", { max: 40, required: true }),
      price: text("Third step", { max: 40, required: true }),
      order: text("Fourth step", { max: 40, required: true }),
      upgrade: text("Fifth step", { max: 40, required: true }),
    }, { hideable: false }),
    chat: section("Chat", "The box the member types in. {name} is their first name.", {
      name: text("Assistant name", { max: 40, required: true }),
      status: text("Line under the name", { max: 80 }),
      hello: text("Greeting", { max: 80, required: true }),
      online: text("Online label", { max: 40, required: true }),
      offline: text("Setting-up label", { max: 40, required: true }),
      placeholder: text("Question prompt", { max: 80 }),
      send: text("Send label", { max: 40, required: true }),
      suggestions: lines("Suggested questions", { max: 400 }),
      disclaimer: text("Line under the box", { max: 120 }),
    }, { hideable: false }),
  },
};

const HUB_ORDER_SCHEMA = {
  ...APP_PAGE_SCHEMA.hubOrder,
  description: "Buy Fertiliser: the heading, the two tabs, the Aquifert Zero programme cards, and the waitlist. The enquiry form still sends the same enquiry. People who join are listed under Buy Fertiliser in the admin.",
  sections: {
    ...APP_PAGE_SCHEMA.hubOrder.sections,
    tabs: section("Tabs", "The switch between Aquifert Zero and the trading desk.", {
      zero: text("Aquifert Zero tab", { max: 40, required: true }),
      soon: text("Soon badge", { max: 20 }),
      desk: text("Trading desk tab", { max: 40, required: true }),
    }, { hideable: false }),
    compare: section("Compare plans", "The comparison on the Aquifert Zero tab. The numbers and ticks come from Access & allowances.", {
      title: text("Heading", { max: 80, required: true }),
      sub: long("Line under the heading", { max: 240, rows: 2 }),
      ...compareRows,
    }, { hideable: false }),
    sprout: section("AQ Zero Sprout", "The first programme card on the Aquifert Zero tab.", planCard(), { hideable: false }),
    harvest: section("AQ Zero Harvest", "The second programme card. The badge sits above the card.", {
      ...planCard(),
      badge: text("Badge", { max: 40, hint: "Leave empty to show the card without a badge." }),
    }, { hideable: false }),
    scale: section("AQ Zero Scale", "The third programme card.", planCard(), { hideable: false }),
    analytics: section("AQ Analytics", "The fourth programme card.", planCard(), { hideable: false }),
    waitlist: section("Join the waitlist", "The Aquifert Zero tab. The programme cards are the sections above. The calendar stays fixed.", {
      badge: text("Badge", { max: 30, required: true }),
      intro: text("Line beside the badge", { max: 240, required: true }),
      slots: text("Pilot slots line", { max: 160 }),
      waitTitle: text("Waitlist choice", { max: 40, required: true }),
      waitDetail: text("Waitlist explanation", { max: 160 }),
      callTitle: text("Call choice", { max: 40, required: true }),
      callDetail: text("Call explanation", { max: 160 }),
      callBadge: text("Call badge", { max: 30 }),
      join: text("Join button", { max: 40, required: true }),
      joined: text("Confirmation heading", { max: 60, required: true }),
    }, { hideable: false }),
    deskForm: section("Trading desk form", "Labels on the trading desk tab. The line under the page heading is the introduction above. The form still sends the same enquiry.", {
      pallets: text("Pallets required", { max: 60, required: true }),
      packaging: text("Customised packaging", { max: 60, required: true }),
      port: text("Delivery port label", { max: 80, required: true }),
      volume: text("First additional question", { max: 120, required: true }),
      call: text("Interested in a call", { max: 80, required: true }),
      yes: text("Yes", { max: 20, required: true }),
      no: text("No", { max: 20, required: true }),
      submit: text("Submit button", { max: 60, required: true }),
    }, { hideable: false }),
  },
};

export const SITE_SCHEMA = {
  home: {
    label: "Home",
    path: "/",
    description: "The landing page at aquifert.com.",
    sections: {
      seo: seo(),
      hero: section("Hero", "The full-screen video at the top of the page.", {
        title: text("Headline", { max: 160, required: true }),
        body: long("Text under the headline", { max: 900, rows: 5 }),
        ...button("primary"),
        ...button("secondary"),
        ...button("tertiary"),
        ...backdrop(),
      }),
      motion: section("AQ ONE analytics", "Heading and the moving picture cards below the hero.", {
        kicker: text("Small heading", { max: 160 }),
        title: text("Heading", { max: 160, required: true }),
        body: long("Text", { max: 600, rows: 3 }),
        cards: list("Picture cards", "tagline", videoCard(), { min: 0, max: 8 }),
        wideTagline: text("Wide card statement", { max: 120, hint: "The wide card under the grid. Leave empty to hide it." }),
        wideCta: text("Wide card button text", { max: 60 }),
        wideLink: link("Wide card link"),
        wideVideo: video("Wide card video"),
        wideImage: image("Wide card still image"),
        wideLabel: text("Wide card video description", { max: 200 }),
      }),
      platform: section("AQ ONE workspace", "The grid of platform features.", {
        kicker: text("Small heading", { max: 80 }),
        title: text("Heading", { max: 160, required: true }),
        body: long("Text", { max: 600, rows: 2 }),
        features: list("Features", "title", { icon: icon(), title: text("Title", { max: 80, required: true }), desc: long("Description", { max: 300, rows: 2 }) }, { min: 1, max: 12 }),
        ...button("primary"),
      }),
      products: section("Products & services", "The three picture cards of what Aquifert trades.", {
        kicker: text("Small heading", { max: 80 }),
        title: text("Heading", { max: 160, required: true }),
        items: list("Cards", "title", { title: text("Title", { max: 80, required: true }), desc: long("Description", { max: 400, rows: 3 }), image: image("Picture"), alt: text("Picture description", { max: 200 }) }, { min: 1, max: 6 }),
      }),
      why: section("Why Aquifert", "The reasons the trade chooses Aquifert.", {
        kicker: text("Small heading", { max: 80 }),
        title: text("Heading", { max: 160, required: true }),
        items: list("Reasons", "title", { title: text("Title", { max: 80, required: true }), desc: long("Description", { max: 500, rows: 3 }) }, { min: 1, max: 9 }),
      }),
      audiences: section("Fertiliser and analysis", "Two columns, shown as tabs on phones.", {
        kicker: text("Small heading", { max: 80 }),
        title: text("Heading", { max: 160, required: true }),
        leftTitle: text("Left column title", { max: 60, required: true }),
        leftItems: list("Left column points", "title", { title: text("Title", { max: 80, required: true }), desc: long("Description", { max: 500, rows: 3 }) }, { min: 1, max: 6 }),
        rightTitle: text("Right column title", { max: 60, required: true }),
        rightItems: list("Right column points", "title", { title: text("Title", { max: 80, required: true }), desc: long("Description", { max: 500, rows: 3 }) }, { min: 1, max: 6 }),
      }),
      zero: section("AQ ZERO banner", "The navy card promoting AQ ZERO.", {
        kicker: text("Small heading", { max: 80 }),
        title: text("Heading", { max: 160, required: true }),
        body: long("Text", { max: 600, rows: 3 }),
        ...button("primary"),
        note: text("Note beside the button", { max: 120 }),
      }),
      faq: faq(),
      closing: section("Closing banner", "The navy strip at the bottom of the page.", {
        title: text("Heading", { max: 160, required: true }),
        ...button("primary"),
        ...button("secondary"),
      }),
    },
  },
  platform: {
    label: "Platform",
    path: "/platform",
    description: "What Aquifert ONE does.",
    sections: {
      seo: seo(),
      hero: section("Hero", "The video at the top of the page.", {
        title: text("Headline", { max: 160, required: true }),
        body: long("Text under the headline", { max: 600, rows: 3 }),
        ...button("primary"),
        ...button("secondary"),
        ...backdrop(),
      }),
      blocks: section("Feature spotlights", "Text beside a video, alternating sides.", {
        items: list(
          "Spotlights",
          "title",
          {
            icon: icon(),
            kicker: text("Label", { max: 60 }),
            title: text("Heading", { max: 160, required: true }),
            body: long("Text", { max: 900, rows: 4 }),
            points: lines("Tick points", { max: 800 }),
            video: video("Video"),
            image: image("Still image"),
            label: text("Video description", { max: 200 }),
            caption: text("Caption under the video", { max: 160 }),
          },
          { min: 0, max: 6 },
        ),
      }),
      more: section("More capabilities", "The cards under the spotlights.", {
        kicker: text("Small heading", { max: 80 }),
        title: text("Heading", { max: 160, required: true }),
        sub: long("Intro", { max: 400, rows: 2 }),
        items: list("Cards", "title", { icon: icon(), title: text("Title", { max: 80, required: true }), desc: long("Description", { max: 500, rows: 3 }) }, { min: 0, max: 9 }),
      }),
      faq: faq(),
      cta: ctaBand(),
    },
  },
  why: {
    label: "Why Aquifert",
    path: "/why-aquifert",
    description: "The case for trading with Aquifert.",
    sections: {
      seo: seo(),
      hero: section("Hero", "The video at the top of the page.", {
        title: text("Headline", { max: 160, required: true }),
        highlight: text("Highlighted ending", { max: 120, hint: "Shown in teal straight after the headline." }),
        body: long("Text under the headline", { max: 600, rows: 3 }),
        ...button("primary"),
        ...button("secondary"),
        ...backdrop(),
      }),
      network: section("The network in motion", "Heading and picture cards.", {
        kicker: text("Small heading", { max: 80 }),
        title: text("Heading", { max: 160, required: true }),
        cards: list("Picture cards", "tagline", videoCard(), { min: 0, max: 6 }),
      }),
      reasons: section("The Aquifert difference", "Cards with the reasons to choose Aquifert.", {
        kicker: text("Small heading", { max: 80 }),
        title: text("Heading", { max: 160, required: true }),
        sub: long("Intro", { max: 400, rows: 2 }),
        items: list("Reasons", "title", { icon: icon(), title: text("Title", { max: 80, required: true }), desc: long("Description", { max: 500, rows: 3 }) }, { min: 1, max: 9 }),
      }),
      audiences: section("How Aquifert helps", "Buyers and suppliers, side by side.", {
        kicker: text("Small heading", { max: 80 }),
        title: text("Heading", { max: 160, required: true }),
        sub: long("Intro", { max: 400, rows: 2 }),
        buyersTitle: text("Buyers card title", { max: 80, required: true }),
        buyers: lines("Buyers points", { max: 1000 }),
        suppliersTitle: text("Suppliers card title", { max: 80, required: true }),
        suppliers: lines("Suppliers points", { max: 1000 }),
      }),
      community: section("Our growing community", "The video beside the closing statement.", {
        kicker: text("Small heading", { max: 80 }),
        title: text("Heading", { max: 160, required: true }),
        body: long("Text", { max: 900, rows: 4 }),
        points: lines("Tick points", { max: 800 }),
        video: video("Video"),
        image: image("Still image"),
        label: text("Video description", { max: 200 }),
        caption: text("Caption under the video", { max: 160 }),
      }),
      faq: faq(),
      cta: ctaBand(),
    },
  },
  membership: {
    label: "Membership",
    path: "/membership",
    description: "AQ ZERO tiers and AQ Analytics.",
    sections: {
      seo: seo(),
      hero: section("Hero", "The video at the top of the page.", {
        title: text("Headline", { max: 160, required: true }),
        highlight: text("Highlighted ending", { max: 120, hint: "Shown in teal straight after the headline." }),
        body: long("Text under the headline", { max: 600, rows: 3 }),
        ...button("primary"),
        ...button("secondary"),
        ...backdrop(),
      }),
      sprout: section("AQ ZERO Sprout card", "Plan card wording. Prices and access are set in the admin under Access & allowances.", {
        ...planCard(),
        features: lines("Included", { hint: "One per line. Leave empty to list the plan's built-in features." }),
      }),
      harvest: section("AQ ZERO Harvest card", "Shown with the Most popular badge.", {
        ...planCard(),
        features: lines("Included", { hint: "One per line. Leave empty to list the plan's built-in features." }),
      }),
      scale: section("AQ ZERO Scale card", "Plan card wording.", {
        ...planCard(),
        features: lines("Included", { hint: "One per line. Leave empty to list the plan's built-in features." }),
      }),
      analytics: section("AQ Analytics card", "Plan card wording.", {
        ...planCard(),
        features: lines("Included", { hint: "One per line. Leave empty to list the plan's built-in features." }),
      }),
      badges: section("Card badges and buttons", "The labels on every plan card.", {
        popular: text("Most popular badge", { max: 40, required: true }),
        current: text("Current plan badge and button", { max: 40, required: true }),
        included: text("Included badge and button", { max: 40, required: true }),
        start: text("Button for a plan they do not have", { max: 60, required: true, hint: "{name} becomes the plan name." }),
      }, { hideable: false }),
      notes: section("Notes under the plans", "Three short cards.", {
        items: list("Notes", "title", { icon: icon(), title: text("Title", { max: 80, required: true }), text: long("Text", { max: 400, rows: 3 }) }, { min: 0, max: 6 }),
      }),
      wide: section("Wide picture card", "Sends visitors to sign in, or to the hub when signed in.", {
        tagline: text("Card statement", { max: 120, hint: "Leave empty to hide the card." }),
        cta: text("Card button text", { max: 60 }),
        video: video("Video"),
        image: image("Still image"),
        label: text("Video description", { max: 200 }),
      }),
      faq: faq(),
      cta: ctaBand(),
    },
  },
  contact: {
    label: "Contact",
    path: "/contact",
    description: "How to reach the desk. The labels on the form are editable. Where the message is delivered stays fixed.",
    sections: {
      seo: seo(),
      hero: section("Hero", "The video at the top of the page.", {
        title: text("Headline", { max: 160, required: true }),
        body: long("Text under the headline", { max: 400, rows: 2 }),
        ...backdrop(),
      }),
      channels: section("Ways to reach us", "The four options visitors pick before writing. The text also shows after they send.", {
        whatsappTitle: text("WhatsApp title", { max: 60, required: true }),
        whatsappDesc: long("WhatsApp description", { max: 240, rows: 2 }),
        callTitle: text("Book a call title", { max: 60, required: true }),
        callDesc: long("Book a call description", { max: 240, rows: 2 }),
        messageTitle: text("Message title", { max: 60, required: true }),
        messageDesc: long("Message description", { max: 240, rows: 2 }),
        callbackTitle: text("Callback title", { max: 60, required: true }),
        callbackDesc: long("Callback description", { max: 240, rows: 2 }),
      }),
      form: section("Message form", "The form under the four options. Where the message is delivered stays fixed.", {
        nameLabel: text("Name label", { max: 40, required: true }),
        emailLabel: text("Email label", { max: 40, required: true }),
        companyLabel: text("Company label", { max: 60, required: true }),
        messageLabel: text("Message label", { max: 40, required: true }),
        callbackHint: text("Hint when they ask for a callback", { max: 80 }),
        callHint: text("Hint when they book a call", { max: 80 }),
        sendLabel: text("Send button", { max: 40, required: true }),
        sendingLabel: text("Send button while sending", { max: 40, required: true }),
        received: text("Line shown after it is sent", { max: 40, required: true }),
        sentToast: text("Confirmation after sending", { max: 80, required: true }),
      }, { hideable: false }),
      faq: faq(),
      closing: section("Look around first", "The last section of the page.", {
        title: text("Heading", { max: 160, required: true }),
        body: long("Text", { max: 400, rows: 2 }),
        ...button("primary"),
        ...button("secondary"),
      }),
    },
  },
  signIn: {
    label: "Sign in",
    path: "/login",
    description: "The line under the Sign in heading. The form stays fixed.",
    area: "site",
    sections: {
      intro: section("Sign in", "The line under the Sign in heading.", {
        subtitle: text("Line under the heading", { max: 160, required: true }),
      }, { hideable: false }),
    },
  },
  help: {
    label: "Help",
    path: "/help",
    description: "Help centre and the public Aquibot answers.",
    sections: {
      seo: seo(),
      hero: section("Heading", "The navy band at the top of the page.", {
        kicker: text("Small heading", { max: 80 }),
        title: text("Headline", { max: 160, required: true }),
        highlight: text("Highlighted ending", { max: 120, hint: "Shown in teal straight after the headline." }),
        body: long("Text", { max: 400, rows: 2 }),
      }),
      assistant: section("Aquibot answers", "Aquibot on this page picks the answer whose keywords best match the question.", {
        name: text("Assistant name", { max: 40, required: true }),
        status: text("Line under the name", { max: 120 }),
        greeting: long("Opening message", { max: 400, rows: 2, required: true }),
        placeholder: text("Question box prompt", { max: 80 }),
        askLabel: text("Question box label", { max: 60, hint: "Read out to screen readers." }),
        sendLabel: text("Send button label", { max: 40, hint: "Read out to screen readers." }),
        suggestions: lines("Suggested questions", { max: 600 }),
        answers: list(
          "Answers",
          "keywords",
          {
            keywords: text("Keywords", { max: 300, required: true, hint: "Comma separated, e.g. freight, shipping, tracking." }),
            answer: long("Answer", { max: 1000, rows: 4, required: true }),
          },
          { min: 1, max: 30 },
        ),
        fallback: long("When no answer fits", { max: 600, rows: 3, required: true }),
      }),
      topics: section("Help topics", "Links beside Aquibot.", {
        title: text("Heading", { max: 80, required: true }),
        items: list("Topics", "title", { title: text("Title", { max: 80, required: true }), body: long("Text", { max: 300, rows: 2 }), link: link("Link", { required: true }) }, { min: 0, max: 8 }),
      }),
      desk: section("Still need a human?", "The navy card under the topics.", {
        title: text("Heading", { max: 80, required: true }),
        body: long("Text", { max: 300, rows: 2 }),
        ...button("primary"),
      }),
    },
  },
  global: {
    label: "Header & footer",
    path: null,
    description: "Shown on every public page.",
    sections: {
      header: section(
        "Header",
        "The menu and buttons at the top of every public page.",
        {
          menu: navLinks("Menu links", { min: 1, max: 8, hint: "Six or fewer fit on one line." }),
          utility: navLinks("Small links", { min: 0, max: 4, hint: "Beside the search button on wide screens." }),
          loginLabel: text("Log in link text", { max: 40, required: true }),
          accessLabel: text("Request access button text", { max: 40, required: true, hint: "Opens the sign-up page." }),
        },
        { hideable: false },
      ),
      footer: section(
        "Footer",
        "Company details and links at the bottom of every public page.",
        {
          about: long("About Aquifert", { max: 500, rows: 3 }),
          handle: text("Social handle", { max: 60 }),
          linkedin: link("LinkedIn page"),
          email: text("Contact email", { max: 120, required: true }),
          firstTitle: text("First link column heading", { max: 40, hint: "Leave empty to hide the column." }),
          firstLinks: navLinks("First column links", { min: 0, max: 10 }),
          secondTitle: text("Second link column heading", { max: 40, hint: "Leave empty to hide the column." }),
          secondLinks: navLinks("Second column links", { min: 0, max: 10 }),
          copyright: text("Copyright line", { max: 160, hint: "{year} becomes the current year." }),
          disclaimer: long("Market data disclaimer", { max: 800, rows: 4 }),
        },
        { hideable: false },
      ),
    },
  },
  aqZero: {
    label: "AQ Zero",
    path: "/hub/plans/aq-zero",
    description: "The AQ Zero plan page members open from Plans in the hub.",
    area: "hub",
    reorderable: true,
    sections: {
      hero: section(
        "Hero",
        "The video banner at the top. It always stays first.",
        {
          eyebrow: text("Label above the headline", { max: 40, required: true }),
          badge: text("Badge beside the label", { max: 30, hint: "Leave empty to hide it." }),
          ...headline(),
          sub: long("Text under the headline", { max: 400, rows: 2 }),
          ...button("primary"),
          ...button("secondary"),
          ...backdrop(),
        },
        { hideable: false, pinned: true },
      ),
      notice: section("Notice strip", "The teal strip under the hero.", {
        badge: text("Badge", { max: 30, hint: "Leave empty to hide it." }),
        text: long("Text", { max: 300, rows: 2, required: true }),
      }),
      programmes: section("Programme cards", "The three AQ Zero tiers. Each card opens the waitlist form.", {
        ...tierCard("sprout", "Sprout"),
        ...tierCard("harvest", "Harvest"),
        ...tierCard("scale", "Scale"),
        popularLabel: text("Badge on the most popular card", { max: 30, required: true }),
        buttonLabel: text("Waitlist button text", { max: 60, required: true, hint: "The cards open the waitlist form. {name} becomes the programme name." }),
        footnote: text("Note under the cards", { max: 200, hint: "Leave empty to hide it." }),
      }),
      compare: section("Compare plans", "The table of plans. The numbers and ticks come from Access & allowances.", {
        title: text("Heading", { max: 80, required: true }),
        sub: text("Text under the heading", { max: 200 }),
        ...compareRows,
      }),
      steps: section("How it works", "Numbered steps.", {
        kicker: text("Small heading", { max: 80 }),
        title: text("Heading", { max: 160, required: true }),
        items: list("Steps", "title", { icon: icon(), title: text("Title", { max: 80, required: true }), text: long("Text", { max: 400, rows: 3 }) }, { min: 1, max: 6 }),
      }),
      crossSell: crossSell(),
      closing: closingBanner(),
    },
  },
  aqAnalytics: {
    label: "AQ Analytics",
    path: "/hub/plans/aq-analytics",
    description: "The AQ Analytics plan page members open from Plans in the hub.",
    area: "hub",
    reorderable: true,
    sections: {
      hero: section(
        "Hero",
        "The video banner at the top. It always stays first.",
        {
          eyebrow: text("Label above the headline", { max: 40, required: true }),
          badge: text("Badge beside the label", { max: 30, hint: "Leave empty to hide it." }),
          ...headline(),
          sub: long("Text under the headline", { max: 400, rows: 2 }),
          registerLabel: text("Main button text, before they have the plan", { max: 60, required: true }),
          openLabel: text("Main button text, once they have the plan", { max: 60, required: true }),
          ...button("secondary"),
          ...backdrop(),
        },
        { hideable: false, pinned: true },
      ),
      plan: section("Plan and modules", "The plan card beside the modules it includes. Which modules show comes from Access & allowances.", {
        name: text("Plan name", { max: 60, required: true }),
        tagline: text("Tagline", { max: 120 }),
        features: lines("Included", { max: 1500, hint: "One per line, shown with a tick." }),
        missing: lines("Not included", { max: 800, hint: "One per line, shown greyed out. Leave empty for none." }),
        registerLabel: text("Card button text, before they have the plan", { max: 60, required: true }),
        openLabel: text("Card button text, once they have the plan", { max: 60, required: true }),
        ...moduleCards(),
      }),
      flow: section("AQ Flow", "Freight derivatives (FFA) on this page. The button opens the existing waitlist.", {
        title: text("Heading", { max: 40, required: true }),
        body: long("Text", { max: 400, rows: 3, required: true }),
        button: text("Waitlist button", { max: 40, required: true }),
      }),
      crossSell: crossSell(),
      closing: section("Closing banner", "The navy banner at the bottom of the page.", {
        title: text("Heading", { max: 160, required: true }),
        body: long("Text", { max: 400, rows: 3 }),
        ...button("primary"),
        registerLabel: text("Register button text", { max: 60, hint: "Shown only to members without the plan. Leave empty to hide it." }),
      }),
    },
  },
  ...APP_PAGE_SCHEMA,
  hubHome: HUB_HOME_SCHEMA,
  hubContact: HUB_CONTACT_SCHEMA,
  hubDashboard: HUB_DASHBOARD_SCHEMA,
  hubLibrary: HUB_LIBRARY_SCHEMA,
  hubAquibot: HUB_AQUIBOT_SCHEMA,
  hubOrder: HUB_ORDER_SCHEMA,
  accountMembership: {
    label: "Account membership",
    path: "/hub/account/membership",
    description: "The membership page under a signed-in account. Prices, allowances and which modules a plan includes stay in Access & allowances.",
    area: "hub",
    sections: {
      intro: section("Introduction", "The line above the plan cards, and the note shown on the free plan.", {
        subtitle: long("Line above the cards", { max: 300, rows: 2, required: true }),
        freeNote: long("Free-plan note", { max: 300, rows: 2, required: true }),
        talk: text("Talk to the desk", { max: 40, required: true }),
      }, { hideable: false }),
      sprout: section("AQ Zero Sprout", "The first plan card.", planCard(), { hideable: false }),
      harvest: section("AQ Zero Harvest", "Shown with the most popular badge.", planCard(), { hideable: false }),
      scale: section("AQ Zero Scale", "The third plan card.", planCard(), { hideable: false }),
      analytics: section("AQ Analytics", "The analytics plan card.", planCard(), { hideable: false }),
      badges: section("Card badges and buttons", "Shared labels. {name} becomes the short plan name, such as Sprout.", {
        popular: text("Most popular badge", { max: 40, required: true }),
        current: text("Current plan badge and button", { max: 40, required: true }),
        included: text("Included badge", { max: 40, required: true }),
        select: text("Button to choose a plan", { max: 60, required: true, hint: "{name} becomes the short plan name." }),
        switch: text("Button to change AQ Zero tier", { max: 60, required: true, hint: "{name} becomes the short plan name." }),
      }, { hideable: false }),
      messages: section("Requests and notices", "The request status, the admin note, and the note when a member opens a module from another page.", {
        request: text("Request line", { max: 80, required: true, hint: "The plan name is added after this." }),
        sent: text("Sent line", { max: 20, required: true, hint: "The date is added after this." }),
        receivedLabel: text("Received status", { max: 40, required: true }),
        receivedBody: long("Received explanation", { max: 240, rows: 2, required: true }),
        progressLabel: text("In progress status", { max: 40, required: true }),
        progressBody: long("In progress explanation", { max: 240, rows: 2, required: true }),
        doneLabel: text("Done status", { max: 40, required: true }),
        doneBody: long("Done explanation", { max: 240, rows: 2, required: true }),
        admin: long("Admin note", { max: 400, rows: 3, required: true }),
        openedIncluded: text("Module already in the plan", { max: 160, required: true, hint: "{module} becomes the module name." }),
        openedFrom: text("Module on a higher plan", { max: 160, required: true, hint: "{module} becomes the module name and {plan} the plan that includes it." }),
        openModule: text("Open module link", { max: 60, required: true, hint: "{module} becomes the module name." }),
      }, { hideable: false }),
      compare: section("Compare plans", "The comparison beside the questions. The numbers and ticks come from Access & allowances.", {
        title: text("Heading", { max: 80, required: true }),
        sub: long("Line under the heading", { max: 240, rows: 2 }),
        ...compareRows,
      }, { hideable: false }),
      faq: faq("The questions beside the comparison."),
    },
  },
  ...extendAppPages(EXTRA_SCHEMAS),
} satisfies Record<string, PageSchema>;

type ExtraPages = typeof EXTRA_SCHEMAS;
type ExtendedPage<K extends keyof ExtraPages> = Omit<(typeof APP_PAGE_SCHEMA)[K], "description" | "sections"> & {
  description: ExtraPages[K]["description"];
  sections: (typeof APP_PAGE_SCHEMA)[K]["sections"] & ExtraPages[K]["sections"];
};

/** Later keys replace the heading-only app pages, and the mapped return keeps each section on the page type. */
function extendAppPages(extra: ExtraPages): { [K in keyof ExtraPages]: ExtendedPage<K> } {
  return Object.fromEntries(
    (Object.keys(extra) as (keyof ExtraPages)[]).map((key) => {
      const base = APP_PAGE_SCHEMA[key];
      const item = extra[key];
      return [key, { ...base, description: item.description, sections: { ...base.sections, ...item.sections } }];
    }),
  ) as { [K in keyof ExtraPages]: ExtendedPage<K> };
}

export type SitePageKey = keyof typeof SITE_SCHEMA;
export const SITE_PAGE_KEYS = Object.keys(SITE_SCHEMA) as SitePageKey[];

type LeafValue = string;
type FieldValue<F> = F extends { kind: "list"; item: infer I } ? { [K in keyof I]: LeafValue }[] : LeafValue;
/** `hidden` is only ever stored as `true`; a visible section has no flag. */
type SectionValue<S> = S extends { fields: infer F } ? { [K in keyof F]: FieldValue<F[K]> } & { hidden?: true } : never;
type PageValue<P> = P extends { sections: infer S } ? { [K in keyof S]: SectionValue<S[K]> } & { _order?: string[] } : never;

export type SiteContent = { [K in SitePageKey]: PageValue<(typeof SITE_SCHEMA)[K]> };
export type SitePage<K extends SitePageKey> = SiteContent[K];

/** False when the editor has switched the section off. */
export const isShown = (section: { hidden?: true }) => section.hidden !== true;

/** Pinned sections in schema order, then the rest in the saved order; unknown or repeated keys are dropped and new sections join the end. */
export function sectionOrder(key: SitePageKey, saved?: unknown): string[] {
  const sections = Object.entries(SITE_SCHEMA[key].sections as Record<string, SectionSchema>);
  const pinned = sections.filter(([, section]) => section.pinned).map(([name]) => name);
  const movable = sections.filter(([, section]) => !section.pinned).map(([name]) => name);
  const kept = [...new Set(Array.isArray(saved) ? saved.filter((name): name is string => typeof name === "string" && movable.includes(name)) : [])];
  return [...pinned, ...kept, ...movable.filter((name) => !kept.includes(name))];
}

/** What `_order` stores: the movable sections only. */
export const movableOrder = (key: SitePageKey, saved?: unknown) => sectionOrder(key, saved).filter((name) => !(SITE_SCHEMA[key].sections as Record<string, SectionSchema>)[name].pinned);

export type SiteContentMeta = Partial<Record<SitePageKey, { at: string; by: string }>>;
