/**
 * Extra Content Management sections for the app pages that used to expose only a heading.
 * The launch wording matches the text already on each page. Live records, prices and calculator maths stay outside this.
 */

type Text = { kind: "text"; label: string; max: number; required?: boolean; hint?: string };
type Area = { kind: "textarea"; label: string; max: number; rows?: number };
type Lines = { kind: "lines"; label: string; max: number; hint?: string };
type Field = Text | Area | Lines;
type Block = { label: string; description: string; hideable: false; fields: Record<string, Field> };

const text = (label: string, max = 80, required = false, hint?: string): Text => ({ kind: "text", label, max, ...(required ? { required: true } : {}), ...(hint ? { hint } : {}) });
const area = (label: string, max = 320): Area => ({ kind: "textarea", label, max, rows: 2 });
const lines = (label: string, max = 800): Lines => ({ kind: "lines", label, max, hint: "One per line." });
const block = (label: string, description: string, fields: Record<string, Field>): Block => ({ label, description, hideable: false, fields });

const filters = block("Filters", "The date, region and country filters above the charts. The lists themselves stay live.", {
  date: text("Date range label", 40, true),
  region: text("Region label", 40, true),
  allRegions: text("All regions", 40, true),
  countries: text("Countries label", 40, true),
  allCountries: text("All countries", 40, true),
  search: text("Country search prompt", 60),
  none: text("No countries match", 80),
  clear: text("Clear", 20, true),
  apply: text("Apply countries", 40, true),
  reset: text("Reset", 20, true),
  from: text("From", 20, true),
  to: text("To", 20, true),
  note: area("Note under the filters", 240),
});

