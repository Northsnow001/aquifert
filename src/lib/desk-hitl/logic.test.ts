import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { DeskOffer } from "@/lib/desk-hitl/types";
import { agreedPriceFromThread, applyBuyerTermAnswer, buyerIsOpeningAnotherTrade, buyerUnitPrice, classifyBuyerReply, deskGreetingReply, deskPhase, draftProductFrom, editedIndicationPrice, emptyExecution, finalConfirmationText, firmOfferNextAsk, firmOfferPackingAsk, hideBuyerPriceFromSupplier, inboundAgentEvent, indicationOffer, indicationWhatsApp, isPlainRefusal, isTradeForkAsk, knownFirmTermsFromThread, lockedInboundDecision, looksLikeCounter, looksLikeNewRfq, looksLikeNewSupply, mentionsLockedRequest, millFirmOfferWeChat, nextFirmAsk, offerIsLocked, parseBuyerEmailReply, parseFollowUpIntent, parseReplyIntent, parseShortlistBody, parseTradeForkChoice, recommendedOffer, remapSelectedOffer, retireQueuedIndicationAsks, rfqKey, routeWhatsAppToDeal, seedFirmExecution, shouldTakeLocked, tradeForkQuestion } from "@/lib/desk-hitl/logic";
import type { DeskDeal } from "@/lib/desk-hitl/types";

describe("buyerUnitPrice", () => {
  it("applies margin on the supplier unit", () => {
    assert.equal(buyerUnitPrice(400, 8), 432);
    assert.equal(buyerUnitPrice(100.5, 10), 110.55);
  });
});

describe("classifyBuyerReply", () => {
  it("treats short yes/agree as firm interest", () => {
    assert.equal(classifyBuyerReply("YES"), "agree");
    assert.equal(classifyBuyerReply("Yes please"), "agree");
    assert.equal(classifyBuyerReply("ok, we agree"), "agree");
    assert.equal(classifyBuyerReply("confirmed"), "agree");
  });

  it("keeps counters in negotiation", () => {
    assert.equal(classifyBuyerReply("yes but too high"), "negotiate");
    assert.equal(classifyBuyerReply("can you reduce to 410"), "negotiate");
    assert.equal(classifyBuyerReply("what is the load port?"), "negotiate");
  });

  it("does not treat onboarding or RFQ chat as a desk reply", () => {
    assert.equal(classifyBuyerReply("Kaytoba49@gmail.com\nCountry is Nigeria"), "chat");
    assert.equal(classifyBuyerReply("Hi"), "chat");
    assert.equal(classifyBuyerReply("500 MT urea CFR Lagos"), "chat");
    assert.equal(classifyBuyerReply("NeoGuard"), "chat");
    assert.equal(isPlainRefusal("No"), true);
    assert.equal(isPlainRefusal("no thanks"), true);
    assert.equal(isPlainRefusal("no but too high"), false);
    assert.equal(isPlainRefusal("can you do 480"), false);
    assert.equal(looksLikeCounter("can you do 480"), true);
    assert.equal(looksLikeCounter("500 MT urea CFR Lagos"), false);
    assert.equal(
      agreedPriceFromThread({
        quantityMt: 4000,
        messages: [
          { from: "buyer", text: "Too expensive" },
          { from: "desk", text: "how much do you plan" },
          { from: "buyer", text: "400" },
          { from: "desk", text: "Okay that's fine" },
        ],
      }),
      400,
    );
    assert.equal(agreedPriceFromThread({ quantityMt: 4000, messages: [{ from: "buyer", text: "4000" }] }), null);
  });
});

