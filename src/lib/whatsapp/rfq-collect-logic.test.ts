import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  bindInboundToTrade,
  buyerPhaseFromStatus,
  buyerIsStartingFresh,
  buyerTurnBelongsToRfqAgent,
  intakeDecision,
  chooseTradeReply,
  deskHoldingReply,
  buyerAgentStaysQuiet,
  deskOwnsBuyerChat,
  enquiryAgentBody,
  routeBuyerWhatsApp,
  tradeAboutReply,
  tradeListReply,
  looksLikeProductGrade,
  rfqIntakeIsOpen,
  coerceRfqPhaseTurn,
  hasNewTradeIntent,
  isolateExtractToTrade,
  isCourtesyMessage,
  buyerEmailTurnText,
  isRfqRecapConfirm,
  isRfqRecapConfirmTurn,
  isRfqRecapMessage,
  openRecapText,
  recapForBuyerReply,
  parseRecapReplyKind,
  nextMissingRfqField,
  parseRfqRecap,
  productsDiffer,
  rfqCollectComplete,
  shouldNotifyTradeOpened,
  shouldStartNewRfq,
  shownSpecification,
  splitProductSpecification,
  threadSinceNewTrade,
  waitingIndicationReply,
} from "@/lib/whatsapp/rfq-collect-logic";

describe("buyerPhaseFromStatus", () => {
  it("parks RFQ intake after the Trade ID is issued", () => {
    assert.equal(buyerPhaseFromStatus("collecting"), "rfq");
    assert.equal(buyerPhaseFromStatus("open"), "waiting_indication");
    assert.equal(buyerPhaseFromStatus("rfq_sent"), "waiting_indication");
    assert.equal(buyerPhaseFromStatus("awaiting_desk"), "waiting_indication");
    assert.equal(buyerPhaseFromStatus("firm_interest"), "post_yes");
    assert.equal(deskOwnsBuyerChat("collecting"), false);
    assert.equal(deskOwnsBuyerChat("open"), true);
    assert.equal(deskOwnsBuyerChat("awaiting_desk"), true);
    assert.equal(deskOwnsBuyerChat("indication_sent"), true);
    assert.equal(deskOwnsBuyerChat("negotiating"), true);
    assert.equal(deskOwnsBuyerChat("firm_interest"), true);
    assert.equal(buyerIsStartingFresh("hi"), true);
    assert.equal(buyerIsStartingFresh("hello"), true);
    assert.equal(buyerIsStartingFresh("new order"), true);
    assert.equal(buyerIsStartingFresh("thanks"), false);
    assert.equal(buyerIsStartingFresh("can you do 390"), false);
    assert.equal(looksLikeProductGrade("Lenny 56"), true);
    assert.equal(looksLikeProductGrade("Dap3"), true);
    assert.equal(looksLikeProductGrade("urea"), true);
    assert.equal(looksLikeProductGrade("400"), false);
    assert.equal(looksLikeProductGrade("can you do 390"), false);
    assert.equal(looksLikeProductGrade("thanks"), false);
    const open = { new_intake_at: new Date().toISOString() };
    assert.equal(rfqIntakeIsOpen(open), true);
    assert.equal(buyerTurnBelongsToRfqAgent("Lenny 56", {}), true);
    assert.equal(buyerTurnBelongsToRfqAgent("400", open), true);
    assert.equal(buyerTurnBelongsToRfqAgent("400", {}), false);
    assert.equal(buyerTurnBelongsToRfqAgent("can you do 390", open), false);
    assert.equal(buyerTurnBelongsToRfqAgent("hi", { new_intake_at: "not-a-date" }), true);
  });

  it("keeps a new order open after the buyer names the product", () => {
    const started = intakeDecision({ text: "No I want to place a new order", deskOwns: true, extras: {} });
    assert.equal(started.continueNewOrder, true);
    assert.equal(started.openIntake, true);
    const open = { new_intake_at: new Date().toISOString() };
    assert.equal(intakeDecision({ text: "Urea", deskOwns: true, extras: open }).continueNewOrder, true);
    assert.equal(intakeDecision({ text: "Npk", deskOwns: true, extras: open }).continueNewOrder, true);
    assert.equal(intakeDecision({ text: "5000", deskOwns: true, extras: open }).continueNewOrder, true);
    assert.equal(intakeDecision({ text: "Urea", deskOwns: true, extras: {} }).continueNewOrder, false);
    assert.equal(intakeDecision({ text: "Hi", deskOwns: true, extras: {} }).continueNewOrder, false);
    assert.equal(intakeDecision({ text: "can you do 390", deskOwns: true, extras: open }).continueNewOrder, false);
  });
});