export const EXTRA_SCHEMAS = {
  hubAnalysis: {
    description: "The AQ View list. The notes stay the ones the desk publishes. A latest-note date is added after the introduction when a note exists.",
    sections: {
      actions: block("Page actions", "The button beside the title.", { telex: text("TELEX button", 40, true) }),
      filters: block("Product filter", "The chips above the notes. Product names stay the desk's list.", { all: text("All notes", 40, true) }),
      empty: block("Empty states", "Shown when the desk has not published a matching note. {product} is the product chip.", {
        noneTitle: text("No notes heading", 80, true),
        noneBody: area("No notes text"),
        noneButton: text("No notes button", 40, true),
        filteredTitle: text("Filtered heading", 80, true, "{product} is the product name."),
        filteredBody: area("Filtered text"),
        filteredButton: text("Filtered button", 40, true),
      }),
      card: block("Note cards", "The label on a note. The title, summary and date stay the published note.", {
        latest: text("Latest badge", 40, true),
        read: text("Read link", 40, true),
        author: text("Author when none is set", 40, true),
      }),
    },
  },
  hubTelex: {
    description: "The TELEX feed. The flashes stay the ones the desk files. These are the labels around the feed.",
    sections: {
      wire: block("Full wire", "The button that opens AQ TELEX.", { label: text("Button", 40, true) }),
      banner: block("Feed note", "The line above the flashes. {date} is the latest flash time and {count} is how many are locked.", {
        preliminary: text("Opening line", 120, true),
        personal: text("Line when interests are saved", 120),
        last: text("Latest flash", 80, false, "{date} is the flash time."),
        lockedOne: text("One locked flash", 80, false, "{count} is 1."),
        lockedMany: text("Several locked flashes", 80, false, "{count} is the number."),
        compare: text("Compare plans link", 40, true),
      }),
      filters: block("Filters", "The product chips and the search box. Product names stay the desk's list.", {
        all: text("All products", 40, true),
        searchLabel: text("Search label", 40, true),
        searchPlaceholder: text("Search prompt", 80),
        clear: text("Clear search", 40, true),
        save: text("Save default", 40, true),
        saved: text("Already the default", 40, true),
        updating: text("Updating line", 40, true),
        match: text("Match line", 80, true, "{matching} and {total} are the counts."),
      }),
      empty: block("Empty states", "Shown when the feed or the current filter has nothing. {query} is the search and {products} is the product list.", {
        filterTitle: text("Filter heading", 80, true),
        searchBody: area("When a search finds nothing"),
        quietBody: area("When the products have no flashes"),
        showAll: text("Show every flash", 40, true),
        noneTitle: text("Quiet feed heading", 80, true),
        noneBody: area("Quiet feed text"),
        more: text("Older flashes link", 80, true, "{count} is how many are left."),
      }),
    },
  },
  hubNitrogen: {
    description: "The nitrogen brief. The questions, the buttons and the saved-reports list. The brief itself is written from the member's answers.",
    sections: {
      allowance: block("Allowance", "The bar above the form. {used}, {limit}, {left} and {date} are filled in.", {
        metered: text("When the plan has a limit", 80, true),
        open: text("When the plan is unlimited", 80, true),
        left: text("Reports still left", 80),
        usedUp: text("When the month is used up", 80),
        unlimited: text("Unlimited line", 60),
        link: text("Allowances link", 40, true),
      }),
      hero: block("Brief introduction", "The band above the six questions.", {
        eyebrow: text("Small heading", 80),
        title: text("Heading", 120, true),
        accent: text("Highlighted words in the heading", 40, true),
        sub: area("Line under the heading"),
        progress: text("Progress", 40, true, "{count} and {total} are filled in."),
      }),
      destination: block("Destination and products", "The first group of questions.", {
        step: text("Step label", 20, true),
        title: text("Heading", 60, true),
        sub: text("Line under the heading", 120),
        country: text("Country label", 40, true),
        countryPrompt: text("Country prompt", 40),
        port: text("Port label", 40, true),
        portWait: text("Prompt before a country is chosen", 80),
        portHint: text("Prompt when a country is chosen", 80),
        origin: text("Origin label", 40, true),
        originHint: text("Hint under preferred origin", 160),
        originPrompt: text("Origin prompt", 40),
        originSearch: text("Origin search", 60),
      }),
      programme: block("Programme and arrival", "The second group of questions.", {
        step: text("Step label", 20, true),
        title: text("Heading", 60, true),
        sub: text("Line under the heading", 120),
        tonnage: text("Annual tonnage label", 40, true),
        tonnageExample: text("Annual tonnage example", 40),
        months: text("Arrival months label", 60, true),
        monthsHint: text("Hint under arrival months", 180),
        cargo: text("Cargo size label", 60, true),
        cargoHint: text("Cargo size hint", 80),
      }),
      shipment: block("Shipment and packing", "The third group of questions.", {
        step: text("Step label", 20, true),
        title: text("Heading", 60, true),
        sub: text("Line under the heading", 120),
        type: text("Shipment type label", 40, true),
        packing: text("Packing label", 40, true),
        types: lines("Shipment type options", 200),
        packingOptions: lines("Packing options", 200),
      }),
      actions: block("Generate", "The buttons under the questions.", {
        generate: text("Generate button", 40, true),
        writing: text("Button while it writes", 40, true),
        reset: text("Clear answers", 40, true),
        ready: text("Confirmation", 80, true),
      }),
      reports: block("Previous reports", "The list of briefs already made. The rows stay the member's reports.", {
        title: text("Heading", 40, true),
        emptyTitle: text("Empty heading", 40, true),
        emptyBody: area("Empty text"),
        delete: text("Delete", 20, true),
        deleting: text("Delete while it runs", 20, true),
      }),
      notes: block("Limits and disclaimer", "{limit}, {keep} and {date} are filled in.", {
        limit: area("When the month is used up"),
        keep: area("When older reports are dropped"),
        keepAll: text("When every report is kept", 80),
        disclaimer: area("Disclaimer"),
      }),
    },
  },
  hubFreightCalc: {
    description: "The freight calculator. The labels and the empty result. The rate, the ports and the bunker prices stay calculated.",
    sections: {
      note: block("Scope note", "The line under the title.", { body: area("Text", 280) }),
      bunker: block("Bunker prices", "The row of bunker ports. The prices stay live.", { label: text("Label", 40, true) }),
      voyage: block("Voyage parameters", "The load and discharge ports.", {
        title: text("Heading", 40, true),
        loadCountry: text("Load country", 40, true),
        loadPort: text("Load port", 40, true),
        dischargeCountry: text("Discharge country", 40, true),
        dischargePort: text("Discharge port", 40, true),
      }),
      cargo: block("Cargo parameters", "Cargo type, size and market.", {
        title: text("Heading", 40, true),
        type: text("Cargo type", 40, true),
        cargo: text("Cargo quantity", 40, true),
        market: text("Market", 40, true),
        normal: text("Normal", 40, true),
        tight: text("Tight", 40, true),
        oversupplied: text("Oversupplied", 40, true),
      }),
      costs: block("Port costs", "The editable cost fields.", {
        title: text("Heading", 40, true),
        load: text("Load port", 40, true),
        discharge: text("Discharge port", 40, true),
        agency: text("Agency", 40, true),
        extra: text("Extra port days", 40, true),
      }),
      actions: block("Calculate", "The buttons and the messages beside them.", {
        calculate: text("Calculate", 20, true),
        calculating: text("While it calculates", 20, true),
        recalculate: text("Recalculate", 20, true),
        share: text("Share", 20, true),
        copied: text("Link copied", 80, true),
        ports: text("Missing ports", 80, true),
      }),
      result: block("Result", "The empty panel and the headings on the estimate. The figures stay calculated.", {
        empty: area("Before a voyage is calculated"),
        shared: area("When a shared link is open. {load} and {discharge} are the ports."),
        stale: text("Inputs changed", 80, true),
        rate: text("Rate heading", 40, true),
      }),
    },
  },
  hubNetback: {
    description: "The netback calculator. The labels and the empty result. The prices, duties and rankings stay calculated.",
    sections: {
      waiting: block("Before prices are published", "Shown when the desk has not published a week yet.", {
        title: text("Heading", 60, true),
      }),
      import: block("Import parameters", "Where the cargo lands and the price the buyer has.", {
        title: text("Heading", 40, true),
        country: text("Destination country", 40, true),
        port: text("Destination port", 40, true),
        price: text("On-farm price", 40, true),
      }),
      costs: block("Cost parameters", "Packaging, basis, inland cost and duty.", {
        title: text("Heading", 40, true),
        packaging: text("Packaging", 40, true),
        basis: text("Pricing basis", 40, true),
        inland: text("Inland cost", 80),
        duty: text("Import duty", 40, true),
        applied: text("Trade costs heading", 60, true),
      }),
      actions: block("Calculate", "The button under the form.", {
        calculate: text("Calculate", 20, true),
        calculating: text("While it calculates", 20, true),
      }),
      allowance: block("Allowance", "The line above the form. {used}, {limit}, {left} and {date} are filled in.", {
        limited: text("When the plan has a limit", 180, true),
        open: text("When the plan is unlimited", 180, true),
      }),
    },
  },
  hubTools: {
    description: "AQ Trader Tools. The four tabs and the map layers. The map, the costs and the glossary stay the desk's data.",
    sections: {
      tabs: block("Tabs", "The row under the title.", {
        map: text("World map", 40, true),
        calc: text("Cost calculator", 40, true),
        how: text("How it's made", 40, true),
        glossary: text("Glossary", 40, true),
      }),
      layers: block("Map layers", "The switches on the world map.", {
        ammonia: text("Ammonia", 40, true),
        urea: text("Urea", 40, true),
        phosphate: text("Phosphate", 40, true),
        potash: text("Potash", 40, true),
      }),
    },
  },
  hubCall: {
    description: "The weekly market call. The date, the topic and the recording stay the call the desk publishes.",
    sections: {
      next: block("Next call", "The card for the coming call.", {
        badge: text("Badge", 40, true),
        host: text("Host line", 40, true, "{host} is the host's name."),
        hostFallback: text("Host when none is set", 40, true),
        minutes: text("Length", 40, true, "{count} is the number of minutes."),
        registerTitle: text("Register heading", 60, true),
        registerBody: text("Register line", 120),
      }),
      empty: block("When no call is scheduled", "Shown until the desk publishes the next call.", {
        title: text("Heading", 80, true),
        body: area("Text"),
        suggest: text("Suggest a topic", 40, true),
      }),
      side: block("Side column", "What happens on the call, later calls and recordings.", {
        happens: text("What happens heading", 60, true),
        points: lines("What happens, one line each"),
        later: text("Later calls", 40, true),
        laterSub: text("Later calls line", 40),
        recordings: text("Recordings heading", 40, true),
        recordingsEmpty: area("When there are no recordings"),
        opens: text("Opens in a new tab", 40, true),
      }),
      disclaimer: block("Disclaimer", "The line at the bottom of the page.", { body: area("Text") }),
    },
  },
  hubSignal: {
    description: "AQ Signal on the free plan. The windows and the empty states. The prices and the moves stay the desk's series.",
    sections: {
      window: block("Window", "The day switch and the as-of line.", {
        label: text("Switch label", 40, true),
        days: text("A window", 20, true, "{count} is the number of days."),
        asOf: text("Data as of", 40, true),
      }),
      stale: block("Old prices", "Shown when the latest price is more than two weeks old.", {
        body: area("Text. {days} is how old the prices are."),
        telex: text("Telex link", 20, true),
      }),
      empty: block("Empty state", "Shown before the desk has published prices.", {
        title: text("Heading", 80, true),
        body: area("Text"),
        button: text("Button", 60, true),
      }),
      card: block("A price card", "The words on a series card. The prices stay the series.", {
        low: text("Low", 20, true),
        high: text("High", 20, true),
        insufficient: area("When a window has too few prices. {days} is the window."),
      }),
      drivers: block("What drove it", "The list of flashes and notes beside the cards.", {
        title: text("Heading", 40, true),
        sub: text("Line under the heading", 120, false, "{days} and {date} are filled in."),
      }),
    },
  },
  hubAnalytics: {
    description: "The AQ Analytics module list. Which modules are open stays the member's plan. The module names stay Access and allowances.",
    sections: {
      cards: block("Module cards", "The badge and the link on each module.", {
        included: text("Included badge", 20, true),
        open: text("Open link", 20, true),
        locked: text("Locked link", 40, true),
      }),
    },
  },
  hubAqTelex: {
    description: "The full Telex wire. The flashes stay the desk's archive. These are the labels around the search.",
    sections: {
      search: block("Search", "The search above the wire.", {
        clear: text("Clear filters", 20, true),
        archive: text("When the archive has a first flash", 80, false, "{date} is that day."),
        archiveEmpty: text("When the archive is empty", 80),
        showing: text("Count line", 40, true),
        of: text("Of", 10, true),
        flash: text("One flash", 20, true),
        flashes: text("Several flashes", 20, true),
        matching: text("Matching filters", 40),
        none: text("Nothing matches", 60, true),
        latest: text("Latest filed", 40, true, "{date} is the time."),
      }),
      empty: block("Empty states", "Shown when the wire or the filter has nothing.", {
        quietTitle: text("Quiet wire heading", 80, true),
        quietBody: area("Quiet wire text"),
        filterTitle: text("No match heading", 80, true),
        wireTitle: text("Wire heading", 40, true),
        wireSub: text("Wire line", 60),
        more: text("Load more", 40, true, "{count} is how many more."),
        older: text("Older flashes", 60, false, "{count} is how many are left."),
      }),
    },
  },
  hubMarketData: {
    description: "Benchmark price series. The series, the charts and the downloads stay the desk's prices.",
    sections: {
      empty: block("Empty state", "Shown before the desk has published a series.", {
        title: text("Heading", 80, true),
        body: area("Text"),
      }),
    },
  },
  hubAnalyticsSignal: {
    description: "The longer AQ Signal windows. The series and the moves stay the desk's prices.",
    sections: {
      empty: block("Empty state", "Shown before the desk has published prices.", {
        title: text("Heading", 80, true),
        body: area("Text"),
      }),
      table: block("Comparison table", "The table under the cards.", {
        title: text("Heading", 60, true),
        sub: text("Line under the heading", 80),
      }),
    },
  },
  hubFreight: {
    description: "Freight analytics. The fixtures, the lanes and the commentary stay the desk's records.",
    sections: {
      lanes: block("Lane benchmarks", "The line shown before a freight series is published.", { waiting: area("Text") }),
      board: block("Open enquiries", "The fixtures table. The rows stay the desk's board.", {
        title: text("Heading", 40, true),
        one: text("One cargo", 40, true, "{count} is 1."),
        many: text("Several cargoes", 60, true, "{count} is the number."),
        empty: text("When the board is empty", 60),
      }),
      commentary: block("Desk commentary", "The panel beside the board. The commentary itself stays what the desk wrote.", {
        title: text("Heading", 40, true),
        sub: text("Line under the heading", 60),
        empty: area("When no commentary is published"),
      }),
      voyage: block("Freight calculator link", "The card at the bottom of the page.", {
        title: text("Heading", 60, true),
        body: area("Text"),
      }),
    },
  },
  hubSupply: {
    description: "Season balance sheets. The figures stay the desk's balances.",
    sections: {
      empty: block("Empty state", "Shown before a balance is published.", {
        title: text("Heading", 80, true),
        body: area("Text"),
      }),
      table: block("Balances", "The table of seasons.", {
        title: text("Heading", 40, true),
        sub: text("Line under the heading", 80),
      }),
      commentary: block("Desk commentary", "The panel under the table.", {
        title: text("Heading", 40, true),
        sub: text("Line under the heading", 80),
      }),
    },
  },
  hubBriefing: {
    description: "The weekly briefing. The issues stay the ones the desk publishes.",
    sections: {
      empty: block("Empty state", "Shown before the first issue.", {
        title: text("Heading", 80, true),
        body: area("Text"),
      }),
      catalogue: block("Back catalogue", "The list of earlier issues.", {
        title: text("Heading", 40, true),
        sub: text("Line under the heading", 80),
      }),
    },
  },
  hubAlerts: {
    description: "Price alerts and the weekly brief. The series, the thresholds and whether an alert has hit stay live.",
    sections: {
      latest: block("Latest prices", "The line above the alerts. {date} is the latest price date.", { label: text("Line", 60, true) }),
      brief: block("Brief preferences", "The products and the email switch. The product list stays the desk's groups.", {
        title: text("Heading", 40, true),
        sub: text("Line under the heading", 80),
      }),
    },
  },
  hubGuide: {
    description: "The in-app user guide. The chapters stay the guide. This is the search above them.",
    sections: {
      search: block("Search", "The box above the chapters.", {
        placeholder: text("Prompt", 60),
        label: text("Contents label", 40, true),
      }),
    },
  },
  hubTrades: {
    description: "The trades overview. The trades, payments and documents stay the member's account.",
    sections: {
      empty: block("Empty states", "Shown when the account or the current view has no trades.", {
        account: text("No trades on the account", 80, true),
        view: text("No trades in this view", 80, true),
      }),
      side: block("Side cards", "The cards beside the list.", {
        coming: text("Coming up", 40, true),
        updates: text("Latest updates", 40, true),
      }),
    },
  },
  hubTradeDocuments: {
    description: "The documents list. The files stay the ones the desk has sent.",
    sections: {
      empty: block("Empty states", "Shown when a filter or a trade has no documents.", {
        filters: text("No documents match", 80, true),
        trade: text("No document on a trade", 80, true),
      }),
      side: block("Side cards", "The cards beside a trade.", {
        payments: text("Payments", 40, true),
        updates: text("Latest updates", 40, true),
      }),
    },
  },
  hubMap: {
    description: "The intelligent map. The countries, voyages and prices stay the live feed. These are the filters and the panel headings on the overview.",
    sections: { filters, panels: block("Panels", "The headings on the overview. The figures stay the live feed.", {
      position: text("World position", 60, true),
      exports: text("World exports", 40, true),
      imports: text("World imports", 40, true),
      seaborne: text("Seaborne share", 40, true),
      tracked: text("Countries tracked", 40, true),
      balance: text("Trade balance", 40, true),
      now: text("Vessel-tracked heading", 60, true),
      globe: text("Globe heading", 60, true),
      reading: text("Reading the market", 40, true),
    }) },
  },
  hubReports: {
    description: "The urea overview. Same charts as the intelligent map. The figures stay the live feed.",
    sections: { filters, panels: block("Panels", "The headings on the overview. The figures stay the live feed.", {
      position: text("World position", 60, true),
      exports: text("World exports", 40, true),
      imports: text("World imports", 40, true),
      seaborne: text("Seaborne share", 40, true),
      tracked: text("Countries tracked", 40, true),
      balance: text("Trade balance", 40, true),
      now: text("Vessel-tracked heading", 60, true),
      globe: text("Globe heading", 60, true),
      reading: text("Reading the market", 40, true),
    }) },
  },
  hubFreightBoard: {
    description: "Freight on the analytics map. The cargoes, lineups and voyages stay the live feed.",
    sections: { filters, panels: block("Panels", "The headings on the freight page. The rows stay the live feed.", {
      position: text("Filtered position", 60, true),
      routes: text("Routes", 60, true),
      laycan: text("Laycan week", 40, true),
      vessels: text("Vessel size", 40, true),
      items: text("Freight items", 40, true),
      fixtures: text("Fixtures and rates", 40, true),
      argus: text("Argus freight", 60, true),
      lineups: text("Brazil line-ups", 60, true),
      routesEmpty: text("No routes", 80),
      itemsEmpty: text("No items", 80),
    }) },
  },
  hubMarket: {
    description: "The market tracker. Customs and vessel-tracked estimates stay the live feed.",
    sections: { filters, panels: block("Panels", "The headings on the tracker. The months and the tonnes stay the live feed.", {
      position: text("Import position", 80, true),
      pipeline: text("Inbound pipeline", 60, true),
      covered: text("No coverage heading", 80, true),
      coveredBody: area("No coverage text"),
      open: text("Open the covered tracker", 40, true),
    }) },
  },
  hubProducers: {
    description: "Export rankings. The countries and the tonnes stay the live feed.",
    sections: { filters, panels: block("Panels", "The headings on the exporter rankings.", {
      globe: text("Globe heading", 60, true),
      bubble: text("Volume chart", 80, true),
      table: text("Rankings table", 40, true),
      empty: text("No rows", 80),
    }) },
  },
  hubMarketAlerts: {
    description: "Import rankings. The countries and the tonnes stay the live feed.",
    sections: { filters, panels: block("Panels", "The headings on the importer rankings.", {
      globe: text("Globe heading", 60, true),
      bubble: text("Volume chart", 80, true),
      table: text("Rankings table", 40, true),
      empty: text("No rows", 80),
    }) },
  },
  hubPlansAccess: {
    description: "Licensed annual prices. Missing years stay blank. The series stay the licensed file.",
    sections: { filters, panels: block("Panels", "The headings on the price page.", {
      lines: text("Benchmark lines", 40, true),
      fob: text("FOB comparison", 40, true),
      cfr: text("CFR comparison", 40, true),
      spread: text("Spread", 40, true),
      argus: text("Argus assessments", 80, true),
      summary: text("Annual summary", 40, true),
      empty: text("No prices in this range", 160),
    }) },
  },
  hubProfile: {
    description: "The profile form and deleting the account. The saved details stay the member's account.",
    sections: {
      form: block("Profile form", "The fields and the save button.", {
        first: text("First name", 40, true),
        last: text("Last name", 40, true),
        email: text("Email", 40, true),
        line1: text("Address line 1", 40, true),
        line2: text("Address line 2", 40, true),
        city: text("City", 40, true),
        save: text("Save button", 40, true),
        saving: text("Save button while saving", 40, true),
      }),
      remove: block("Delete account", "The panel under the form.", {
        title: text("Heading", 40, true),
        body: area("Text"),
        confirm: text("Confirmation label", 80, true, "{email} is the member's address."),
        button: text("Delete button", 40, true),
      }),
    },
  },
  hubPassword: {
    description: "The password form.",
    sections: {
      form: block("Password form", "The two fields and the buttons.", {
        next: text("New password", 40, true),
        hint: text("Hint", 80),
        confirm: text("Confirm password", 40, true),
        show: text("Show passwords", 40, true),
        hide: text("Hide passwords", 40, true),
        update: text("Update button", 40, true),
        updating: text("Button while it updates", 40, true),
        cancel: text("Cancel", 20, true),
        saved: text("Saved confirmation", 40, true),
      }),
    },
  },
  hubBilling: {
    description: "Billing. The invoice, the payments and the subscription stay Stripe. These are the labels around them.",
    sections: {
      explain: block("How billing works", "The four notes at the top.", {
        invoiceTitle: text("Invoice heading", 40, true),
        invoiceBody: area("Invoice text"),
        payTitle: text("Payment heading", 40, true),
        payBody: area("Payment text"),
        cardTitle: text("Card heading", 40, true),
        cardBody: area("Card text"),
        vatTitle: text("Company heading", 40, true),
        vatBody: area("Company text"),
      }),
      plan: block("Plan card", "The buttons beside the current plan.", {
        change: text("Change plan", 40, true),
        see: text("See paid plans", 40, true),
      }),
      invoice: block("Subscription invoice", "The invoice panel.", {
        title: text("Heading", 40, true),
        sub: text("Line when there is no subscription", 60),
        none: text("No invoice heading", 60, true),
        free: text("Free plan heading", 60, true),
        disconnected: text("Not connected heading", 60, true),
      }),
      history: block("Billing history", "The payment list.", {
        title: text("Heading", 40, true),
        sub: text("Line under the heading", 80),
        empty: text("No payments heading", 40, true),
      }),
    },
  },
  hubUsage: {
    description: "Usage. The counts and the reset date stay the member's allowance. These are the labels.",
    sections: {
      plan: block("Plan button", "The link beside the plan.", {
        compare: text("Compare plans", 40, true),
        membership: text("View membership", 40, true),
      }),
      allowances: block("Monthly allowances", "The metered rows. {date} is the next reset.", {
        title: text("Heading", 40, true),
        sub: text("Line under the heading", 80),
        nitrogen: text("Nitrogen reports", 60, true),
        saved: text("Saved reports", 60, true),
        freight: text("Freight calculator", 60, true),
        netback: text("Netback", 60, true),
        aquibot: text("Aquibot", 60, true),
      }),
      included: block("Always included", "The rows that are never metered.", {
        title: text("Heading", 40, true),
        sub: text("Line under the heading", 40),
        telex: text("TELEX", 40, true),
        telexDetail: text("TELEX line", 80),
        view: text("AQ View", 40, true),
        viewDetail: text("AQ View line", 80),
        signal: text("AQ Signal", 40, true),
        signalDetail: text("AQ Signal line", 80),
        library: text("Library", 40, true),
        libraryDetail: text("Library line", 80),
        call: text("Weekly call", 40, true),
        callDetail: text("Weekly call line", 80),
      }),
    },
  },
  hubLegal: {
    description: "The legal page in the account. The documents themselves stay the published legal pages. The effective date is added after the introduction.",
    sections: {
      actions: block("Page actions", "The button beside the title.", { public: text("Public page", 40, true) }),
    },
  },
  hubVoyage: {
    description: "The voyage sample. The sample rows stay the sample. These are the column headings.",
    sections: {
      columns: block("Columns", "The headings on the sample table.", {
        lane: text("Lane", 20, true),
        vessel: text("Vessel", 20, true),
        rate: text("Rate", 20, true),
        change: text("Change", 20, true),
      }),
    },
  },
} as const;

