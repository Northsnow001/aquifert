import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  deliveryOutcome,
  exclusionSummary,
  beginInvitedOnboarding,
  matchSuppliers,
  resolveProduct,
  type Capability,
  type CatalogueProduct,
  type Conversation,
  type SupplierStatus,
  supplierNoticeText,
  supplierTurn,
} from "./supplier-wechat";
import { familyCatalogue } from "./product-family";

const NOW = "2026-12-16T12:00:00.000Z";
const LATER = "2026-12-18T12:00:00.000Z";

const catalogue: CatalogueProduct[] = [
  { id: "urea", name: "Urea", category: "nitrogen", synonyms: ["urea granular"] },
  { id: "dap", name: "DAP", category: "phosphate", synonyms: ["diammonium phosphate"] },
  { id: "mop", name: "MOP", category: "potash", synonyms: [] },
  { id: "map", name: "MAP", category: "phosphate", synonyms: ["phosphate"] },
  { id: "tsp", name: "TSP", category: "phosphate", synonyms: ["phosphate"] },
];

function cap(partial: Partial<Capability> & Pick<Capability, "supplierId" | "productId" | "productName">): Capability {
  return {
    category: "nitrogen",
    status: "active",
    capacity: null,
    unit: "",
    period: "",
    minOrder: null,
    regions: [],
    source: "onboarding",
    validFrom: null,
    validTo: null,
    ...partial,
  };
}

function say(input: {
  text: string;
  id: string;
  supplier?: { id: string; status: SupplierStatus; approved: boolean; email?: string; companyName?: string; contactName?: string } | null;
  state?: Conversation | null;
  capabilities?: Capability[];
  now?: string;
}) {
  return supplierTurn({
    now: input.now ?? NOW,
    messageId: input.id,
    openId: "wx-1",
    text: input.text,
    supplier: input.supplier ?? null,
    state: input.state ?? null,
    catalogue,
    capabilities: input.capabilities ?? [],
  });
}

const listed = [cap({ supplierId: "s1", productId: "urea", productName: "Urea", capacity: 5000 })];

