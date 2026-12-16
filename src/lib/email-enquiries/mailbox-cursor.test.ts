import assert from "node:assert/strict";
import test from "node:test";
import { freshUids, openingUid } from "./mailbox-cursor";

test("the first check stops at the mail already in the box", () => {
  assert.equal(openingUid(420), 419);
  assert.equal(openingUid(1), 0);
  assert.equal(openingUid(0), 0);
});

test("only ids newer than the marker are taken, oldest first, and the batch is capped", () => {
  assert.deepEqual(freshUids(10, [12, 8, 11, 10, 15]), [11, 12, 15]);
  assert.deepEqual(freshUids(10, [11, 12, 13, 14], 2), [11, 12]);
});
