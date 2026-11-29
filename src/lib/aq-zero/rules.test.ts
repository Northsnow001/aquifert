import assert from "node:assert/strict";
import test from "node:test";
import { formatTonnePrice, priceMove, toMinor } from "./money";
import { aqzAccess, canBuy, costTotal, isLateSubmission, lowestAccepted, priceFlags, publishBlockers } from "./rules";
import { formatDeadline, isoWeekOf, weekSchedule } from "./dates";

test("a tonne price is shown from minor units with no margin", () => {
  assert.equal(toMinor(412.5, "USD"), 41250);
  assert.equal(formatTonnePrice(41250, "USD"), "USD 412.50 / t");
  assert.equal(costTotal([
    { amountMinor: 40000 },
    { amountMinor: 1250 },
  ]), 41250);
});

test("the default line is the lowest accepted quote", () => {
  const picked = lowestAccepted([
    { id: "a", unitMinor: 42000, status: "firm" },
    { id: "b", unitMinor: 39000, status: "firm" },
    { id: "c", unitMinor: 10000, status: "received" },
  ]);
  assert.equal(picked?.id, "b");
});

test("a 20 percent move is flagged and a small move is not", () => {
  const big = priceFlags({
    unitMinor: 12000,
    lastMinor: 10000,
    currency: "USD",
    defaultCurrency: "USD",
    basis: "CFR",
    location: "Durban",
    validUntil: "2026-12-05T17:00:00.000Z",
    weekValidUntil: "2026-12-05T17:00:00.000Z",
    confidence: 0.9,
    alertPercent: 15,
  });
  assert.equal(big.includes("big_move"), true);
  const small = priceFlags({
    unitMinor: 10500,
    lastMinor: 10000,
    currency: "USD",
    defaultCurrency: "USD",
    basis: "CFR",
    location: "Durban",
    validUntil: null,
    weekValidUntil: null,
    confidence: null,
    alertPercent: 15,
  });
  assert.equal(small.includes("big_move"), false);
});

test("publish blocks a missing price and an unchecked flag", () => {
  const now = new Date("2026-12-01T08:00:00.000Z");
  const blocked = publishBlockers([
    { included: true, priceMinor: 0, currency: "USD", validUntil: "2026-12-05T17:00:00.000Z", flagged: true },
  ], now, false);
  assert.equal(blocked.some((line) => line.includes("greater than zero")), true);
  assert.equal(blocked.some((line) => line.includes("flagged")), true);
  const clear = publishBlockers([
    { included: true, priceMinor: 41250, currency: "USD", validUntil: "2026-12-05T17:00:00.000Z", flagged: false },
  ], now, false);
  assert.deepEqual(clear, []);
});

test("access follows the subscription, and a firm offer closes when the price expires", () => {
  assert.equal(aqzAccess({ plan: "enterprise", status: "none" }), "active");
  assert.equal(aqzAccess({ plan: "enterprise", status: "past_due" }), "past_due");
  assert.equal(aqzAccess({ plan: "enterprise", status: "canceled" }), "none");
  assert.equal(aqzAccess({ plan: "core", status: "active" }), "active");
  assert.equal(aqzAccess({ plan: "growth" }), "none");
  const now = new Date("2026-12-05T18:00:00.000Z");
  assert.equal(canBuy("active", "LIVE", "2026-12-05T17:00:00.000Z", now), false);
  assert.equal(canBuy("past_due", "LIVE", "2026-12-06T17:00:00.000Z", now), false);
  assert.equal(canBuy("active", "LIVE", "2026-12-06T17:00:00.000Z", now), true);
});

test("a reply after the deadline is late, and the week clocks are UK times stored in UTC", () => {
  assert.equal(isLateSubmission(new Date("2026-12-04T18:00:00.000Z"), new Date("2026-12-04T17:00:00.000Z")), true);
  const week = weekSchedule(2026, 49, {
    timeZone: "Europe/London",
    requestTime: "09:00",
    deadlineTime: "17:00",
    publishTime: "08:00",
    validTime: "17:00",
  });
  assert.equal(week.publishAt.endsWith("Z"), true);
  assert.match(formatDeadline(week.validUntil), /UK$/);
  const stamp = isoWeekOf(new Date(week.publishAt));
  assert.equal(stamp.isoYear, 2026);
});

test("price moves use words as well as a direction", () => {
  assert.equal(priceMove(110, 100).words, "up");
  assert.equal(priceMove(90, 100).words, "down");
  assert.equal(priceMove(100, 100).words, "no change");
});