describe("routeBuyerWhatsApp", () => {
  const potash = {
    id: "121",
    code: "rfq#121",
    status: "awaiting_desk",
    product: "Potash",
    createdAt: "2026-12-01T00:00:00.000Z",
  };

  it("keeps a new order off the trade already with the desk", () => {
    const now = Date.parse("2026-12-13T19:00:00.000Z");
    const hello = routeBuyerWhatsApp({ text: "Hi", trades: [potash], intake: null, now });
    assert.equal(hello.route.kind, "desk");
    const thanks = routeBuyerWhatsApp({ text: "okay, thank you", trades: [potash], intake: null, now });
    assert.equal(thanks.route.kind, "desk");
    assert.equal(buyerAgentStaysQuiet("awaiting_desk"), true);
    assert.equal(buyerAgentStaysQuiet("firm_interest"), false);

    const started = routeBuyerWhatsApp({
      text: "No I want to place a new order",
      trades: [potash],
      intake: null,
      now,
      intakeId: "enq-urea",
    });
    assert.equal(started.route.kind, "enquiry");
    if (started.route.kind !== "enquiry") return;
    assert.equal(started.route.opening, true);
    assert.equal(started.route.intakeId, "enq-urea");
    assert.match(
      enquiryAgentBody({ text: "No I want to place a new order", opening: true, lines: started.route.lines }),
      /NEW TRADE/,
    );

    const urea = routeBuyerWhatsApp({ text: "Urea", trades: [potash], intake: started.nextIntake, now: now + 60_000 });
    assert.equal(urea.route.kind, "enquiry");
    if (urea.route.kind !== "enquiry") return;
    assert.equal(urea.route.opening, false);
    assert.equal(urea.route.intakeId, "enq-urea");
    assert.match(enquiryAgentBody({ text: "Urea", opening: false, lines: urea.route.lines }), /THIS ENQUIRY ONLY/);
    assert.doesNotMatch(enquiryAgentBody({ text: "Urea", opening: false, lines: urea.route.lines }), /NEW TRADE/);

    const again = routeBuyerWhatsApp({
      text: "I said I want to make a new order",
      trades: [potash],
      intake: urea.nextIntake,
      now: now + 120_000,
    });
    assert.equal(again.route.kind, "enquiry");
    if (again.route.kind === "enquiry") assert.equal(again.route.intakeId, "enq-urea");

    const npk = routeBuyerWhatsApp({ text: "Npk", trades: [potash], intake: again.nextIntake, now: now + 180_000 });
    assert.equal(npk.route.kind, "enquiry");
    if (npk.route.kind === "enquiry") assert.equal(npk.route.opening, false);

    const price = routeBuyerWhatsApp({ text: "can you do 390", trades: [potash], intake: npk.nextIntake, now: now + 240_000 });
    assert.equal(price.route.kind, "desk");
    assert.equal(price.nextIntake, null);
  });

  it("holds a collected order when they ask for another one", () => {
    const now = Date.parse("2026-12-14T00:00:00.000Z");
    const draft = {
      id: "enq-npk",
      openedAt: new Date(now - 60_000).toISOString(),
      lines: ["I need a new order", "Npk", "600mt", "High quality"],
    };
    const hello = routeBuyerWhatsApp({ text: "hi", trades: [potash], intake: draft, now });
    assert.equal(hello.route.kind, "enquiry");
    if (hello.route.kind === "enquiry") assert.equal(hello.route.intakeId, "enq-npk");

    const fresh = routeBuyerWhatsApp({ text: "i want a new order", trades: [potash], intake: draft, now: now + 60_000 });
    assert.equal(fresh.route.kind, "enquiry");
    if (fresh.route.kind !== "enquiry") return;
    assert.equal(fresh.route.opening, true);
    assert.notEqual(fresh.route.intakeId, "enq-npk");
    assert.equal(fresh.route.savedNote, "600 MT of NPK");
    assert.equal(fresh.nextParked?.[0]?.id, "enq-npk");
    const body = enquiryAgentBody({
      text: "i want a new order",
      opening: true,
      lines: fresh.route.lines,
      savedNote: fresh.route.savedNote,
    });
    assert.match(body, /SAVED DRAFT: 600 MT of NPK/);
    assert.match(body, /pick it up later/);
    assert.doesNotMatch(body, /THIS ENQUIRY ONLY/);
    assert.match(body, /which fertiliser/i);

    const next = routeBuyerWhatsApp({
      text: "Potash",
      trades: [potash],
      intake: fresh.nextIntake,
      parked: fresh.nextParked,
      now: now + 120_000,
    });
    if (next.route.kind === "enquiry") assert.equal(next.route.intakeId, fresh.route.intakeId);

    const back = routeBuyerWhatsApp({
      text: "continue the NPK order",
      trades: [potash],
      intake: next.nextIntake,
      parked: fresh.nextParked,
      now: now + 180_000,
    });
    assert.equal(back.route.kind, "enquiry");
    if (back.route.kind === "enquiry") {
      assert.equal(back.route.intakeId, "enq-npk");
      assert.equal(back.route.resumed, true);
    }
  });

  it("greets without pinning the hello to a trade", () => {
    const urea = {
      id: "124",
      code: "rfq#124",
      status: "open",
      product: "Urea",
      createdAt: "2026-12-13T18:00:00.000Z",
    };
    const hello = routeBuyerWhatsApp({ text: "Hi", trades: [potash, urea], intake: null });
    assert.equal(hello.route.kind, "desk");
    const fresh = routeBuyerWhatsApp({ text: "I want a new trade", trades: [potash, urea], intake: null });
    assert.equal(fresh.route.kind, "enquiry");
    if (fresh.route.kind === "enquiry") assert.equal(fresh.route.opening, true);
    const again = routeBuyerWhatsApp({ text: "No, I want to start a new one", trades: [potash, urea], intake: null });
    assert.equal(again.route.kind, "enquiry");
    const order = routeBuyerWhatsApp({ text: "I would like to make an order", trades: [potash, urea], intake: null });
    assert.equal(order.route.kind, "enquiry");
    const buy = routeBuyerWhatsApp({ text: "I want to buy fertiliser", trades: [potash, urea], intake: null });
    assert.equal(buy.route.kind, "enquiry");
    assert.equal(routeBuyerWhatsApp({ text: "Buy fertiliser", trades: [potash, urea], intake: null }).route.kind, "enquiry");
    assert.equal(routeBuyerWhatsApp({ text: "I need to order fertiliser", trades: [potash, urea], intake: null }).route.kind, "enquiry");
    if (buy.route.kind === "enquiry") {
      assert.doesNotMatch(enquiryAgentBody({ text: "I want to buy fertiliser", opening: true, lines: buy.route.lines }), /already named/);
    }
    const stuck = routeBuyerWhatsApp({ text: "Why are you repeating the questions", trades: [potash, urea], intake: null });
    assert.equal(stuck.route.kind, "desk");
    const vague = routeBuyerWhatsApp({ text: "can you do 390", trades: [potash, urea], intake: null });
    assert.equal(vague.route.kind, "desk");
    const named = routeBuyerWhatsApp({ text: "can you do 390 on RFQ#121", trades: [potash, urea], intake: null });
    assert.equal(named.route.kind, "desk");
  });

  it("lists active trades and answers a question about one", () => {
    const potashFull = { ...potash, quantityMt: 400, destination: "Delhi", buyerPrice: 1200 };
    const urea = {
      id: "124",
      code: "rfq#124",
      status: "indication_sent",
      product: "Urea",
      quantityMt: 5000,
      destination: "Lagos",
      buyerPrice: 450,
      createdAt: "2026-12-13T18:00:00.000Z",
    };
    const listed = routeBuyerWhatsApp({ text: "can you list out all my active trades", trades: [potashFull, urea], intake: null });
    assert.equal(listed.route.kind, "desk");
    const about = routeBuyerWhatsApp({ text: "what's the status of RFQ#121", trades: [potashFull, urea], intake: null });
    assert.equal(about.route.kind, "desk");
    const priced = routeBuyerWhatsApp({ text: "what is the indication on the urea", trades: [potashFull, urea], intake: null });
    assert.equal(priced.route.kind, "desk");
    const handed = { ...urea, status: "firm_offer_sent" };
    const listedLater = routeBuyerWhatsApp({ text: "can you list out all my active trades", trades: [handed], intake: null });
    assert.equal(listedLater.route.kind, "list");
    if (listedLater.route.kind === "list") {
      const reply = tradeListReply(listedLater.route.trades);
      assert.match(reply, /RFQ#124/);
      assert.match(reply, /Urea/);
    }
    const aboutLater = routeBuyerWhatsApp({ text: "what's the status of RFQ#124", trades: [handed], intake: null });
    assert.equal(aboutLater.route.kind, "about");
    if (aboutLater.route.kind === "about") assert.match(tradeAboutReply(aboutLater.route.trade), /RFQ#124/);
    const none = routeBuyerWhatsApp({ text: "my active trades", trades: [], intake: null });
    assert.equal(none.route.kind, "list");
    const many = Array.from({ length: 8 }, (_, index) => ({
      id: String(index),
      code: `rfq#${200 + index}`,
      status: "awaiting_desk",
      product: `Grade ${index}`,
      createdAt: new Date(Date.parse("2026-12-01T00:00:00.000Z") + index * 86_400_000).toISOString(),
    }));
    const book = tradeListReply(many);
    assert.match(book, /8 active trades/);
    assert.doesNotMatch(book, /RFQ#200/);
    assert.ok(book.length < 1400);
    const draft = {
      id: "enq-open",
      openedAt: new Date().toISOString(),
      lines: ["I need a new order"],
    };
    const during = routeBuyerWhatsApp({ text: "Do you know if I have existing trades", trades: [potashFull, urea], intake: draft });
    assert.equal(during.route.kind, "enquiry");
    if (during.route.kind === "enquiry") {
      assert.match(during.route.tradeBrief || "", /active trades/);
      assert.match(
        enquiryAgentBody({ text: "Do you know if I have existing trades", opening: false, lines: during.route.lines, tradeBrief: during.route.tradeBrief }),
        /BUYER TRADES/,
      );
    }
    if (none.route.kind === "list") assert.match(tradeListReply(none.route.trades), /no active trades/);
  });
});

describe("isCourtesyMessage", () => {
  it("treats thanks and okay as courtesy, not a product", () => {
    assert.equal(isCourtesyMessage("Okay Thanks"), true);
    assert.equal(isCourtesyMessage("thanks"), true);
    assert.equal(isCourtesyMessage("ok"), true);
    assert.equal(isCourtesyMessage("Noni44"), false);
    assert.equal(isCourtesyMessage("Need a new order"), false);
  });
});

describe("bindInboundToTrade", () => {
  it("keeps Okay Thanks on the live Trade ID after fan-out", () => {
    const bind = bindInboundToTrade({
      text: "Okay Thanks",
      latestStatus: "rfq_sent",
      latestProduct: "Noni44",
    });
    assert.equal(bind.kind, "courtesy");
    assert.equal(bind.startNew, false);
    assert.equal(bind.phase, "waiting_indication");
    assert.match(waitingIndicationReply("rfq#092", "Noni44"), /RFQ#092/);
    assert.match(deskHoldingReply({ code: "rfq#123", product: "Potash", status: "firm_offer_sent" }), /firm offer/);
    assert.match(deskHoldingReply({ code: "rfq#123", status: "awaiting_desk" }), /come back to you shortly/);
  });

  it("starts a new collecting RFQ only for a different product or new-order phrase", () => {
    assert.equal(
      bindInboundToTrade({
        text: "Need a new order",
        latestStatus: "rfq_sent",
        latestProduct: "Noni44",
      }).startNew,
      true,
    );
    assert.equal(
      bindInboundToTrade({
        text: "DAP",
        latestStatus: "firm_interest",
        latestProduct: "Noni44",
      }).startNew,
      true,
    );
    assert.equal(
      bindInboundToTrade({
        text: "Okay Thanks",
        latestStatus: "rfq_sent",
        latestProduct: "Noni44",
        geminiKind: "new_trade",
      }).startNew,
      false,
    );
  });

  it("does not let Gemini call a product name courtesy", () => {
    const bind = bindInboundToTrade({
      text: "Merlin Fert",
      latestStatus: "rfq_sent",
      latestProduct: "Noni44",
      geminiKind: "courtesy",
    });
    assert.equal(bind.startNew, true);
    assert.equal(bind.kind, "new_trade");
  });

  it("keeps origin preference on the firm-offer thread", () => {
    const bind = bindInboundToTrade({
      text: "Any origin is good",
      latestStatus: "firm_interest",
      latestProduct: "Noxide M",
      lastAgent: "Any origin preference, or origins you cannot take?",
    });
    assert.equal(bind.startNew, false);
    assert.equal(bind.phase, "post_yes");
  });

  it("starts a new collecting RFQ when they ask for a new request on a leftover draft", () => {
    assert.equal(
      bindInboundToTrade({
        text: "i need a new request",
        latestStatus: "collecting",
        latestProduct: "Dwell",
      }).startNew,
      true,
    );
  });

  it("lets Gemini mark a real new trade when the line is not courtesy", () => {
    const bind = bindInboundToTrade({
      text: "can we look at DAP as well",
      latestStatus: "rfq_sent",
      latestProduct: "Noni44",
      geminiKind: "new_trade",
    });
    assert.equal(bind.startNew, true);
    assert.equal(bind.kind, "new_trade");
  });
});

describe("hasNewTradeIntent", () => {
  it("reads a new-request phrase on this turn or a recent inbound", () => {
    assert.equal(hasNewTradeIntent("i need a new request"), true);
    assert.equal(hasNewTradeIntent("Uranium XL", ["i need a new request"]), true);
    assert.equal(hasNewTradeIntent("CAD", ["origin preferences or SGS"]), false);
  });
});

describe("shouldStartNewRfq", () => {
  it("opens a new collecting RFQ for an existing live buyer once they ask for a new request", () => {
    assert.equal(
      shouldStartNewRfq({
        text: "i need a new request",
        latestStatus: "firm_interest",
      }),
      true,
    );
    assert.equal(
      shouldStartNewRfq({
        text: "Uranium XL",
        recentInbound: ["i need a new request"],
        latestStatus: "firm_interest",
        requestedPhase: "rfq",
      }),
      true,
    );
  });

  it("does not start another RFQ while the current one is still collecting", () => {
    assert.equal(
      shouldStartNewRfq({
        text: "Uranium XL",
        recentInbound: ["i need a new request"],
        latestStatus: "collecting",
        latestProduct: "Dwell",
      }),
      false,
    );
    assert.equal(
      shouldStartNewRfq({
        text: "Lagos",
        latestStatus: "collecting",
        latestProduct: "Dwell",
        requestedPhase: "rfq",
      }),
      false,
    );
  });

  it("does not start a new RFQ for the first enquiry", () => {
    assert.equal(shouldStartNewRfq({ text: "Urea", latestStatus: "" }), false);
  });

  it("does not start a new RFQ because receive passed phase rfq", () => {
    assert.equal(
      shouldStartNewRfq({
        text: "Okay Thanks",
        latestStatus: "rfq_sent",
        latestProduct: "Noni44",
        requestedPhase: "rfq",
      }),
      false,
    );
  });

  it("starts a new trade when the product is not the live one", () => {
    assert.equal(
      shouldStartNewRfq({
        text: "DAP",
        latestStatus: "firm_interest",
        latestProduct: "Cursor IV",
      }),
      true,
    );
    assert.equal(productsDiffer("Uranium XL", "Cursor IV"), true);
    assert.equal(productsDiffer("Cursor IV", "Cursor IV 46%"), false);
  });
});

describe("splitProductSpecification", () => {
  it("moves a grade off the product name and into specification", () => {
    assert.deepEqual(splitProductSpecification("Urea 46% granular", ""), { product: "Urea", specification: "46% granular" });
    assert.deepEqual(splitProductSpecification("DAP 18-46-0", ""), { product: "DAP", specification: "18-46-0" });
    assert.deepEqual(splitProductSpecification("Urea", "prilled"), { product: "Urea", specification: "prilled" });
  });
});

describe("shownSpecification", () => {
  it("writes the product and grade with a space", () => {
    assert.equal(shownSpecification("NPK", "8-12-20"), "NPK 8-12-20");
    assert.equal(shownSpecification("NPK", "NPK - 8-12-20"), "NPK 8-12-20");
    assert.equal(shownSpecification("NPK", "NPK 8-12-20"), "NPK 8-12-20");
    assert.equal(shownSpecification("Urea", "prilled"), "Urea prilled");
  });
});

describe("isolateExtractToTrade", () => {
  it("does not copy Delhi CIF CAD from another trade onto Uranium XL", () => {
    const isolated = isolateExtractToTrade(
      {
        product: "Uranium XL",
        quantity_mt: "400",
        destination: "Delhi",
        discharge_port: "Delhi",
        incoterm_pref: "CIF",
        payment_pref: "CAD",
        inspection: "SGS",
      },
      ["i need a new request", "Uranium XL", "400MT, and SGS"],
      "400MT, and SGS",
    );
    assert.equal(isolated?.product, "Uranium XL");
    assert.equal(isolated?.quantity_mt, "400");
    assert.equal(isolated?.inspection, "SGS");
    assert.equal(isolated?.destination, undefined);
    assert.equal(isolated?.incoterm_pref, undefined);
    assert.equal(isolated?.payment_pref, undefined);
  });
});

describe("threadSinceNewTrade", () => {
  it("drops the previous deal once they ask for a new request", () => {
    const thread = [
      { direction: "out", body: "Reply YES to confirm firm interest" },
      { direction: "in", body: "YES" },
      { direction: "out", body: "How would you like to pay" },
      { direction: "in", body: "i need a new request" },
      { direction: "out", body: "What product and quantity" },
    ];
    assert.deepEqual(
      threadSinceNewTrade(thread, "Uranium XL").map((row) => row.body),
      ["i need a new request", "What product and quantity"],
    );
    assert.deepEqual(threadSinceNewTrade(thread, "i need a new request"), []);
  });
});

describe("coerceRfqPhaseTurn", () => {
  it("keeps a new order on RFQ collect instead of a firm offer", () => {
    const jumped = coerceRfqPhaseTurn({
      route: "firm_offer_ready",
      reply: "Thanks — I’ll send the firm offer now for you to review.",
      extract: { product: "Uranium XL", quantity_mt: "400" },
      text: "no, proceed to prepare firm offer",
    });
    assert.equal(jumped.route, "rfq_collect");
    assert.match(jumped.reply, /packed/i);
    assert.doesNotMatch(jumped.reply, /firm offer/i);
  });

  it("does not confirm to suppliers until the recap is complete and the buyer says yes", () => {
    const early = coerceRfqPhaseTurn({
      route: "rfq_ready",
      reply: "Thank you for confirming",
      extract: { product: "Uranium XL", quantity_mt: "400" },
      text: "400MT, and SGS",
    });
    assert.equal(early.route, "rfq_collect");
    assert.equal(rfqCollectComplete({ product: "Uranium XL", quantity_mt: "400" }), false);
    assert.equal(nextMissingRfqField({ product: "Uranium XL", quantity_mt: "400" })?.key, "packing");

    const recap = coerceRfqPhaseTurn({
      route: "rfq_collect",
      reply: "Noted",
      extract: {
        product: "Uranium XL",
        quantity_mt: "400",
        packing: "50kg bags",
        incoterm_pref: "CIF",
        discharge_port: "Delhi",
        timing_notes: "January",
      },
      text: "50kg bags, CIF Delhi, January",
    });
    assert.equal(recap.route, "rfq_collect");
    assert.match(recap.reply, /Please confirm if the following details are correct/i);

    const confirmed = coerceRfqPhaseTurn({
      route: "commercial_collect",
      reply: "Noted — packing stays bulk, as on the enquiry. How would you like to pay — LC at sight, SBLC, CAD, or TT?",
      extract: recap.extract,
      text: "Yes correct",
    });
    assert.equal(confirmed.route, "rfq_ready");
  });
});

describe("RFQ recap confirm", () => {
  const recap = [
    "Please confirm if the details for this enquiry are correct:",
    "• Product: Grannular VI",
    "• Quantity: 700 MT",
    "• Packing: Bulk",
    "• Incoterms/Port: FOB",
    "• Shipping: 4-week window",
  ].join("\n");

  it("reads the recap and treats yes as confirm, not payment", () => {
    const parsed = parseRfqRecap(recap);
    assert.equal(parsed.product, "Grannular VI");
    assert.equal(parsed.quantity_mt, "700");
    assert.equal(parsed.packing, "Bulk");
    assert.equal(parsed.incoterm_pref, "FOB");
    assert.equal(parsed.timing_notes, "4-week window");
    assert.equal(parseRfqRecap("• Packing: jumbo pack\n• Shipping window: 4 weeks").packing, "jumbo pack");
    assert.equal(parseRfqRecap("• Packing: jumbo pack\n• Shipping window: 4 weeks").timing_notes, "4 weeks");
    assert.equal(
      isRfqRecapConfirmTurn(
        [
          { direction: "in", body: "4weeks" },
          { direction: "out", body: recap },
        ],
        "yes",
      ),
      true,
    );
    assert.equal(isRfqRecapConfirm("Yes correct"), true);
    assert.equal(isRfqRecapConfirm("yes that's correct"), true);
    assert.equal(isRfqRecapConfirm("Yes, this is correct."), true);
    assert.equal(isRfqRecapConfirm("this is correct"), true);
    assert.equal(
      isRfqRecapConfirmTurn(
        [
          { direction: "out", body: recap },
        ],
        "Yes correct",
      ),
      true,
    );
    assert.equal(isRfqRecapConfirm("yes I need a new request"), false);
    assert.equal(isRfqRecapConfirm("good to go"), true);
    assert.equal(parseRecapReplyKind("confirm"), "confirm");
    assert.equal(parseRecapReplyKind("yes"), "confirm");
    assert.equal(
      isRfqRecapConfirmTurn([{ direction: "out", body: recap }], "let's do it", "confirm"),
      true,
    );
    assert.equal(
      isRfqRecapConfirmTurn([{ direction: "out", body: recap }], "let's do it"),
      false,
    );
    assert.equal(isRfqRecapConfirm("let's do it", "change"), false);
    const millie = [
      "Thank you. To recap your enquiry:",
      "• Product: Millie IV (High spec)",
      "• Quantity: 300 MT",
      "• Packing: 50kg bags",
      "• Incoterms / Port: CIF Delhi, India",
      "• Shipping: Within 2 weeks",
      "Please confirm if this is correct.",
    ].join("\n");
    assert.equal(isRfqRecapMessage(millie), true);
    assert.equal(isRfqRecapConfirmTurn([{ direction: "out", body: millie }], "Yes correct"), true);
    assert.equal(isRfqRecapMessage("Please confirm so we can prepare the firm offer:\nPacking: bulk"), false);
  });

  it("keeps a confirmation on the recap after a wrong product question", () => {
    const emailRecap = [
      "Dear Daniel,",
      "",
      "Please confirm if the following details are correct:",
      "Product: NPK 8-12-20",
      "Quantity: 6,000 MT",
      "Packing: 50 kg bags",
      "Incoterm: CFR Lagos",
      "Shipping: March 2027",
      "",
      "Kind regards,",
      "Aquifert",
    ].join("\n");
    const quoted = [
      "Yes, this is correct.",
      "",
      "On Thu, Dec 24, 2026 at 11:00 AM Aquifert <noreply@aquifert.com> wrote:",
      "",
      "> Dear Daniel,",
      "> Please confirm if the following details are correct:",
      "> Product: NPK 8-12-20",
    ].join("\n");
    const thread = [
      { direction: "out", body: emailRecap },
      { direction: "out", body: "Dear Daniel,\n\nHi Daniel — what fertiliser are you looking to cover?\n\nKind regards,\nAquifert" },
    ];
    assert.equal(buyerEmailTurnText(quoted), "Yes, this is correct.");
    assert.equal(isRfqRecapMessage(emailRecap), true);
    assert.equal(openRecapText(thread), emailRecap);
    assert.equal(recapForBuyerReply(thread, "Yes, this is correct."), emailRecap);
    assert.equal(isRfqRecapConfirmTurn(thread, "Yes, this is correct."), true);
    assert.equal(parseRfqRecap(emailRecap).product, "NPK 8-12-20");
    assert.equal(parseRfqRecap(emailRecap).quantity_mt, "6000");
    assert.equal(parseRfqRecap(emailRecap).discharge_port, "Lagos");
  });
});

describe("shouldNotifyTradeOpened", () => {
  it("sends one intent mail when the product is first named, not on later turns", () => {
    assert.equal(shouldNotifyTradeOpened("", "Dwell"), true);
    assert.equal(shouldNotifyTradeOpened("Dwell", "Dwell"), false);
    assert.equal(shouldNotifyTradeOpened("Dwell", "Uranium XL"), true);
    assert.equal(shouldNotifyTradeOpened("", "Dwell", true), false);
    assert.equal(shouldNotifyTradeOpened("", ""), false);
  });
});
