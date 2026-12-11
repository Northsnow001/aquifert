import assert from "node:assert/strict";
import test from "node:test";
import { twoFactorReminderDue } from "./two-factor-reminder";

const now = Date.parse("2026-12-11T00:00:00.000Z");
const day = 24 * 60 * 60 * 1000;

test("the reminder shows until two-factor authentication is on, then stays away for 30 days after it is dismissed", () => {
  assert.equal(twoFactorReminderDue({ enabled: false }, now), true);
  assert.equal(twoFactorReminderDue({ enabled: true }, now), false);
  assert.equal(twoFactorReminderDue({ enabled: true, remindedAt: new Date(now - 40 * day).toISOString() }, now), false);
  assert.equal(twoFactorReminderDue({ enabled: false, remindedAt: new Date(now - 10 * day).toISOString() }, now), false);
  assert.equal(twoFactorReminderDue({ enabled: false, remindedAt: new Date(now - 30 * day).toISOString() }, now), true);
  assert.equal(twoFactorReminderDue({ enabled: false, remindedAt: "not-a-date" }, now), true);
});
