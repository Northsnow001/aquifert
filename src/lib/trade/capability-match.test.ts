import assert from "node:assert/strict";
import test from "node:test";
import { approveSupplier, confirmCatalogueChange, confirmOnboarding, emptyCapabilityBook, matchRfq, noteGap, resolveProduct, resumeOnboarding, setPaused } from "./capability-match";

const catalogue = [
  { id: "urea", name: "Urea", synonyms: ["prilled urea"] },
  { id: "dap", name: "DAP", synonyms: ["diammonium phosphate"] },
  { id: "mop", name: "MOP", synonyms: ["muriate of potash"] },
];

test("onboarding stores two products, a blank capacity, and no RFQ before approval", () => {
  const book = emptyCapabilityBook();
  const opened = confirmOnboarding(book, { openId: "wx-1", key: "msg-1", products: [{ productId: "urea", capacity: 1000 }, { productId: "dap", capacity: null }] });
  assert.equal(opened.created, true);
  assert.equal(book.suppliers[0].status, "pending_approval");
  assert.equal(book.capabilities[1].capacity, null);
  assert.equal(book.approvals.length, 1);
  const before = matchRfq(book, { rfqId: "rfq-1", key: "rfq-1", productId: "urea", quantity: 100 });
  assert.deepEqual(before.notified, []);
});

test("approval makes only the listed products eligible", () => {
  const book = emptyCapabilityBook();
  const opened = confirmOnboarding(book, { openId: "wx-1", key: "msg-1", products: [{ productId: "urea", capacity: 5000 }, { productId: "dap", capacity: null }] });
  approveSupplier(book, opened.supplierId ?? "");
  const hit = matchRfq(book, { rfqId: "rfq-2", key: "rfq-2", productId: "urea", quantity: 1000 });
  const miss = matchRfq(book, { rfqId: "rfq-3", key: "rfq-3", productId: "mop", quantity: 1000 });
  assert.deepEqual(hit.notified, [opened.supplierId]);
  assert.equal(book.notices.filter((row) => row.supplierId === opened.supplierId).length, 1);
  assert.deepEqual(miss.notified, []);
  assert.equal(book.exclusions.some((row) => row.reason === "product"), true);
});

test("capacity, minimum order, and an unconfirmed capacity", () => {
  const book = emptyCapabilityBook();
  const opened = confirmOnboarding(book, { openId: "wx-1", key: "msg-1", products: [{ productId: "urea", capacity: 1000, minOrder: 500 }] });
  approveSupplier(book, opened.supplierId ?? "");
  matchRfq(book, { rfqId: "rfq-high", key: "rfq-high", productId: "urea", quantity: 2000 });
  matchRfq(book, { rfqId: "rfq-low", key: "rfq-low", productId: "urea", quantity: 100 });
  assert.equal(book.notices.length, 0);
  assert.equal(book.exclusions.some((row) => row.reason === "capacity"), true);
  assert.equal(book.exclusions.some((row) => row.reason === "minimum"), true);
  const open = confirmOnboarding(book, { openId: "wx-2", key: "msg-2", products: [{ productId: "mop", capacity: null }] });
  approveSupplier(book, open.supplierId ?? "");
  matchRfq(book, { rfqId: "rfq-open", key: "rfq-open", productId: "mop", quantity: 9000 });
  assert.equal(book.notices.some((row) => row.capacityUnconfirmed), true);
});

