import assert from "node:assert/strict";
import test from "node:test";
import { enquiryMailboxAddress, enquiryMailboxHost, enquiryMailboxLogin, enquiryMailboxPort, mailboxMatches } from "./mailbox-settings";

test("the enquiry reader defaults to the Hostinger inbox", () => {
  assert.equal(enquiryMailboxHost({}), "imap.hostinger.com");
  assert.equal(enquiryMailboxPort({}), 993);
  assert.equal(enquiryMailboxAddress({}), "info@aquifert.co");
  assert.equal(enquiryMailboxLogin({}), null);
  assert.deepEqual(enquiryMailboxLogin({ ENQUIRY_IMAP_PASS: "secret" }), {
    host: "imap.hostinger.com",
    port: 993,
    user: "info@aquifert.co",
    pass: "secret",
  });
});

test("hosting settings can point the reader at another inbox", () => {
  assert.equal(enquiryMailboxHost({ ENQUIRY_IMAP_HOST: "imap.example.com" }), "imap.example.com");
  assert.equal(enquiryMailboxAddress({ ENQUIRY_IMAP_USER: "desk@example.com" }), "desk@example.com");
  assert.equal(enquiryMailboxPort({ ENQUIRY_IMAP_PORT: "993" }), 993);
});

test("a mailbox marker is reused only for the same inbox", () => {
  const book = { mailboxReady: true, mailboxHost: "imap.hostinger.com", mailboxUser: "info@aquifert.co" };
  assert.equal(mailboxMatches(book, "imap.hostinger.com", "info@aquifert.co"), true);
  assert.equal(mailboxMatches(book, "mail.aquifert.com", "enquiry@aquifert.com"), false);
  assert.equal(mailboxMatches({ ...book, mailboxReady: false }, "imap.hostinger.com", "info@aquifert.co"), false);
  assert.equal(mailboxMatches({ mailboxReady: true, mailboxHost: "", mailboxUser: "" }, "imap.hostinger.com", "info@aquifert.co"), false);
});
