import assert from "node:assert/strict";
import test from "node:test";
import {
  channelAvailability,
  chooseChannels,
  emptyWhatsAppOnboarding,
  isWhatsAppStop,
  onboardingOf,
  supplierMessageBlock,
  validInternationalNumber,
  whatsappRoutable,
  type SupplierChannel,
  type WhatsAppOnboarding,
} from "./supplier-channel";

const optedIn: WhatsAppOnboarding = {
  ...emptyWhatsAppOnboarding(),
  number: "+447700900123",
  verified: true,
  consent: true,
  preferredChannels: ["whatsapp", "email", "wechat"] satisfies SupplierChannel[],
  state: "opted_in",
};

test("a supplier is not WhatsApp-routable until number, verification, consent and approval are in place", () => {
  assert.equal(validInternationalNumber("07700900123"), false);
  assert.equal(validInternationalNumber("+447700900123"), true);
  assert.equal(whatsappRoutable({ approved: true, onboarding: emptyWhatsAppOnboarding() }).ok, false);
  assert.equal(whatsappRoutable({ approved: false, onboarding: optedIn }).ok, false);
  assert.equal(whatsappRoutable({ approved: true, onboarding: optedIn }).ok, true);
  assert.equal(whatsappRoutable({ approved: true, onboarding: { ...optedIn, optedOut: true } }).ok, false);
});

test("an RFQ goes once on the preferred usable channel", () => {
  const availability = channelAvailability({
    approved: true,
    email: "mill@example.com",
    wechatOpenid: "oid-1",
    onboarding: optedIn,
  });
  const decision = chooseChannels(availability, optedIn);
  assert.deepEqual(decision.channels, ["whatsapp"]);
  assert.equal(decision.unreachable, false);
});

test("a missing preferred channel falls back to the next configured channel", () => {
  const onboarding: WhatsAppOnboarding = { ...optedIn, preferredChannels: ["whatsapp", "email"], verified: false, consent: false };
  const availability = channelAvailability({
    approved: true,
    email: "mill@example.com",
    wechatOpenid: "",
    onboarding,
  });
  const decision = chooseChannels(availability, onboarding);
  assert.deepEqual(decision.channels, ["email"]);
  assert.equal(decision.fallbackFrom, "whatsapp");
});

test("a supplier with no usable channel is unreachable", () => {
  const availability = channelAvailability({
    approved: true,
    email: "",
    wechatOpenid: "",
    onboarding: emptyWhatsAppOnboarding(),
  });
  const decision = chooseChannels(availability, emptyWhatsAppOnboarding());
  assert.equal(decision.unreachable, true);
  assert.deepEqual(decision.channels, []);
});

test("multi-channel sending happens only when it is configured", () => {
  const onboarding: WhatsAppOnboarding = { ...optedIn, multiChannel: true, preferredChannels: ["whatsapp", "email"] };
  const availability = channelAvailability({
    approved: true,
    email: "mill@example.com",
    wechatOpenid: "",
    onboarding,
  });
  assert.deepEqual(chooseChannels(availability, onboarding).channels, ["whatsapp", "email"]);
});

test("buyer identity and buyer price are blocked in a supplier message", () => {
  assert.match(supplierMessageBlock({ text: "Please quote for Greek fert", buyerCompany: "Greek fert" }), /buyer company/);
  assert.match(supplierMessageBlock({ text: "Buyer price 540", buyerPrice: 540 }), /buyer price/);
  assert.equal(supplierMessageBlock({ text: "Please quote urea 5000 MT CFR China", buyerCompany: "Greek fert", buyerPrice: 540 }), "");
});

test("STOP is treated as an opt-out", () => {
  assert.equal(isWhatsAppStop("STOP"), true);
  assert.equal(isWhatsAppStop("please quote"), false);
  assert.equal(onboardingOf({ number: "+447700900123", optedOut: true }).state, "opted_out");
});