const filterDefaults = {
  date: "Date range",
  region: "Region",
  allRegions: "All regions",
  countries: "Countries",
  allCountries: "All countries",
  search: "Search live country list…",
  none: "No countries match this search.",
  clear: "Clear",
  apply: "Apply countries",
  reset: "Reset",
  from: "From",
  to: "To",
  note: "Filters apply to compatible visible data. Fixed-source reference periods remain labelled; Aquibot captures this scope and the visible observations when you generate a brief.",
};

export function fill(text: string, tokens: Record<string, string | number>) {
  return Object.entries(tokens).reduce((value, [key, token]) => value.split(`{${key}}`).join(String(token)), text);
}

export const EXTRA_DEFAULTS = {
  hubAnalysis: {
    actions: { telex: "TELEX" },
    filters: { all: "All notes" },
    empty: {
      noneTitle: "No analysis published yet",
      noneBody: "The desk publishes analysis when a move needs explaining. Until then, the Telex carries the latest flashes.",
      noneButton: "Open the Telex",
      filteredTitle: "No {product} notes yet",
      filteredBody: "The desk has not written on this product recently. The rest of the feed is one click away.",
      filteredButton: "Show all notes",
    },
    card: { latest: "Latest note", read: "Read the note", author: "Aquifert Desk" },
  },
  hubTelex: {
    wire: { label: "Full AQ TELEX wire" },
    banner: {
      preliminary: "Preliminary market intel, filed as the desk hears it.",
      personal: "Filtered to the countries, tags and categories from your onboarding.",
      last: "Last flash {date} desk time.",
      lockedOne: "{count} flash is on a higher plan.",
      lockedMany: "{count} flashes are on a higher plan.",
      compare: "Compare plans",
    },
    filters: {
      all: "All products",
      searchLabel: "Search the Telex",
      searchPlaceholder: "Search headlines, tags and text, e.g. India tender",
      clear: "Clear search",
      save: "Save as my default",
      saved: "Your default",
      updating: "Updating the feed",
      match: "{matching} of {total} flashes match",
    },
    empty: {
      filterTitle: "No flashes match this filter",
      searchBody: "Nothing mentions \"{query}\" in {products}. Try a shorter word or widen the products.",
      quietBody: "The desk has not filed on these products recently. Widen the filter to see the rest of the feed.",
      showAll: "Show every flash",
      noneTitle: "The feed is quiet for now",
      noneBody: "The desk files flashes through the trading day. New ones appear here the moment they are published.",
      more: "Show older flashes ({count} more)",
    },
  },
  hubNitrogen: {
    allowance: {
      metered: "{used} of {limit} reports this month",
      open: "{used} reports this month",
      left: "{left} left · resets {date}",
      usedUp: "All used · resets {date}",
      unlimited: "Unlimited on your plan",
      link: "All allowances",
    },
    hero: {
      eyebrow: "Aquifert ONE Hub · AQ View Special Edition",
      title: "Your sourcing brief, written by the desk AI in the",
      accent: "AQ View",
      sub: "Six questions. The engine structures your answers against desk reference data and returns a confidential, branded intelligence brief with a market pulse, a position, a shipment plan and recommendations.",
      progress: "{count} of {total} answered",
    },
    destination: {
      step: "Section 1",
      title: "Destination & Products",
      sub: "Where the product should land, and what you buy.",
      country: "Destination country",
      countryPrompt: "Select a country",
      port: "Destination port",
      portWait: "Choose the country first to see its ports.",
      portHint: "Keep “Not sure yet” if you have not decided.",
      origin: "Preferred origin",
      originHint: "The desk quotes it alongside at least one alternative.",
      originPrompt: "Open to any origin",
      originSearch: "Search countries or regions…",
    },
    programme: {
      step: "Section 2",
      title: "Programme & Arrival",
      sub: "How much you buy a year, and when it should arrive.",
      tonnage: "Annual tonnage (MT)",
      tonnageExample: "e.g. 1,200",
      months: "Preferred arrival months",
      monthsHint: "Select every month that works for arrival. More months give the desk more room on price.",
      cargo: "Preferred cargo size (MT)",
      cargoHint: "Optional. One figure or a range. Used to size parcels.",
    },
    shipment: {
      step: "Section 3",
      title: "Shipment & Packing",
      sub: "How the cargo should be carried and presented.",
      type: "Shipment type",
      packing: "Packing",
      types: "Bulk\nBreak Bulk\nContainer",
      packingOptions: "Big Bags\n50kg\n25kg\nIn bulk",
    },
    actions: { generate: "Generate AI report", writing: "Writing your brief…", reset: "Clear every answer and start again", ready: "Your nitrogen brief is ready." },
    reports: {
      title: "Previous reports",
      emptyTitle: "No reports yet",
      emptyBody: "Your finished briefs appear here, ready to open, download as a PDF or send to the desk for a quote.",
      delete: "Delete",
      deleting: "Deleting…",
    },
    notes: {
      limit: "You have used all {limit} reports on your plan this month. Your allowance resets on {date}, or upgrade for more.",
      keep: "Your plan keeps your latest {keep}. The oldest makes way when you go over.",
      keepAll: "Every report you generate is kept.",
      disclaimer: "Briefs are indicative, built from your answers and desk reference data. Prices are not quotations, and nothing in a brief is an offer or a trading recommendation.",
    },
  },
  hubFreightCalc: {
    note: { body: "Designed for handymax, supra and panamax vessels on mainstream bulk fertiliser routes. For coaster, short-sea, or non-standard voyages, outputs will be unreliable and should not be used for commercial decisions." },
    bunker: { label: "VLSFO bunker" },
    voyage: { title: "— Voyage parameters", loadCountry: "Load country", loadPort: "Load port", dischargeCountry: "Discharge country", dischargePort: "Discharge port" },
    cargo: { title: "— Cargo parameters", type: "Cargo type", cargo: "Cargo (MT)", market: "Market", normal: "Normal", tight: "Tight (+10%)", oversupplied: "Oversupplied (-10%)" },
    costs: { title: "— Port costs (editable)", load: "Load port ($)", discharge: "Discharge port ($)", agency: "Agency ($)", extra: "Extra port days" },
    actions: { calculate: "Calculate", calculating: "Calculating…", recalculate: "Recalculate", share: "Share", copied: "Share link copied to clipboard.", ports: "Choose a load port and a discharge port from the list." },
    result: {
      empty: "Select load and discharge ports, set cargo parameters, and calculate to see the full voyage breakdown.",
      shared: "{load} to {discharge} is loaded from a shared link. Press Calculate to see the voyage breakdown.",
      stale: "The inputs changed since this estimate.",
      rate: "Estimated freight rate",
    },
  },
  hubNetback: {
    waiting: { title: "Awaiting pricing data" },
    import: { title: "— Import parameters", country: "Destination country", port: "Destination port", price: "On-farm / input price" },
    costs: { title: "— Cost parameters", packaging: "Packaging", basis: "Pricing basis", inland: "Additional inland / known cost — optional", duty: "Import duty", applied: "Trade costs applied (USD/MT)" },
    actions: { calculate: "Calculate", calculating: "Calculating…" },
    allowance: {
      limited: "{used} of {limit} calculated · {left} remaining · resets {date}",
      open: "{used} calculated · unlimited · resets {date}",
    },
  },
  hubTools: {
    tabs: { map: "World Map", calc: "Cost Calculator", how: "How It's Made", glossary: "Glossary" },
    layers: { ammonia: "NH₃ Terminals", urea: "Urea Exporters", phosphate: "Phosphate Producers", potash: "MOP / Potash Mines" },
  },
  hubCall: {
    next: {
      badge: "Next call",
      host: "Hosted by {host}",
      hostFallback: "the Aquifert desk",
      minutes: "{count} minutes",
      registerTitle: "Register for the call",
      registerBody: "Save your place in a few seconds. The registration page opens in a new tab.",
    },
    empty: {
      title: "Join the Weekly Market Call",
      body: "The desk walks through the fertiliser markets and freight every week, then takes your questions. Register and we email you the date and joining link.",
      suggest: "Suggest a topic to the desk",
    },
    side: {
      happens: "What happens on the call",
      points: "The desk walks through nitrogen, phosphate, potash and the freight picture.\nQuestions sent in advance are grouped and the most requested are answered live.\nOpen Q&A at the end for buyers, importers and traders.\nWhen a call is recorded, the recording appears on this page afterwards.",
      later: "Later calls",
      laterSub: "Register ahead",
      recordings: "Past call recordings",
      recordingsEmpty: "Recordings of past calls are posted here. Register for the next call to hear it live and ask the desk your question.",
      opens: "Opens in a new tab",
    },
    disclaimer: { body: "Calls share desk views for information only. Nothing said on a call is an offer, a price assessment or advice." },
  },
  hubSignal: {
    window: { label: "Signal window", days: "{count} days", asOf: "Data as of" },
    stale: { body: "These prices are {days} days old, older than the desk's usual weekly refresh. Treat the moves as a guide and check the Telex for anything since.", telex: "Telex" },
    empty: { title: "No price series to measure yet", body: "The desk loads benchmark prices weekly. Once they are in, every window fills in here with the start, current, change and range.", button: "Read the latest Telex instead" },
    card: { low: "Low", high: "High", insufficient: "Not enough prices in the last {days} days to measure a move. Try a longer window." },
    drivers: { title: "What drove it", sub: "Desk flashes and notes from the {days} days to {date}" },
  },
  hubAnalytics: { cards: { included: "Included", open: "Open", locked: "See what it covers" } },
  hubAqTelex: {
    search: {
      clear: "Clear",
      archive: "The archive runs back to {date}.",
      archiveEmpty: "The archive grows with every flash the desk files.",
      showing: "Showing",
      of: "of",
      flash: "flash",
      flashes: "flashes",
      matching: "matching your filters",
      none: "No flashes match these filters",
      latest: "Latest filed {date}",
    },
    empty: {
      quietTitle: "The wire is quiet for now",
      quietBody: "The desk publishes flashes through the trading day. New ones appear here the moment they are filed.",
      filterTitle: "Nothing matches these filters",
      wireTitle: "Desk wire",
      wireSub: "Newest first, grouped by day",
      more: "Load {count} more",
      older: "{count} older flashes in this view",
    },
  },
  hubMarketData: { empty: { title: "Price series arrive soon", body: "The desk is loading benchmark prices. Once published, each series appears here with its chart and a CSV download." } },
  hubAnalyticsSignal: {
    empty: { title: "Signals start with the first prices", body: "Once the desk publishes benchmark prices, every series gets 7 to 180-day windows with momentum and the drivers behind each move." },
    table: { title: "Every series, side by side", sub: "Select a column heading to sort" },
  },
  hubFreight: {
    lanes: { waiting: "Lane benchmarks appear here once the desk publishes a freight series. The fixtures and commentary below are live now." },
    board: { title: "Open freight enquiries", one: "{count} cargo on the board", many: "{count} cargoes on the board", empty: "Fixtures the desk is tracking" },
    commentary: { title: "Desk commentary", sub: "Freight and vessel supply", empty: "The desk's next freight commentary lands here with the weekly update." },
    voyage: { title: "Price a specific voyage", body: "The Freight Calculator works out a cargo's cost from the vessel, route and live bunker prices. Use it to check a quote against these benchmarks." },
  },
  hubSupply: {
    empty: { title: "Balance sheets arrive soon", body: "The desk is compiling season balances. Each product will show production, consumption, trade, stocks and the direction of travel." },
    table: { title: "Balances", sub: "Production, trade and stocks by season" },
    commentary: { title: "Desk commentary", sub: "What would change the balance" },
  },
  hubBriefing: {
    empty: { title: "The first issue is on its way", body: "The desk publishes The Briefing weekly. Each issue appears here the moment it goes out, with the full back catalogue below." },
    catalogue: { title: "Back catalogue", sub: "Every earlier issue, newest first" },
  },
  hubAlerts: {
    latest: { label: "Latest desk prices {date}" },
    brief: { title: "Brief preferences", sub: "The weekly brief from the desk, tuned to you" },
  },
  hubGuide: { search: { placeholder: "Search, e.g. FOB, limits, Telex", label: "Guide contents" } },
  hubTrades: { empty: { account: "No trades on your account yet.", view: "No trades in this view yet." }, side: { coming: "Coming up", updates: "Latest updates" } },
  hubTradeDocuments: { empty: { filters: "No documents match the current filters.", trade: "The desk has not sent a document on this trade yet." }, side: { payments: "Payments", updates: "Latest updates" } },
  hubMap: {
    filters: filterDefaults,
    panels: { position: "World position", exports: "World exports", imports: "World imports", seaborne: "Seaborne share", tracked: "Countries tracked", balance: "Trade balance", now: "Seaborne urea now · vessel-tracked", globe: "World net trade globe", reading: "Reading the market" },
  },
  hubReports: {
    filters: filterDefaults,
    panels: { position: "World position", exports: "World exports", imports: "World imports", seaborne: "Seaborne share", tracked: "Countries tracked", balance: "Trade balance", now: "Seaborne urea now · vessel-tracked", globe: "World net trade globe", reading: "Reading the market" },
  },
  hubFreightBoard: {
    filters: filterDefaults,
    panels: {
      position: "Filtered freight position",
      routes: "Port-to-port freight routes",
      laycan: "Laycan week",
      vessels: "Vessel size rows",
      items: "Urea freight items",
      fixtures: "Fixtures and rates",
      argus: "Argus urea freight assessments",
      lineups: "Argus Brazil import line-ups",
      routesEmpty: "No supplied freight items match these filters.",
      itemsEmpty: "No supplied freight observations match this stage and filter combination.",
    },
  },
  hubMarket: {
    filters: filterDefaults,
    panels: {
      position: "import position",
      pipeline: "Next 30 days · inbound pipeline",
      covered: "No tracker coverage",
      coveredBody: "Only Turkey (TUR) has supplied monthly customs data. Use /tracker/TUR or add a new tracker country as described in the README.",
      open: "Open Turkey tracker",
    },
  },
  hubProducers: {
    filters: filterDefaults,
    panels: { globe: "Export globe", bubble: "volume vs previous 3-year average", table: "Exporter rankings", empty: "No ranking rows match these filters." },
  },
  hubMarketAlerts: {
    filters: filterDefaults,
    panels: { globe: "Import globe", bubble: "volume vs previous 3-year average", table: "Importer rankings", empty: "No ranking rows match these filters." },
  },
  hubPlansAccess: {
    filters: filterDefaults,
    panels: { lines: "Main benchmark lines", fob: "FOB comparison", cfr: "CFR comparison", spread: "Med–Black Sea spread", argus: "Argus Nitrogen · daily and weekly assessments", summary: "Annual price summary", empty: "No supplied benchmark series match the selected date, region and country scope." },
  },
  hubProfile: {
    form: { first: "First name", last: "Last name", email: "Email", line1: "Address line 1", line2: "Address line 2 (optional)", city: "City", save: "Save profile", saving: "Saving…" },
    remove: {
      title: "Delete account",
      body: "This removes your login, profile, saved preferences and AQ Analytics or AQ Zero subscription. It cannot be undone. Trade records the desk must keep stay on file without your login.",
      confirm: "Type {email} to confirm",
      button: "Delete my account",
    },
  },
  hubPassword: {
    form: {
      next: "New password",
      hint: "Use at least 8 characters. A short phrase is easier to remember.",
      confirm: "Confirm new password",
      show: "Show passwords",
      hide: "Hide passwords",
      update: "Update password",
      updating: "Updating…",
      cancel: "Cancel",
      saved: "Password updated.",
    },
  },
  hubBilling: {
    explain: {
      invoiceTitle: "Invoiced by Stripe",
      invoiceBody: "AQ Analytics and AQ Zero are billed by Stripe. Each invoice is emailed, and the same invoice is listed here.",
      payTitle: "Ways to pay",
      payBody: "Pay by card on the Stripe checkout page. The membership opens as soon as the payment succeeds.",
      cardTitle: "Card details stay with Stripe",
      cardBody: "Aquifert never sees or stores the card number. Update the card from the billing portal.",
      vatTitle: "Company and VAT details",
      vatBody: "Tell billing your registered company name, address and VAT number and they appear on every invoice.",
    },
    plan: { change: "Change plan", see: "See paid plans" },
    invoice: { title: "Subscription invoice", sub: "AQ Analytics and AQ Zero", none: "No subscription invoice yet", free: "No subscription invoice", disconnected: "Invoices are not connected" },
    history: { title: "Billing history", sub: "Every invoice for AQ Analytics and AQ Zero", empty: "No payments yet" },
  },
  hubUsage: {
    plan: { compare: "Compare plans", membership: "View membership" },
    allowances: {
      title: "Monthly allowances",
      sub: "Used, limit and reset date. Next reset {date}.",
      nitrogen: "Nitrogen reports this month",
      saved: "Saved reports retained",
      freight: "Freight calculator runs",
      netback: "Netback calculations",
      aquibot: "Aquibot questions",
    },
    included: {
      title: "Always included",
      sub: "No meter, on every plan",
      telex: "TELEX",
      telexDetail: "Desk flashes for your plan tier",
      view: "AQ View",
      viewDetail: "What a move means for buyers",
      signal: "AQ Signal",
      signalDetail: "7 to 90-day price windows",
      library: "Library free reports",
      libraryDetail: "Weekly reports and research notes",
      call: "Weekly Market Call",
      callDetail: "A free 45-minute call with the desk",
    },
  },
  hubLegal: { actions: { public: "Public page" } },
  hubVoyage: { columns: { lane: "Lane", vessel: "Vessel", rate: "Rate", change: "Change" } },
};