describe("looksLikeNewRfq", () => {
  it("treats hello and a different product as a new enquiry", () => {
    assert.equal(looksLikeNewRfq("hello"), true);
    assert.equal(looksLikeNewRfq("SplashFert", "Normal Alkaline"), true);
    assert.equal(looksLikeNewRfq("new order"), true);
    assert.equal(looksLikeNewRfq("another product"), true);
  });

  it("keeps packing and payment answers on the current deal", () => {
    assert.equal(looksLikeNewRfq("25kg bags"), false);
    assert.equal(looksLikeNewRfq("ok send it"), false);
    assert.equal(looksLikeNewRfq("China origin, SGS"), false);
    assert.equal(looksLikeNewRfq("BL 60"), false);
    assert.equal(looksLikeNewRfq("CAD"), false);
    assert.equal(looksLikeNewRfq("TT 30 days"), false);
    assert.equal(looksLikeNewRfq("Normal Alkaline", "Normal Alkaline"), false);
    assert.equal(looksLikeNewRfq("india", "GoldenFert"), false);
    assert.equal(looksLikeNewRfq("India", "GoldenFert"), false);
    assert.equal(looksLikeNewRfq("lagos", "GoldenFert"), false);
    assert.equal(looksLikeNewRfq("jumbo bags", "GoldenFert"), false);
  });
});

describe("locked request", () => {
  it("locks a sent firm offer and a sent proforma", () => {
    assert.equal(offerIsLocked({ firmOffer: { status: "sent" }, pi: null }), true);
    assert.equal(offerIsLocked({ firmOffer: null, pi: { status: "sent" } }), true);
    assert.equal(offerIsLocked({ firmOffer: { status: "review" }, pi: null }), false);
  });

  it("treats a different product or 'new supply' as a new request", () => {
    assert.equal(looksLikeNewSupply("Corkage Fert", "Normal Alkaline"), true);
    assert.equal(looksLikeNewSupply("need a new supply", "Normal Alkaline"), true);
    assert.equal(looksLikeNewSupply("600 Apapa port", "Normal Alkaline"), false);
    assert.equal(looksLikeNewSupply("hello", "Normal Alkaline"), false);
    assert.equal(looksLikeNewSupply("Normal Alkaline", "Normal Alkaline"), false);
  });

  it("keeps a quantity on the draft, and a proforma mention leaves it", () => {
    assert.equal(mentionsLockedRequest("where is the PI", "rfq#027"), true);
    assert.equal(mentionsLockedRequest("600 Apapa port", "rfq#027"), false);
    assert.deepEqual(
      lockedInboundDecision({ text: "Corkage Fert", product: "Normal Alkaline", requestId: "rfq#027", draft: null, piSent: true }),
      { take: "new_supply", phase: "rfq", product: "Corkage Fert" },
    );
    assert.equal(draftProductFrom("600 Apapa port", "Corkage Fert"), "Corkage Fert");
    assert.deepEqual(
      lockedInboundDecision({ text: "600 Apapa port", product: "Normal Alkaline", requestId: "rfq#027", draft: "Corkage Fert", piSent: true }),
      { take: "new_supply", phase: "rfq", product: "Corkage Fert" },
    );
    assert.deepEqual(
      lockedInboundDecision({ text: "600 Apapa port", product: "Normal Alkaline", requestId: "rfq#027", draft: null, piSent: true }),
      { take: "follow_up", phase: "pi_sent", product: "" },
    );
    assert.deepEqual(
      lockedInboundDecision({ text: "the invoice", product: "Normal Alkaline", requestId: "rfq#027", draft: "Corkage Fert", piSent: true }),
      { take: "follow_up", phase: "pi_sent", product: "Corkage Fert" },
    );
    assert.deepEqual(
      lockedInboundDecision({
        text: "no, proceed to prepare firm offer",
        product: "Cursor IV",
        requestId: "rfq#081",
        draft: "Uranium XL",
        piSent: false,
      }),
      { take: "new_supply", phase: "rfq", product: "Uranium XL" },
    );
  });

  it("gives a YES on an open indication to that indication, not the old proforma", () => {
    assert.equal(
      shouldTakeLocked({ hasOpenIndication: true, collectingTerms: false, acceptingFirmOffer: false, namesDocument: false }),
      false,
    );
    assert.equal(
      shouldTakeLocked({ hasOpenIndication: false, collectingTerms: true, acceptingFirmOffer: false, namesDocument: false }),
      false,
    );
    assert.equal(
      shouldTakeLocked({ hasOpenIndication: true, collectingTerms: false, acceptingFirmOffer: false, namesDocument: true }),
      true,
    );
    assert.equal(
      shouldTakeLocked({ hasOpenIndication: false, collectingTerms: false, acceptingFirmOffer: false, namesDocument: false }),
      true,
    );
  });
});