describe("supplier onboarding and matching", () => {
  test("onboards two products, one capacity blank, and matches nothing before approval", () => {
    let state: Conversation | null = null;
    const steps = [
      "onboard",
      "Northsnow Chemicals",
      "Ada Okonkwo, sales",
      "ada@mill.example",
      "Urea, DAP",
      "5000 MT month",
      "skip",
      "skip",
      "skip",
      "skip",
      "skip",
      "confirm",
    ];
    let last = say({ text: steps[0], id: "m0" });
    state = last.state;
    for (let index = 1; index < steps.length; index += 1) {
      last = say({ text: steps[index], id: `m${index}`, state });
      state = last.state;
    }
    assert.equal(last.write?.kind, "onboarding");
    assert.equal(last.reply.includes("waiting for approval"), true);
    if (last.write?.kind !== "onboarding") return;
    assert.equal(last.write.email, "ada@mill.example");
    assert.equal(last.write.products.length, 2);
    const urea = last.write.products.find((item) => item.productId === "urea");
    const dap = last.write.products.find((item) => item.productId === "dap");
    assert.equal(urea?.capacity, 5000);
    assert.equal(urea?.unit, "MT");
    assert.equal(urea?.period, "month");
    assert.equal(dap?.capacity, null);
    assert.notEqual(dap?.capacity, 0);
    const pending = matchSuppliers({
      rfqId: "rfq-1",
      productId: "urea",
      quantity: 1000,
      region: "",
      now: NOW,
      suppliers: [{ id: "s1", status: "pending_approval" }],
      capabilities: last.write.products.map((item) => cap({ supplierId: "s1", productId: item.productId, productName: item.name, capacity: item.capacity, unit: item.unit, period: item.period, category: item.category })),
      already: [],
    });
    assert.deepEqual(pending.matches, []);
    assert.equal(pending.exclusions[0]?.reason, "pending_approval");
  });

  test("an approved supplier is matched only on the two declared products", () => {
    const capabilities = [
      cap({ supplierId: "s1", productId: "urea", productName: "Urea", capacity: 5000, unit: "MT", period: "month" }),
      cap({ supplierId: "s1", productId: "dap", productName: "DAP", capacity: null }),
    ];
    const urea = matchSuppliers({ rfqId: "rfq-urea", productId: "urea", quantity: 1000, region: "", now: NOW, suppliers: [{ id: "s1", status: "active" }], capabilities, already: [] });
    const mop = matchSuppliers({ rfqId: "rfq-mop", productId: "mop", quantity: 1000, region: "", now: NOW, suppliers: [{ id: "s1", status: "active" }, { id: "s2", status: "active" }], capabilities, already: [] });
    assert.deepEqual(urea.matches.map((item) => item.supplierId), ["s1"]);
    assert.deepEqual(mop.matches, []);
    assert.equal(mop.exclusions.every((item) => item.reason === "product"), true);
  });

  test("quantity above capacity or below the minimum records a reason and sends nobody", () => {
    const high = matchSuppliers({
      rfqId: "rfq-high",
      productId: "urea",
      quantity: 8000,
      region: "",
      now: NOW,
      suppliers: [{ id: "s1", status: "active" }],
      capabilities: [cap({ supplierId: "s1", productId: "urea", productName: "Urea", capacity: 5000 })],
      already: [],
    });
    const low = matchSuppliers({
      rfqId: "rfq-low",
      productId: "urea",
      quantity: 100,
      region: "",
      now: NOW,
      suppliers: [{ id: "s1", status: "active" }],
      capabilities: [cap({ supplierId: "s1", productId: "urea", productName: "Urea", capacity: 5000, minOrder: 500 })],
      already: [],
    });
    assert.deepEqual(high.matches, []);
    assert.equal(high.exclusions[0]?.reason, "capacity");
    assert.deepEqual(low.matches, []);
    assert.equal(low.exclusions[0]?.reason, "minimum");
  });

  test("unconfirmed capacity matches and the flag stays off the supplier message", () => {
    const result = matchSuppliers({
      rfqId: "rfq-open",
      productId: "dap",
      quantity: 1000,
      region: "",
      now: NOW,
      suppliers: [{ id: "s1", status: "active" }],
      capabilities: [cap({ supplierId: "s1", productId: "dap", productName: "DAP", capacity: null })],
      already: [],
    });
    assert.equal(result.matches[0]?.capacityUnconfirmed, true);
    const notice = supplierNoticeText({ code: "AQ-066", product: "DAP", quantity: "1000MT", destination: "Lagos", timing: "", deadline: "" });
    assert.equal(notice.includes("capacity_unconfirmed"), false);
    assert.equal(notice.includes("to be confirmed"), true);
    assert.equal(notice.includes("buyer"), false);
  });

  test("add then confirm reaches the next RFQ, and no leaves a removal unchanged", () => {
    const supplier = { id: "s1", status: "active" as const, approved: true };
    const added = say({ text: "add MOP", id: "a1", supplier, capabilities: listed });
    assert.equal(added.write, null);
    assert.equal(added.state?.step, "capacity");
    const quantity = say({ text: "5000 MT month", id: "a2", supplier, state: added.state, capabilities: listed });
    const min = say({ text: "skip", id: "a3", supplier, state: quantity.state, capabilities: listed });
    const ports = say({ text: "skip", id: "a4", supplier, state: min.state, capabilities: listed });
    const confirmed = say({ text: "confirm", id: "a5", supplier, state: ports.state, capabilities: listed });
    assert.equal(confirmed.write?.kind, "catalogue");
    if (confirmed.write?.kind !== "catalogue") return;
    assert.equal(confirmed.write.change.intent, "add_product");
    assert.equal(confirmed.write.change.productId, "mop");
    assert.equal(confirmed.write.change.capacity, 5000);
    const capabilities = [cap({ supplierId: "s1", productId: "mop", productName: "MOP", capacity: 5000, source: "catalogue_chat" })];
    const reached = matchSuppliers({ rfqId: "rfq-mop", productId: "mop", quantity: 1000, region: "", now: NOW, suppliers: [{ id: "s1", status: "active" }], capabilities, already: [] });
    assert.deepEqual(reached.matches.map((item) => item.supplierId), ["s1"]);

    const removal = say({ text: "we no longer supply MOP", id: "r1", supplier, capabilities });
    assert.match(removal.reply, /Remove MOP/);
    const declined = say({ text: "no", id: "r2", supplier, state: removal.state, capabilities });
    assert.equal(declined.write, null);
    assert.equal(declined.reply, "Nothing was changed.");
    const still = matchSuppliers({ rfqId: "rfq-mop-2", productId: "mop", quantity: 1000, region: "", now: NOW, suppliers: [{ id: "s1", status: "active" }], capabilities, already: [] });
    assert.equal(still.matches.length, 1);
  });

  test("a confirmed removal drops the next RFQ and audits before and after", () => {
    const supplier = { id: "s1", status: "active" as const, approved: true };
    const capabilities = [cap({ supplierId: "s1", productId: "dap", productName: "DAP", capacity: 2000 })];
    const asked = say({ text: "remove DAP", id: "d1", supplier, capabilities });
    const confirmed = say({ text: "confirm", id: "d2", supplier, state: asked.state, capabilities });
    assert.equal(confirmed.write?.kind, "catalogue");
    if (confirmed.write?.kind !== "catalogue") return;
    assert.equal(confirmed.write.change.intent, "remove_product");
    assert.equal(confirmed.audits[0]?.before, "active");
    assert.equal(confirmed.audits[0]?.after, "removed");
    const after = matchSuppliers({
      rfqId: "rfq-dap",
      productId: "dap",
      quantity: 500,
      region: "",
      now: NOW,
      suppliers: [{ id: "s1", status: "active" }],
      capabilities: [{ ...capabilities[0], status: "removed" }],
      already: [],
    });
    assert.deepEqual(after.matches, []);
  });

  test("an ambiguous name waits for a number and an unknown name creates no capability", () => {
    const supplier = { id: "s1", status: "active" as const, approved: true };
    const ambiguous = say({ text: "add phosphate", id: "p1", supplier, capabilities: listed });
    assert.match(ambiguous.reply, /1\. MAP/);
    assert.match(ambiguous.reply, /2\. TSP/);
    assert.equal(ambiguous.write, null);
    const picked = say({ text: "2", id: "p2", supplier, state: ambiguous.state, capabilities: listed });
    assert.equal(picked.write, null);
    assert.match(picked.reply, /TSP/);
    const unknown = say({ text: "add kryptonite", id: "p3", supplier, capabilities: listed });
    assert.equal(unknown.write, null);
    assert.equal(unknown.audits[0]?.action, "catalogue_gap");
    assert.match(unknown.reply, /not currently in the Aquifert catalogue/);
  });

  test("the same message and the same RFQ are applied once", () => {
    const first = say({ text: "onboard", id: "same" });
    const second = say({ text: "onboard", id: "same", state: first.state });
    assert.equal(second.duplicate, true);
    assert.equal(second.reply, "");
    assert.equal(second.write, null);
    const capabilities = [cap({ supplierId: "s1", productId: "urea", productName: "Urea", capacity: 5000 })];
    const once = matchSuppliers({ rfqId: "rfq-1", productId: "urea", quantity: 100, region: "", now: NOW, suppliers: [{ id: "s1", status: "active" }], capabilities, already: [] });
    const twice = matchSuppliers({ rfqId: "rfq-1", productId: "urea", quantity: 100, region: "", now: NOW, suppliers: [{ id: "s1", status: "active" }], capabilities, already: ["s1"] });
    assert.equal(once.matches.length, 1);
    assert.deepEqual(twice.matches, []);
  });

  test("no matching supplier notifies nobody and summarises exclusions", () => {
    const result = matchSuppliers({
      rfqId: "rfq-none",
      productId: "urea",
      quantity: 9000,
      region: "",
      now: NOW,
      suppliers: [{ id: "s1", status: "active" }, { id: "s2", status: "opted_out" }],
      capabilities: [cap({ supplierId: "s1", productId: "urea", productName: "Urea", capacity: 1000 })],
      already: [],
    });
    assert.deepEqual(result.matches, []);
    const summary = exclusionSummary(result.exclusions);
    assert.equal(summary.held, 1);
    assert.match(summary.text, /capacity/);
    assert.equal(result.unresolved, false);
  });

  test("pause excludes the supplier until they resume", () => {
    const supplier = { id: "s1", status: "active" as const, approved: true };
    const capabilities = [cap({ supplierId: "s1", productId: "urea", productName: "Urea", capacity: 5000 })];
    const pause = say({ text: "pause notifications", id: "z1", supplier, capabilities });
    const paused = say({ text: "confirm", id: "z2", supplier, state: pause.state, capabilities });
    assert.equal(paused.write?.kind, "pause");
    if (paused.write?.kind !== "pause") return;
    assert.equal(paused.write.paused, true);
    const during = matchSuppliers({ rfqId: "rfq-z", productId: "urea", quantity: 100, region: "", now: NOW, suppliers: [{ id: "s1", status: "opted_out" }], capabilities, already: [] });
    assert.deepEqual(during.matches, []);
    assert.equal(during.exclusions[0]?.reason, "opted_out");
    const resume = say({ text: "resume", id: "z3", supplier: { ...supplier, status: "opted_out" }, capabilities });
    const resumed = say({ text: "confirm", id: "z4", supplier: { ...supplier, status: "opted_out" }, state: resume.state, capabilities });
    assert.equal(resumed.write?.kind, "pause");
    if (resumed.write?.kind !== "pause") return;
    assert.equal(resumed.write.paused, false);
    const after = matchSuppliers({ rfqId: "rfq-z2", productId: "urea", quantity: 100, region: "", now: NOW, suppliers: [{ id: "s1", status: "active" }], capabilities, already: [] });
    assert.equal(after.matches.length, 1);
  });

  test("one failed send is retried three times and the other matches still stand", () => {
    const capabilities = ["s1", "s2", "s3"].map((id) => cap({ supplierId: id, productId: "urea", productName: "Urea", capacity: 5000 }));
    const matched = matchSuppliers({
      rfqId: "rfq-3",
      productId: "urea",
      quantity: 100,
      region: "",
      now: NOW,
      suppliers: ["s1", "s2", "s3"].map((id) => ({ id, status: "active" as const })),
      capabilities,
      already: [],
    });
    assert.equal(matched.matches.length, 3);
    const outcomes = matched.matches.map((item) => {
      let status: "queued" | "sent" | "failed" = "queued";
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        const ok = item.supplierId !== "s2";
        const next = deliveryOutcome(attempt, ok);
        status = next.status;
        if (next.done) break;
      }
      return { supplierId: item.supplierId, status };
    });
    assert.deepEqual(outcomes, [
      { supplierId: "s1", status: "sent" },
      { supplierId: "s2", status: "failed" },
      { supplierId: "s3", status: "sent" },
    ]);
    assert.equal(deliveryOutcome(1, false).done, false);
    assert.equal(deliveryOutcome(3, false).status, "failed");
  });

  test("an abandoned onboarding resumes two days later without creating a supplier", () => {
    const started = say({ text: "onboard", id: "b1" });
    const named = say({ text: "Northsnow Chemicals", id: "b2", state: started.state });
    assert.equal(named.write, null);
    assert.equal(named.state?.step, "contact");
    const returned = say({ text: "Ada Okonkwo, sales", id: "b3", state: named.state, now: LATER });
    assert.equal(returned.write, null);
    assert.equal(returned.state?.step, "email");
    assert.equal(returned.state?.companyName, "Northsnow Chemicals");
    assert.match(returned.reply, /email/i);
    const mailed = say({ text: "ada@mill.example", id: "b4", state: returned.state, now: LATER });
    assert.equal(mailed.state?.step, "products");
    assert.equal(mailed.state?.email, "ada@mill.example");
    assert.match(mailed.reply, /Which products/);
  });

  test("n8n onboarding intercept keeps catalogue chat and collects a missing email", () => {
    const listedTurn = supplierTurn({
      now: NOW,
      messageId: "n1",
      openId: "wx-1",
      text: "list",
      supplier: { id: "s1", status: "active", approved: true, email: "" },
      state: null,
      catalogue,
      capabilities: listed,
      onlyEmailOnboarding: true,
    });
    assert.equal(listedTurn.handled, false);
    const asked = supplierTurn({
      now: NOW,
      messageId: "n2",
      openId: "wx-1",
      text: "hello there",
      supplier: { id: "s1", status: "active", approved: true, email: "" },
      state: null,
      catalogue,
      capabilities: listed,
      onlyEmailOnboarding: true,
    });
    assert.equal(asked.handled, true);
    assert.match(asked.reply, /email/i);
  });

  test("a registered supplier with no email is asked for one before other chat", () => {
    const supplier = { id: "s1", status: "active" as const, approved: true, email: "" };
    const asked = say({ text: "hello there", id: "e1", supplier, capabilities: listed });
    assert.match(asked.reply, /email/i);
    const saved = say({ text: "desk@mill.example", id: "e2", supplier, state: asked.state, capabilities: listed });
    assert.equal(saved.write?.kind, "email");
    if (saved.write?.kind !== "email") return;
    assert.equal(saved.write.email, "desk@mill.example");
  });

  test("UREA and a longer urea name resolve to the one catalogue product", () => {
    assert.equal(resolveProduct(catalogue, "UREA").kind, "one");
    assert.equal(resolveProduct(catalogue, "Granular Urea Fertilizer").kind, "one");
  });

  test("a product name that is not exactly one catalogue id matches nobody", () => {
    const unresolved = matchSuppliers({ rfqId: "rfq-x", productId: "", quantity: 100, region: "", now: NOW, suppliers: [{ id: "s1", status: "active" }], capabilities: [], already: [] });
    assert.equal(unresolved.unresolved, true);
    assert.deepEqual(unresolved.matches, []);
  });

  test("two unclear replies ask once and then hand off, while a quote falls through", () => {
    const supplier = { id: "s1", status: "active" as const, approved: true };
    const first = say({ text: "hello there", id: "u1", supplier, capabilities: listed });
    assert.match(first.reply, /add a product/);
    const second = say({ text: "still hello", id: "u2", supplier, state: first.state, capabilities: listed });
    assert.match(second.reply, /Aquifert desk/);
    assert.equal(second.write, null);
    const quote = say({ text: "rfq#066 Urea 380 usd", id: "u3", supplier, capabilities: listed });
    assert.equal(quote.handled, false);
  });

  test("an email-link supplier is asked the missing questions and saved products decide the RFQ", () => {
    const begun = beginInvitedOnboarding({
      openId: "wx-1",
      now: NOW,
      companyName: "Northsnow Chemicals",
      contactName: "Mill Desk",
      email: "desk@mill.example",
      linked: true,
    });
    assert.match(begun.reply, /Who should we contact/);
    assert.equal(begun.state.invited, true);
    assert.equal(begun.state.step, "contact");
    const supplier = { id: "s1", status: "active" as const, approved: true, email: "desk@mill.example", companyName: "Northsnow Chemicals", contactName: "Mill Desk" };
    const contact = say({ text: "Mill Desk, sales", id: "i1", supplier, state: begun.state });
    assert.match(contact.reply, /Which products/);
    const products = say({ text: "Urea", id: "i2", supplier, state: contact.state });
    const quantity = say({ text: "5000 MT month", id: "i3", supplier, state: products.state });
    const min = say({ text: "200", id: "i4", supplier, state: quantity.state });
    const ports = say({ text: "Qingdao", id: "i5", supplier, state: min.state });
    assert.match(ports.reply, /Please confirm/);
    const confirmed = say({ text: "confirm", id: "i6", supplier, state: ports.state });
    assert.equal(confirmed.write?.kind, "invited");
    assert.equal(confirmed.reply.includes("waiting for approval"), false);
    if (confirmed.write?.kind !== "invited") return;
    assert.equal(confirmed.write.contactRole, "sales");
    assert.equal(confirmed.write.products.length, 1);
    assert.equal(confirmed.write.products[0]?.productId, "urea");
    assert.equal(confirmed.write.products[0]?.capacity, 5000);
    assert.equal(confirmed.write.products[0]?.minOrder, 200);
    assert.deepEqual(confirmed.write.products[0]?.regions, ["Qingdao"]);
    const capabilities = confirmed.write.products.map((item) => cap({ supplierId: "s1", productId: item.productId, productName: item.name, capacity: item.capacity, unit: item.unit, period: item.period, minOrder: item.minOrder, regions: item.regions }));
    const urea = matchSuppliers({ rfqId: "rfq-urea", productId: "urea", quantity: 1000, region: "", now: NOW, suppliers: [{ id: "s1", status: "active" }], capabilities, already: [] });
    const mop = matchSuppliers({ rfqId: "rfq-mop", productId: "mop", quantity: 1000, region: "", now: NOW, suppliers: [{ id: "s1", status: "active" }], capabilities, already: [] });
    assert.deepEqual(urea.matches.map((item) => item.supplierId), ["s1"]);
    assert.deepEqual(mop.matches, []);
    assert.equal(mop.exclusions[0]?.reason, "product");
  });

  test("n8n intercept starts invited product questions when the email-link supplier has no catalogue yet", () => {
    const started = supplierTurn({
      now: NOW,
      messageId: "v1",
      openId: "wx-1",
      text: "hello",
      supplier: { id: "s1", status: "active", approved: true, email: "desk@mill.example", companyName: "Northsnow Chemicals", contactName: "Mill Desk" },
      state: null,
      catalogue,
      capabilities: [],
      onlyEmailOnboarding: true,
    });
    assert.equal(started.handled, true);
    assert.match(started.reply, /Who should we contact/);
    assert.equal(started.state?.invited, true);
  });

  test("NPK is accepted as the product name and does not ask for a specification", () => {
    const grades = familyCatalogue([
      { id: "npk-a", name: "NPK 15-15-15", category: "", synonyms: [] },
      { id: "npk-b", name: "NPK 20-20-20", category: "", synonyms: [] },
      { id: "map", name: "MAP", category: "", synonyms: [] },
      { id: "map-g", name: "MAP 11-52", category: "", synonyms: [] },
      { id: "mcp", name: "MCP 21%", category: "", synonyms: [] },
    ]);
    const supplier = { id: "s1", status: "active" as const, approved: true, email: "desk@mill.example" };
    const asked = supplierTurn({
      now: NOW,
      messageId: "n1",
      openId: "wx-1",
      text: "add NPK",
      supplier,
      state: null,
      catalogue: grades,
      capabilities: [cap({ supplierId: "s1", productId: grades.find((item) => item.name === "MAP")?.id || "map", productName: "MAP" })],
    });
    assert.equal(asked.reply.includes("Which product do you mean?"), false);
    assert.match(asked.reply, /Add NPK|NPK/);
    const begun = beginInvitedOnboarding({
      openId: "wx-1",
      now: NOW,
      companyName: "Northsnow Chemicals",
      contactName: "Mill Desk",
      email: "desk@mill.example",
      linked: true,
    });
    const contact = supplierTurn({
      now: NOW,
      messageId: "n2",
      openId: "wx-1",
      text: "Mill Desk, sales",
      supplier,
      state: begun.state,
      catalogue: familyCatalogue([
        { id: "npk-a", name: "NPK 15-15-15", category: "", synonyms: [] },
        { id: "npk-b", name: "NPK 20-20-20", category: "", synonyms: [] },
        { id: "dap", name: "DAP", category: "", synonyms: [] },
        { id: "urea", name: "Urea", category: "", synonyms: [] },
        { id: "map", name: "MAP 11-52", category: "", synonyms: [] },
        { id: "mcp", name: "MCP 21%", category: "", synonyms: [] },
      ]),
      capabilities: [],
    });
    const invited = supplierTurn({
      now: NOW,
      messageId: "n3",
      openId: "wx-1",
      text: "DAP, NPK, UREA",
      supplier,
      state: contact.state,
      catalogue: familyCatalogue([
        { id: "npk-a", name: "NPK 15-15-15", category: "", synonyms: [] },
        { id: "npk-b", name: "NPK 20-20-20", category: "", synonyms: [] },
        { id: "dap", name: "DAP", category: "", synonyms: [] },
        { id: "urea", name: "Urea", category: "", synonyms: [] },
        { id: "map", name: "MAP 11-52", category: "", synonyms: [] },
        { id: "mcp", name: "MCP 21%", category: "", synonyms: [] },
      ]),
      capabilities: [],
    });
    assert.equal(invited.reply.includes("Which product do you mean?"), false);
    assert.match(invited.reply, /How much DAP/);
    const stuck = supplierTurn({
      now: NOW,
      messageId: "n4",
      openId: "wx-1",
      text: "I supply Npk",
      supplier,
      state: {
        ...contact.state!,
        step: "pick",
        options: [
          { id: "npk-a", name: "NPK 15-15-15", category: "", synonyms: [] },
          { id: "npk-b", name: "NPK 20-20-20", category: "", synonyms: [] },
        ],
      },
      catalogue: familyCatalogue([
        { id: "npk-a", name: "NPK 15-15-15", category: "", synonyms: [] },
        { id: "npk-b", name: "NPK 20-20-20", category: "", synonyms: [] },
        { id: "dap", name: "DAP", category: "", synonyms: [] },
        { id: "urea", name: "Urea", category: "", synonyms: [] },
      ]),
      capabilities: [],
    });
    assert.equal(stuck.reply.includes("Reply with a number:"), false);
    assert.equal(stuck.reply.includes("Which product do you mean?"), false);
    assert.match(stuck.reply, /How much NPK/);
    const typo = supplierTurn({
      now: NOW,
      messageId: "n5",
      openId: "wx-1",
      text: "I supply nkp",
      supplier,
      state: {
        ...contact.state!,
        step: "pick",
        products: [{ productId: "dap", name: "DAP", category: "", capacity: null, unit: "", period: "", minOrder: null, regions: [], done: false }],
        options: [
          { id: "npk-a", name: "NPK 15-15-15", category: "", synonyms: [] },
          { id: "npk-b", name: "NPK 20-20-20", category: "", synonyms: [] },
        ],
      },
      catalogue: familyCatalogue([
        { id: "npk-a", name: "NPK 15-15-15", category: "", synonyms: [] },
        { id: "npk-b", name: "NPK 20-20-20", category: "", synonyms: [] },
        { id: "dap", name: "DAP", category: "", synonyms: [] },
        { id: "urea", name: "Urea", category: "", synonyms: [] },
        { id: "nps", name: "NPS 20-20-0-13", category: "", synonyms: [] },
      ]),
      capabilities: [],
    });
    assert.match(typo.reply, /NKP is not currently in the Aquifert catalogue/);
    assert.match(typo.reply, /Do you mean NPK/);
    assert.equal(typo.reply.includes("I supply nkp"), false);
    assert.equal(typo.reply.includes("How much DAP"), false);
    assert.equal(typo.reply.includes("cannot be added"), false);
    const confirmed = supplierTurn({
      now: NOW,
      messageId: "n6",
      openId: "wx-1",
      text: "yes",
      supplier,
      state: typo.state,
      catalogue: familyCatalogue([
        { id: "npk-a", name: "NPK 15-15-15", category: "", synonyms: [] },
        { id: "npk-b", name: "NPK 20-20-20", category: "", synonyms: [] },
        { id: "dap", name: "DAP", category: "", synonyms: [] },
        { id: "urea", name: "Urea", category: "", synonyms: [] },
        { id: "nps", name: "NPS 20-20-0-13", category: "", synonyms: [] },
      ]),
      capabilities: [],
    });
    assert.equal(confirmed.state?.products.some((item) => item.name === "NPK"), true);
    assert.match(confirmed.reply, /How much NPK/);
    assert.equal(confirmed.reply.includes("How much DAP"), false);
    const held = supplierTurn({
      now: NOW,
      messageId: "n7",
      openId: "wx-1",
      text: "I supply nkp",
      supplier,
      state: {
        ...contact.state!,
        step: "capacity",
        capacityField: "quantity",
        productIndex: 0,
        products: [{ productId: "dap", name: "DAP", category: "", capacity: null, unit: "", period: "", minOrder: null, regions: [], done: false }],
      },
      catalogue: familyCatalogue([
        { id: "npk-a", name: "NPK 15-15-15", category: "", synonyms: [] },
        { id: "npk-b", name: "NPK 20-20-20", category: "", synonyms: [] },
        { id: "dap", name: "DAP", category: "", synonyms: [] },
        { id: "urea", name: "Urea", category: "", synonyms: [] },
        { id: "nps", name: "NPS 20-20-0-13", category: "", synonyms: [] },
      ]),
      capabilities: [],
    });
    assert.match(held.reply, /Do you mean NPK/);
    assert.equal(held.reply.includes("How much DAP"), false);
    const listed = supplierTurn({
      now: NOW,
      messageId: "n8",
      openId: "wx-1",
      text: "DAP, NPK, UREA",
      supplier,
      state: contact.state,
      catalogue: [
        { id: "npk-a", name: "NPK 15-15-15", category: "", synonyms: [] },
        { id: "npk-b", name: "NPK 20-20-20", category: "", synonyms: [] },
        { id: "dap", name: "DAP", category: "", synonyms: [] },
        { id: "urea", name: "Urea", category: "", synonyms: [] },
      ],
      capabilities: [],
    });
    assert.deepEqual(listed.state?.remainder, ["UREA"]);
    const interrupted = supplierTurn({
      now: NOW,
      messageId: "n9",
      openId: "wx-1",
      text: "I supply nkp",
      supplier,
      state: listed.state,
      catalogue: familyCatalogue([
        { id: "npk-a", name: "NPK 15-15-15", category: "", synonyms: [] },
        { id: "npk-b", name: "NPK 20-20-20", category: "", synonyms: [] },
        { id: "dap", name: "DAP", category: "", synonyms: [] },
        { id: "urea", name: "Urea", category: "", synonyms: [] },
      ]),
      capabilities: [],
    });
    assert.deepEqual(interrupted.state?.remainder, ["UREA"]);
    const accepted = supplierTurn({
      now: NOW,
      messageId: "n10",
      openId: "wx-1",
      text: "yes",
      supplier,
      state: interrupted.state,
      catalogue: familyCatalogue([
        { id: "npk-a", name: "NPK 15-15-15", category: "", synonyms: [] },
        { id: "npk-b", name: "NPK 20-20-20", category: "", synonyms: [] },
        { id: "dap", name: "DAP", category: "", synonyms: [] },
        { id: "urea", name: "Urea", category: "", synonyms: [] },
      ]),
      capabilities: [],
    });
    assert.equal(accepted.state?.products.some((item) => item.name === "Urea"), true);
  });

  test("a stated capacity update is confirmed before it is written", () => {
    const supplier = { id: "s1", status: "active" as const, approved: true };
    const capabilities = [cap({ supplierId: "s1", productId: "mop", productName: "MOP", capacity: 2000, unit: "MT", period: "month" })];
    const asked = say({ text: "increase our MOP capacity to 5,000 MT a month", id: "c1", supplier, capabilities });
    assert.equal(asked.write, null);
    assert.match(asked.reply, /5,?000|5000/);
    const confirmed = say({ text: "confirm", id: "c2", supplier, state: asked.state, capabilities });
    assert.equal(confirmed.write?.kind, "catalogue");
    if (confirmed.write?.kind !== "catalogue") return;
    assert.equal(confirmed.write.change.capacity, 5000);
  });
});
