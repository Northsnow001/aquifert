import assert from "node:assert/strict";
import test from "node:test";
import { emailDeskOwnsBuyerMail } from "./pi-draft";

test("a buyer letter with no Trade ID stays on the email enquiry desk", () => {
  assert.equal(emailDeskOwnsBuyerMail(""), true);
  assert.equal(emailDeskOwnsBuyerMail("136"), false);
});
