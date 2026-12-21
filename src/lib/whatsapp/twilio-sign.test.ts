import assert from "node:assert/strict";
import test from "node:test";
import { twilioSignature, twilioSignatureOk } from "./twilio-sign";

test("a Twilio webhook signature matches the URL and sorted fields", () => {
  const token = "test-token";
  const url = "https://www.aquifert.com/api/trade/whatsapp";
  const params = { Body: "YES", From: "whatsapp:+447700900123" };
  const signature = twilioSignature(token, url, params);
  assert.equal(twilioSignatureOk(token, url, params, signature), true);
  assert.equal(twilioSignatureOk(token, url, params, "nope"), false);
});
