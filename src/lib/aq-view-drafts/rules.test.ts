import assert from "node:assert/strict";
import test from "node:test";
import { conflictAgainst, draftKey, emptyDraftBook, newerDraft, nextDraft, rememberVersion } from "./rules";

test("a draft newer than the published note is offered for restore", () => {
  const draft = nextDraft(null, { key: "u:analysis:an-1", userId: "u", author: "Desk", kind: "analysis", itemId: "an-1", state: { title: "Urea" } }, "2026-12-21T12:00:00.000Z");
  assert.equal(newerDraft(draft, "2026-12-21T10:00:00.000Z"), true);
  assert.equal(newerDraft({ ...draft, publishedAt: "2026-12-21T12:05:00.000Z" }, "2026-12-21T12:05:00.000Z"), false);
});

test("a second session cannot overwrite a newer draft without a conflict", () => {
  const first = nextDraft(null, { key: draftKey("u", "analysis", "an-1"), userId: "u", author: "Desk", kind: "analysis", itemId: "an-1", state: { title: "One" } }, "2026-12-21T12:00:00.000Z");
  const second = nextDraft(first, { key: first.key, userId: "u", author: "Desk", kind: "analysis", itemId: "an-1", state: { title: "Two" } }, "2026-12-21T12:01:00.000Z");
  assert.equal(conflictAgainst(second, first.version), true);
  assert.equal(conflictAgainst(second, second.version), false);
});

test("each autosave keeps a recoverable version", () => {
  const draft = nextDraft(null, { key: "u:hedge:h-1", userId: "u", author: "Desk", kind: "hedge", itemId: "h-1", state: { title: "Hedge" } }, "2026-12-21T12:00:00.000Z");
  const book = rememberVersion(emptyDraftBook(), draft, "autosaved");
  assert.equal(book.versions[0]?.state.title, "Hedge");
  assert.equal(book.audit[0]?.action, "autosaved");
});