describe("deskPhase", () => {
  it("maps inbound event to the buyer-desk prompt phase", () => {
    assert.equal(deskPhase({ event: "chat" }), "rfq");
    assert.equal(deskPhase({ event: "firm_interest", collectingTerms: true }), "post_yes");
    assert.equal(deskPhase({ event: "chat", firmOfferStatus: "sent" }), "offer_review");
    assert.equal(deskPhase({ event: "chat", piStatus: "sent" }), "pi_sent");
  });
});

describe("parseFollowUpIntent", () => {
  it("keeps packing answers on firm_order", () => {
    assert.equal(parseFollowUpIntent('{"intent":"firm_order"}'), "firm_order");
    assert.equal(parseFollowUpIntent('{"intent":"chat"}'), "chat");
  });
});

describe("parseReplyIntent", () => {
  it("maps Gemini JSON to desk kinds", () => {
    assert.equal(parseReplyIntent('{"intent":"agree"}'), "agree");
    assert.equal(parseReplyIntent('{"intent":"go ahead"}'), null);
    assert.equal(parseReplyIntent('{"intent":"negotiate"}'), "negotiate");
  });
});

describe("parseShortlistBody", () => {
  it("keeps every priced offer and shortlists the first three", () => {
    const parsed = parseShortlistBody({
      requestId: "REQ-9",
      product: "Urea 46",
      quantityMt: "500",
      destination: "Lagos",
      phone: "+234 801 000 0000",
      offers: [
        { supplier: "A", unitPrice: 400, currency: "USD", openid: "ovOFi3E3kW8qc8PI_FlNLxwBfOuk" },
        { supplier_name: "B", price: "410" },
        { supplierName: "C", unit_price: 390 },
        { supplierName: "D", unitPrice: 380 },
      ],
      callbackUrl: "https://n8n.example/webhook/wait",
    });
    assert.ok(parsed);
    assert.equal(parsed.offers.length, 4);
    assert.equal(parsed.offers[2].shortlisted, true);
    assert.equal(parsed.offers[3].shortlisted, false);
    assert.equal(recommendedOffer(parsed.offers)?.supplierName, "C");
    assert.equal(recommendedOffer(parsed.offers)?.unitPrice, 390);
    assert.equal(parsed.offers[0].channel, "wechat");
    assert.equal(parsed.buyerPhone, "+2348010000000");
    assert.equal(parsed.buyerEmail, "");
    assert.equal(parsed.quantityMt, 500);
    assert.equal(parsed.callbackUrl, "https://n8n.example/webhook/wait");
  });

  it("rejects a shortlist with no unit prices", () => {
    assert.equal(parseShortlistBody({ requestId: "x", product: "Urea", offers: [{ supplier: "A" }] }), null);
  });
});

