import assert from "node:assert/strict";
import test from "node:test";
import { assignedPlanFromMetadata, planKeptByAdmin } from "./assigned-plan";

test("an admin-assigned plan is kept when Stripe would rewrite it", () => {
  assert.equal(planKeptByAdmin("core", "enterprise"), "enterprise");
  assert.equal(planKeptByAdmin("enterprise", "core"), "core");
  assert.equal(planKeptByAdmin("growth", null), "growth");
});

test("only a real plan key counts as an admin assignment", () => {
  assert.equal(assignedPlanFromMetadata({ assigned_plan: "growth" }), "growth");
  assert.equal(assignedPlanFromMetadata({ assigned_plan: "AQ Flow" }), null);
  assert.equal(assignedPlanFromMetadata(null), null);
});
