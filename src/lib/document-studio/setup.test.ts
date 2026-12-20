import assert from "node:assert/strict";
import test from "node:test";
import { liveStudioRules, setupOf, studioTrainingBlock } from "./setup";

test("published rules win, and an accepted example is offered for the same document type", () => {
  const setup = setupOf({
    rules: { test: "Test rule", published: "Live rule", previous: "", publishedAt: "2026-12-20T00:00:00.000Z" },
    examples: [{ id: "ex-1", kind: "coa", filename: "coa.pdf", note: "Accepted", fields: [{ label: "Commodity", value: "Urea" }], body: "", at: "2026-12-20T00:00:00.000Z", actor: "Desk" }],
    logs: [],
  });
  assert.equal(liveStudioRules(setup), "Live rule");
  assert.equal(liveStudioRules(setupOf({ rules: { test: "Test rule", published: "", previous: "", publishedAt: "" } })), setupOf(null).rules.test);
  const block = studioTrainingBlock({ rules: liveStudioRules(setup), examples: setup.examples, kind: "coa" });
  assert.match(block, /Live rule/);
  assert.match(block, /Commodity/);
  assert.doesNotMatch(studioTrainingBlock({ rules: liveStudioRules(setup), examples: setup.examples, kind: "tds" }), /coa\.pdf/);
});