describe("edited indication", () => {
  const offers = [
    { id: "old-a", supplierName: "Whorl", unitPrice: 500, shortlisted: true },
    { id: "old-b", supplierName: "Campbell", unitPrice: 509, shortlisted: true },
  ] as DeskOffer[];

  it("reads a price typed into the indication", () => {
    assert.equal(editedIndicationPrice("We can offer USD 600 / MT."), 600);
    assert.equal(editedIndicationPrice("No price here"), null);
  });

  it("keeps the chosen quote when a refresh gives it a new id", () => {
    const next = [
      { id: "new-a", supplierName: "Whorl", unitPrice: 500 },
      { id: "new-b", supplierName: "Campbell", unitPrice: 509 },
    ] as DeskOffer[];
    assert.equal(remapSelectedOffer("old-a", offers, next), "new-a");
    assert.equal(remapSelectedOffer("new-b", offers, next), "new-b");
  });

  it("falls back to the selected quote when the posted id is stale", () => {
    const deal = { offers, selectedOfferId: "old-a" } as DeskDeal;
    assert.equal(indicationOffer(deal, "missing")?.supplierName, "Whorl");
    assert.equal(indicationOffer(deal, "old-b")?.supplierName, "Campbell");
  });
});

describe("millFirmOfferWeChat", () => {
  it("uses the mill RFQ quote and never the buyer price", () => {
    const deal = {
      id: "deal-uus908",
      requestId: "uus908",
      product: "Urea",
      quantityMt: 300,
      destination: "Lagos, Nigeria",
      incoterm: "CFR",
      buyerPrice: 221.4,
      currency: "USD",
      selectedOfferId: "off-1",
      offers: [
        {
          id: "off-1",
          supplierName: "Harbour",
          unitPrice: 205,
          currency: "USD",
          incoterm: "CFR",
          quantityMt: 300,
          loadPort: "",
          destination: "Lagos, Nigeria",
          receivedAt: "",
          notes: "",
          wechatOpenId: "oMillHarbour",
        },
      ],
      execution: {
        packing: "Big bags, no pallets",
        origin: "",
        destinationPort: "Lagos, Nigeria",
        incoterm: "CFR",
        shipmentWindow: "Dec 2026",
        paymentTerms: "",
        inspection: "",
        documentation: "",
        specification: "",
        urgency: "",
        notes: "",
        confirmedAt: "",
      },
      foPack: {
        attachments: [
          { id: "a", kind: "coa", filename: "coa.pdf", contentType: "application/pdf", uploadedAt: "" },
          { id: "b", kind: "tds", filename: "tds.pdf", contentType: "application/pdf", uploadedAt: "" },
        ],
        supplierConfirmedAt: null,
        supplierConfirmedBy: null,
      },
    } as DeskDeal;
    const mill = millFirmOfferWeChat(deal);
    assert.ok(mill);
    assert.equal(mill.supplierUnitPrice, 205);
    assert.match(mill.millMessage, /Price: USD 205 \/ MT/);
    assert.doesNotMatch(mill.millMessage, /221/);
    assert.match(mill.millMessage, /COA\/TDS req/);
    assert.match(mill.millMessage, /Payment\/Validity: TBA/);
    assert.equal(mill.wechatOpenId, "oMillHarbour");
    assert.match(mill.millMessage, /check email/i);
  });
});

describe("hideBuyerPriceFromSupplier", () => {
  it("strips the indication and keeps the supplier quote", () => {
    const text = hideBuyerPriceFromSupplier("Buyer 221.4 mill 205", 221.4, 205);
    assert.doesNotMatch(text, /221/);
    assert.match(text, /205/);
  });
});

describe("indicationWhatsApp", () => {
  it("retires a queued indication after YES so it cannot resend", () => {
    const retired = retireQueuedIndicationAsks([
      { from: "desk", text: "Reply YES to confirm firm interest, or tell us what you need changed.", outboundStatus: "queued" as const },
      { from: "desk", text: "How would you like it packed?", outboundStatus: "queued" as const },
    ]);
    assert.equal(retired[0].outboundStatus, "sent");
    assert.equal(retired[1].outboundStatus, "queued");
  });

  it("asks the buyer to reply YES", () => {
    const deal = {
      product: "DAP",
      quantityMt: 1000,
      destination: "Apapa",
      incoterm: "CFR",
      buyerPrice: 432,
      currency: "USD",
      selectedOfferId: "off-1",
      offers: [{ id: "off-1", destination: "Apapa", incoterm: "CFR" }],
    } as DeskDeal;
    const text = indicationWhatsApp(deal);
    assert.match(text, /Indication: USD 432 \/ MT/);
    assert.match(text, /Reply YES/);
  });
});

