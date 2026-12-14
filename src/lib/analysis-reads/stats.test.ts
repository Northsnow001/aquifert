import assert from "node:assert/strict";
import test from "node:test";
import { analysisReadCounts, peopleCount } from "./stats";

test("AQ View counts each member once, on the note and across the desk", () => {
  const counts = analysisReadCounts([
    { userId: "a", noteId: "one", at: "2026-12-01T00:00:00.000Z", admin: false },
    { userId: "a", noteId: "one", at: "2026-12-02T00:00:00.000Z", admin: false },
    { userId: "a", noteId: "two", at: "2026-12-02T00:00:00.000Z", admin: false },
    { userId: "b", noteId: "one", at: "2026-12-03T00:00:00.000Z", admin: false },
    { userId: "desk", noteId: "one", at: "2026-12-03T00:00:00.000Z", admin: true },
  ]);
  assert.equal(counts.people, 2);
  assert.equal(counts.byNote.get("one"), 2);
  assert.equal(counts.byNote.get("two"), 1);
  assert.equal(peopleCount(1), "1 person");
  assert.equal(peopleCount(2), "2 people");
});
