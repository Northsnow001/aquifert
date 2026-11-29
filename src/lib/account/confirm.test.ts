import assert from "node:assert/strict";
import test from "node:test";
import { deletionConfirmed } from "./confirm";

test("deletion needs the member's own email and the confirmation box", () => {
  assert.equal(deletionConfirmed("Ada@Aquifert.com", "ada@aquifert.com", "yes", "DELETE"), true);
  assert.equal(deletionConfirmed("ada@aquifert.com", "ada@aquifert.com", "", "DELETE"), false);
  assert.equal(deletionConfirmed("ada@aquifert.com", "ada@aquifert.com", "yes", "delete"), true);
  assert.equal(deletionConfirmed("ada@aquifert.com", "ada@aquifert.com", "yes", ""), false);
  assert.equal(deletionConfirmed("other@aquifert.com", "ada@aquifert.com", "yes", "DELETE"), false);
  assert.equal(deletionConfirmed("ada@aquifert.com", "", "yes", "DELETE"), false);
});