describe("parseBuyerEmailReply", () => {
  it("reads a Gmail YES on the firm offer", () => {
    const parsed = parseBuyerEmailReply({
      from: "Deji <deji@buyer.test>",
      subject: "Re: Aquifert firm offer rfq#079 — Urea",
      text: "YES",
    });
    assert.ok(parsed && !("ignore" in parsed));
    assert.equal(parsed.from, "deji@buyer.test");
    assert.equal(parsed.requestId, "79");
    assert.equal(parsed.kind, "agree");
    assert.equal(parsed.body, "YES");
  });

  it("keeps the supplier letter line breaks", () => {
    const parsed = parseBuyerEmailReply({
      from: "Northsnow <mill@supplier.test>",
      subject: "Re: RFQ#129 | Please reply with your firm offer",
      text: "Dear Aquifert Trade Desk,\n\nUnit Price: USD 365 per MT\n\nBest regards,\nNorthsnow",
    });
    assert.ok(parsed && !("ignore" in parsed));
    assert.match(parsed.body, /Dear Aquifert Trade Desk,\n\nUnit Price/);
    assert.equal(parsed.requestId, "129");
  });

  it("reads the Gmail trigger from-object and an FO- number", () => {
    const parsed = parseBuyerEmailReply({
      from: { value: [{ address: "deji@buyer.test", name: "Deji" }], text: "Deji <deji@buyer.test>" },
      subject: "Re: Aquifert firm offer FO-0081 — Cursor IV",
      text: "YES\n\nOn Sun, Aquifert wrote: Reply YES to this email to accept.",
    });
    assert.ok(parsed && !("ignore" in parsed));
    assert.equal(parsed.from, "deji@buyer.test");
    assert.equal(parsed.requestId, "81");
    assert.equal(parsed.kind, "agree");
  });

  it("ignores the outbound firm-offer copy in the same inbox", () => {
    assert.deepEqual(
      parseBuyerEmailReply({
        from: "Aquifert <noreply@aquifert.com>",
        subject: "Aquifert firm offer FO-0081 — Cursor IV",
        text: "Reply YES to this email to accept.",
      }),
      { ignore: true },
    );
  });

  it("skips outbound proforma mail", () => {
    assert.deepEqual(
      parseBuyerEmailReply({
        from: "noreply@aquifert.com",
        subject: "Aquifert proforma invoice rfq#079 — Urea",
        text: "Please find attached",
      }),
      { ignore: true },
    );
  });

  it("does not treat a proforma JSON payload as mail", () => {
    assert.equal(parseBuyerEmailReply({ document: "proforma", product: "Urea", reference: "rfq#079" }), null);
  });

  it("normalises rfq keys", () => {
    assert.equal(rfqKey("rfq#079"), "79");
    assert.equal(rfqKey("deal-rfq-079"), "79");
  });
});