test("a confirmed catalogue add or removal changes the next match, and a no does not", () => {
  const book = emptyCapabilityBook();
  const opened = confirmOnboarding(book, { openId: "wx-1", key: "msg-1", products: [{ productId: "urea", capacity: null }] });
  const supplierId = opened.supplierId ?? "";
  approveSupplier(book, supplierId);
  assert.equal(confirmCatalogueChange(book, { key: "add-1", supplierId, intent: "add", productId: "mop", confirmed: false }).changed, false);
  matchRfq(book, { rfqId: "rfq-a", key: "rfq-a", productId: "mop", quantity: 10 });
  assert.equal(book.notices.length, 0);
  confirmCatalogueChange(book, { key: "add-1", supplierId, intent: "add", productId: "mop", confirmed: true });
  matchRfq(book, { rfqId: "rfq-b", key: "rfq-b", productId: "mop", quantity: 10 });
  assert.equal(book.notices.some((row) => row.productId === "mop"), true);
  confirmCatalogueChange(book, { key: "rm-1", supplierId, intent: "remove", productId: "urea", confirmed: true });
  matchRfq(book, { rfqId: "rfq-c", key: "rfq-c", productId: "urea", quantity: 10 });
  assert.equal(book.notices.some((row) => row.productId === "urea"), false);
  assert.equal(book.audits.some((row) => row.action === "catalogue.remove"), true);
});

test("an unknown product is a gap and an ambiguous name is not guessed", () => {
  const book = emptyCapabilityBook();
  const unknown = resolveProduct(catalogue, "rock salt");
  assert.equal(unknown.kind, "unknown");
  if (unknown.kind === "unknown") noteGap(book, "rock salt");
  assert.deepEqual(book.gaps, ["rock salt"]);
  assert.equal(book.capabilities.length, 0);
  const ambiguous = resolveProduct([{ id: "a", name: "NPK 15-15-15", synonyms: ["npk"] }, { id: "b", name: "NPK 20-10-10", synonyms: ["npk"] }], "npk");
  assert.equal(ambiguous.kind, "ambiguous");
});

test("a repeated trigger notifies once, a pause stops the next RFQ, and a failed send is recorded without stopping the others", () => {
  const book = emptyCapabilityBook();
  const first = confirmOnboarding(book, { openId: "wx-1", key: "m1", products: [{ productId: "urea", capacity: null }] });
  const second = confirmOnboarding(book, { openId: "wx-2", key: "m2", products: [{ productId: "urea", capacity: null }] });
  const third = confirmOnboarding(book, { openId: "wx-3", key: "m3", products: [{ productId: "urea", capacity: null }] });
  for (const id of [first.supplierId, second.supplierId, third.supplierId]) approveSupplier(book, id ?? "");
  const once = matchRfq(book, { rfqId: "rfq-1", key: "rfq-1", productId: "urea", quantity: 10 });
  const twice = matchRfq(book, { rfqId: "rfq-1", key: "rfq-1", productId: "urea", quantity: 10 });
  assert.equal(once.notified.length, 3);
  assert.deepEqual(twice.notified, []);
  setPaused(book, first.supplierId ?? "", true);
  const paused = matchRfq(book, { rfqId: "rfq-2", key: "rfq-2", productId: "urea", quantity: 10 });
  assert.equal(paused.notified.includes(first.supplierId ?? ""), false);
  setPaused(book, first.supplierId ?? "", false);
  const failed = matchRfq(book, { rfqId: "rfq-3", key: "rfq-3", productId: "urea", quantity: 10, send: (id) => (id === second.supplierId ? "failed" : "sent") });
  assert.equal(failed.notified.length, 2);
  assert.deepEqual(failed.failed, [second.supplierId]);
  const none = matchRfq(book, { rfqId: "rfq-4", key: "rfq-4", productId: "missing", quantity: 10 });
  assert.deepEqual(none.notified, []);
  assert.equal(book.alerts.some((row) => row.endsWith(":none")), true);
});

test("an abandoned onboarding resumes at the saved step", () => {
  const book = emptyCapabilityBook();
  assert.equal(resumeOnboarding(book, "wx-9", "capacity"), "capacity");
  assert.equal(book.suppliers.length, 1);
  assert.equal(resumeOnboarding(book, "wx-9", "capacity"), "capacity");
  assert.equal(book.suppliers.length, 1);
});
