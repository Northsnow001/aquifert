import assert from "node:assert/strict";
import test from "node:test";
import { formatSender, mailFailureMessage, resendFailureMessage } from "./mail-failure";

const delivery = { fromName: "Aquifert", replyTo: "noreply@aquifert.com" };

test("a display name is not wrapped around an address that already has one", () => {
  assert.equal(formatSender(delivery, "mol@aquifert.com"), "Aquifert <mol@aquifert.com>");
  assert.equal(formatSender(delivery, "Aquifert <mol@aquifert.com>"), "Aquifert <mol@aquifert.com>");
  assert.equal(formatSender({ ...delivery, fromName: "" }, "Aquifert <mol@aquifert.com>"), "Aquifert <mol@aquifert.com>");
});

test("a mail refusal keeps the provider reason and drops a timeout into a plain sentence", () => {
  assert.equal(mailFailureMessage(new Error("550 5.1.1 Recipient address rejected")), "550 5.1.1 Recipient address rejected");
  const timeout = new Error("The operation was aborted due to timeout");
  timeout.name = "TimeoutError";
  assert.match(mailFailureMessage(timeout), /did not answer in time/);
  assert.match(mailFailureMessage(new Error("535 password rejected for the mailbox")), /sender settings/);
  assert.equal(
    resendFailureMessage(JSON.stringify({ message: "Attachment content must be a base64-encoded string." })),
    "Attachment content must be a base64-encoded string.",
  );
});