describe("firm terms after YES", () => {
  it("does not store a bare YES as packing", () => {
    const exec = applyBuyerTermAnswer(emptyExecution(), "yes");
    assert.equal(exec.packing, "");
    assert.match(firmOfferPackingAsk({ product: "Cursor IV", quantityMt: 800, currency: "USD", buyerPrice: 648 }), /packed/i);
    assert.match(firmOfferPackingAsk({ product: "Cursor IV", quantityMt: 800, currency: "USD", buyerPrice: 648 }), /648/);
  });

  it("keeps bulk from the RFQ recap and asks origin, not packing again", () => {
    const recap = [
      "Please confirm if the following details are correct:",
      "· Product: Cursor IV (high grade)",
      "· Quantity: 800 MT",
      "· Packing: bulk",
      "· Incoterms/Port: CIF Delhi, India",
      "· Shipping: 2-week window",
    ].join("\n");
    const known = knownFirmTermsFromThread([{ text: recap }]);
    assert.equal(known.packing, "bulk");
    assert.match(String(known.incoterm), /CIF/i);
    assert.match(String(known.destinationPort), /Delhi/i);
    const exec = seedFirmExecution(emptyExecution(), known);
    const ask = firmOfferNextAsk(exec, { product: "Cursor IV", quantityMt: 800, currency: "USD", buyerPrice: 648 });
    assert.match(ask.text, /648/);
    assert.match(ask.text, /proceed/i);
    assert.doesNotMatch(ask.text, /origin you can accept/i);
    assert.doesNotMatch(ask.text, /how would you like the .* packed/i);
    assert.doesNotMatch(ask.text, /pay/i);
    const jumbo = applyBuyerTermAnswer(exec, "jumbo bags");
    assert.equal(jumbo.packing, "jumbo bags");
  });

  it("asks the firm-offer terms in order, then a recap", () => {
    let exec = emptyExecution();
    assert.match(nextFirmAsk(exec).text, /packed/i);
    exec = applyBuyerTermAnswer(exec, "jumbo bags");
    assert.equal(exec.packing, "jumbo bags");
    assert.match(nextFirmAsk(exec).text, /origin you can accept/i);
    assert.doesNotMatch(nextFirmAsk(exec).text, /load port/i);
    exec = applyBuyerTermAnswer(exec, "China ok");
    assert.equal(exec.origin, "China ok");
    assert.match(nextFirmAsk(exec).text, /discharge port/i);
    exec = applyBuyerTermAnswer(exec, "Apapa");
    assert.match(nextFirmAsk(exec).text, /FOB, CFR, or CIF/i);
    exec = applyBuyerTermAnswer(exec, "FOB");
    assert.match(nextFirmAsk(exec).text, /shipment window/i);
    exec = applyBuyerTermAnswer(exec, "4 weeks");
    assert.match(nextFirmAsk(exec).text, /pay/i);
    exec = applyBuyerTermAnswer(exec, "LC at sight");
    assert.equal(exec.paymentTerms, "LC at sight");
    assert.match(nextFirmAsk(exec).text, /inspection/i);
    exec = applyBuyerTermAnswer(exec, "SGS");
    assert.match(nextFirmAsk(exec).text, /documents/i);
    exec = applyBuyerTermAnswer(exec, "COA and COO");
    assert.equal(nextFirmAsk(exec).kind, "recap");
    const text = finalConfirmationText({
      reference: "RFQ#111",
      buyerName: "Daniel Toba",
      company: "Greek fert",
      product: "AgricGlow",
      quantity: "600 MT",
      packing: "jumbo pack",
      origin: "India",
      destination: "Apapa, Nigeria",
      incoterm: "FOB",
      shipmentWindow: "4 weeks",
      payment: "CAD",
      inspection: "BV",
      documents: "COO",
    });
    assert.match(text, /Please confirm these details — RFQ#111/);
    assert.match(text, /Packing: jumbo pack/);
    assert.match(text, /Delivery window: 4 weeks/);
    assert.match(text, /Documents: COO/);
    assert.doesNotMatch(text, /\//);
  });
});

const INDICATION = "Indication: USD 700 / MT.\nReply YES to confirm firm interest, or tell us what you need changed.";

describe("routeWhatsAppToDeal", () => {
  it("keeps a yes to the desk on that conversation, and off an older indication", () => {
    const route = routeWhatsAppToDeal({
      text: "yes pls",
      startingNew: false,
      lastOutbound: "hi, can we talk on the phone",
      deals: [
        {
          id: "deal-115",
          status: "indication_sent",
          updatedAt: "2026-12-11T21:00:00.000Z",
          messages: [{ at: "2026-12-11T21:00:00.000Z", from: "desk", text: INDICATION }],
        },
        {
          id: "deal-122",
          status: "waiting_desk",
          updatedAt: "2026-12-11T22:43:00.000Z",
          messages: [{ at: "2026-12-11T22:43:00.000Z", from: "desk", text: "hi, can we talk on the phone" }],
        },
      ],
    });
    assert.equal(route.kind, "hold");
    if (route.kind === "hold") assert.equal(route.id, "deal-122");
  });

  it("accepts yes only for the indication that was just asked", () => {
    const route = routeWhatsAppToDeal({
      text: "yes pls",
      startingNew: false,
      lastOutbound: INDICATION,
      deals: [
        {
          id: "deal-115",
          status: "indication_sent",
          updatedAt: "2026-12-11T21:00:00.000Z",
          messages: [{ at: "2026-12-11T21:00:00.000Z", from: "desk", text: INDICATION }],
        },
      ],
    });
    assert.equal(route.kind, "accept");
    if (route.kind === "accept") assert.equal(route.id, "deal-115");
  });

  it("does not accept an older indication after a later desk line", () => {
    const route = routeWhatsAppToDeal({
      text: "YES",
      startingNew: false,
      lastOutbound: INDICATION,
      deals: [
        {
          id: "deal-115",
          status: "indication_sent",
          updatedAt: "2026-12-11T21:00:00.000Z",
          messages: [{ at: "2026-12-11T21:00:00.000Z", from: "desk", text: INDICATION }],
        },
        {
          id: "deal-122",
          status: "waiting_desk",
          updatedAt: "2026-12-11T22:43:00.000Z",
          messages: [{ at: "2026-12-11T22:43:00.000Z", from: "desk", text: "hi, can we talk on the phone" }],
        },
      ],
    });
    assert.equal(route.kind, "hold");
    if (route.kind === "hold") assert.equal(route.id, "deal-122");
  });

  it("keeps hello on the desk trade, not the trade named in a firm-offer summary", () => {
    const route = routeWhatsAppToDeal({
      text: "hello",
      startingNew: false,
      lastOutbound:
        "Thank you for confirming. Here is a summary of the indication agreed:\nTrade ID: rfq#115\nYour firm offer will be sent over to you soon.",
      deals: [
        {
          id: "deal-115",
          status: "indication_sent",
          updatedAt: "2026-12-11T22:43:40.000Z",
          messages: [
            { at: "2026-12-11T21:00:00.000Z", from: "desk", text: INDICATION },
            {
              at: "2026-12-11T22:43:40.000Z",
              from: "desk",
              text: "Thank you for confirming. Here is a summary of the indication agreed:\nTrade ID: rfq#115\nYour firm offer will be sent over to you soon.",
            },
          ],
        },
        {
          id: "deal-122",
          status: "waiting_desk",
          updatedAt: "2026-12-11T22:43:00.000Z",
          messages: [{ at: "2026-12-11T22:43:00.000Z", from: "desk", text: "hi, can we talk on the phone" }],
        },
      ],
    });
    assert.equal(route.kind, "hold");
    if (route.kind === "hold") assert.equal(route.id, "deal-122");
    const reply = deskGreetingReply("rfq#122");
    assert.match(reply, /RFQ#122 is with the desk/);
    assert.doesNotMatch(reply, /rfq#115|DAP7|firm offer will be sent/i);
  });

  it("keeps a no on the firm-offer question, and off a new enquiry", () => {
    const route = routeWhatsAppToDeal({
      text: "no",
      startingNew: false,
      lastOutbound: "Good — we can proceed at USD 1,200 / MT. Any origin you can accept, or origins you cannot take?",
      deals: [
        {
          id: "deal-123",
          status: "firm_interest",
          updatedAt: "2026-12-12T00:31:00.000Z",
          collectingTerms: true,
          messages: [
            {
              at: "2026-12-12T00:31:00.000Z",
              from: "desk",
              text: "Good — we can proceed at USD 1,200 / MT. Any origin you can accept, or origins you cannot take?",
            },
          ],
        },
      ],
    });
    assert.equal(route.kind, "continue_terms");
    if (route.kind === "continue_terms") assert.equal(route.id, "deal-123");
    const answered = applyBuyerTermAnswer(
      emptyExecution({ packing: "bulk", destinationPort: "Delhi", incoterm: "FOB", shipmentWindow: "4 weeks" }),
      "no",
    );
    assert.equal(answered.origin, "Any origin");
  });

  it("lets a new product leave the desk thread", () => {
    const route = routeWhatsAppToDeal({
      text: "Lenny 56",
      startingNew: true,
      lastOutbound: "hi, can we talk on the phone",
      deals: [
        {
          id: "deal-122",
          status: "waiting_desk",
          updatedAt: "2026-12-11T22:43:00.000Z",
          messages: [{ at: "2026-12-11T22:43:00.000Z", from: "desk", text: "hi, can we talk on the phone" }],
        },
      ],
    });
    assert.equal(route.kind, "open");
  });
});

describe("trade fork", () => {
  it("asks before a new trade replaces one that has no sales contract", () => {
    assert.equal(buyerIsOpeningAnotherTrade("new order"), true);
    assert.equal(buyerIsOpeningAnotherTrade("I want a new order"), true);
    assert.equal(buyerIsOpeningAnotherTrade("No I want a new order"), true);
    assert.equal(buyerIsOpeningAnotherTrade("urea", "DAP7"), true);
    assert.equal(buyerIsOpeningAnotherTrade("hi", "DAP7"), false);
    assert.equal(buyerIsOpeningAnotherTrade("yes pls", "DAP7"), false);
    assert.equal(buyerIsOpeningAnotherTrade("urea", "urea"), false);
    const asked = tradeForkQuestion({ requestId: "rfq#122", product: "StressorIV", others: ["RFQ#115 (DAP7)"] });
    assert.match(asked, /RFQ#122 \(StressorIV\)/);
    assert.match(asked, /RFQ#115 \(DAP7\) stays on its own conversation/);
    assert.equal(isTradeForkAsk(asked), true);
    assert.equal(parseTradeForkChoice("1"), "cancel");
    assert.equal(parseTradeForkChoice("yes"), "cancel");
    assert.equal(parseTradeForkChoice("2"), "continue");
    assert.equal(parseTradeForkChoice("3"), "fresh");
    assert.equal(parseTradeForkChoice("keep it active and start a separate trade"), "fresh");
    assert.equal(parseTradeForkChoice("500 MT"), null);
  });
});

describe("inboundAgentEvent", () => {
  it("keeps the agent off a desk thread even when intake is still marked open", () => {
    assert.equal(
      inboundAgentEvent({
        wake: true,
        openingNew: false,
        status: "waiting_desk",
        fallbackEvent: "chat",
        latestRfqOwnedByDesk: true,
      }),
      "desk",
    );
    assert.equal(
      inboundAgentEvent({
        wake: true,
        openingNew: false,
        status: "",
        fallbackEvent: "chat",
        latestRfqOwnedByDesk: true,
      }),
      "desk",
    );
    assert.equal(
      inboundAgentEvent({
        wake: false,
        openingNew: false,
        status: "firm_interest",
        fallbackEvent: "chat",
        latestRfqOwnedByDesk: true,
      }),
      "firm_interest",
    );
    assert.equal(
      inboundAgentEvent({
        wake: true,
        openingNew: true,
        status: "",
        fallbackEvent: "desk",
        latestRfqOwnedByDesk: true,
      }),
      "chat",
    );
    assert.equal(
      inboundAgentEvent({
        wake: true,
        openingNew: true,
        status: "waiting_desk",
        fallbackEvent: "chat",
        latestRfqOwnedByDesk: true,
      }),
      "desk",
    );
    assert.equal(
      inboundAgentEvent({
        wake: true,
        openingNew: true,
        status: "",
        fallbackEvent: "chat",
        latestRfqOwnedByDesk: false,
      }),
      "chat",
    );
  });
});
