import { brandedHtml, brandedText, DESK_EMAIL, escapeHtml, firstName, inline, SITE_URL, type BrandedEmail } from "@/lib/email/brand";
import { displayRfqCode } from "@/lib/trade/rfq-code";

export type ComposedEmail = { subject: string; html: string; text: string };

const compose = (subject: string, email: BrandedEmail): ComposedEmail => ({ subject, html: brandedHtml(email), text: brandedText(email) });

const mailto = (desk: string, subject: string) => `mailto:${desk}?subject=${encodeURIComponent(subject)}`;

export function buyerWhatsAppInviteEmail(input: {
  name: string;
  company: string;
  link: string;
  deskNumber?: string;
  deskEmail?: string;
}): ComposedEmail {
  const desk = input.deskEmail?.trim() || DESK_EMAIL;
  const first = firstName(input.name) || firstName(input.company) || "there";
  const number = input.deskNumber?.trim();
  return compose("Continue with Aquifert on WhatsApp", {
    title: "Our WhatsApp desk",
    preheader: "Here is our new WhatsApp desk — send a message to continue our conversation.",
    tagline: "Transparent Global Fertiliser Access",
    eyebrow: "WhatsApp desk",
    heading: `Hi ${first}`,
    blocks: [
      {
        kind: "text",
        html: inline(
          number
            ? `Here is our new WhatsApp desk number (${escapeHtml(number)}). Kindly send us a message to continue our conversation.`
            : "Here is our new WhatsApp desk. Kindly send us a message to continue our conversation.",
        ),
      },
      { kind: "button", label: "Continue on WhatsApp", href: input.link },
      {
        kind: "callout",
        html: inline("Tap the button, send the pre-filled message, and we will pick up from there on this chat."),
      },
    ],
    footerNote: "You received this because Aquifert invited you as a fertiliser buyer.",
    deskEmail: desk,
  });
}

export function supplierWeChatInviteEmail(input: { name: string; company: string; deskEmail?: string }): ComposedEmail {
  const desk = input.deskEmail?.trim() || DESK_EMAIL;
  const first = firstName(input.name) || firstName(input.company) || "there";
  return compose("Join the Aquifert supplier network on WeChat", {
    title: "Join the Aquifert supplier network",
    preheader: "Scan your personal QR code to follow Aquifert on WeChat and receive RFQs.",
    tagline: "Transparent Global Fertiliser Access",
    eyebrow: "Supplier onboarding",
    heading: `Hello ${first}`,
    blocks: [
      {
        kind: "text",
        html: inline(
          "Aquifert Solution sources fertiliser for international buyers. We would like to add **you** to our supplier network so we can send weekly price requests and RFQs on WeChat.",
        ),
      },
      {
        kind: "steps",
        title: "Registration takes less than a minute",
        items: [
          "Open WeChat and tap **Scan**.",
          "Scan the QR code in this email (or the attached image).",
          "Tap **Follow**. You will receive a welcome message from Aquifert.",
        ].map(inline),
      },
      {
        kind: "text",
        html: `<img src="cid:wechat-qr" alt="Your personal Aquifert WeChat QR code" width="200" height="200" style="display:block;margin:0 auto;border:1px solid #E4EAEF;border-radius:12px;" />`,
      },
      {
        kind: "callout",
        html: inline("This QR code is personal to you. Please do not forward it. Reading this on your phone? Take a screenshot, open WeChat, tap Scan, then choose the screenshot from your photos."),
      },
    ],
    footerNote: "You received this because Aquifert invited you as a fertiliser supplier.",
    deskEmail: desk,
  });
}

export function analyticsWaitlistEmail(input: { name: string; deskEmail?: string }): ComposedEmail {
  const desk = input.deskEmail?.trim() || DESK_EMAIL;
  const first = firstName(input.name);
  return compose("You are on the AQ Flow waitlist", {
    title: "You are on the AQ Flow waitlist",
    preheader: "Thank you for joining the AQ Flow waitlist. The trade desk will be in touch when we are live.",
    tagline: "Advisory for the Global Market",
    eyebrow: "AQ Flow · Waitlist confirmed",
    heading: first ? `You are on the list, ${first}` : "You are on the list",
    blocks: [
      {
        kind: "text",
        html: inline(
          "Thank you for registering your interest in **AQ Flow**, trader-level market analysis for the fertiliser market. PRA data, trade flows, port lineups, freight benchmarks and the daily brief, with no physical trading.",
        ),
      },
      {
        kind: "steps",
        title: "What happens next",
        items: [
          "Your place is held. Nothing else is needed from you today.",
          "The trade desk will come back to you when AQ Flow is live.",
          "We will walk you through the modules and confirm pricing before anything is billed.",
        ].map(inline),
      },
      { kind: "button", label: "Talk to the trade desk", href: mailto(desk, "AQ Flow question") },
      { kind: "note", html: inline("Questions in the meantime? Reply to this email or write to the desk. We read everything.") },
    ],
    footerNote: "You received this email because you joined the AQ Flow waitlist.",
    deskEmail: desk,
  });
}

const SUPABASE_GREETING = "Hello{{ if .Data.name }} {{ .Data.name }}{{ end }}";

const CODE_INTRO =
  "use the code below to confirm your email and continue to Aquifert ONE. Enter it on the verification screen in your browser. There is no link to click.";

/** The verification email people actually receive. Supabase is not asked to send this, so its default sign-in link is never used. */
export function verificationCodeEmail(input: { name?: string; email: string; code: string }): ComposedEmail {
  const name = input.name?.trim() ?? "";
  const greeting = name ? `Hello ${name}` : "Hello";
  return compose("Your Aquifert verification code", {
    title: "Your Aquifert verification code",
    preheader: "Your Aquifert verification code is inside. It expires in about an hour.",
    tagline: "Transparent Global Fertiliser Access",
    eyebrow: "Security check",
    heading: "Confirm your email address",
    blocks: [
      { kind: "text", html: inline(`${greeting}, ${CODE_INTRO}`) },
      { kind: "code", label: "Verification code", code: input.code },
      {
        kind: "note",
        html: inline(
          `The code expires in **about an hour**. If you did not request it, you can ignore this email. Never share this code with anyone, including Aquifert staff.\nSent to ${input.email.trim()}`,
        ),
      },
    ],
    footerNote: "This is an automated security message. Please do not reply.",
  });
}

/** Goes straight to our reset page; the token is only redeemed when the new password is saved. */
const RESET_LINK = "{{ .SiteURL }}/reset-password?token_hash={{ .TokenHash }}&type=recovery";
const INVITE_LINK = "{{ .SiteURL }}/set-password?token_hash={{ .TokenHash }}&type=invite";

/**
 * Password resets and invitations are still sent by Supabase Auth, so these are pasted into Supabase
 * (Authentication → Email Templates). Sign-in codes are sent by Aquifert mail instead, which keeps
 * Supabase's default "Your sign-in link" template from ever going out.
 * Placeholders use Supabase's {{ .Token }} / {{ .TokenHash }} syntax;
 * {{ .SiteURL }} is the Site URL under Authentication → URL Configuration.
 */
export function supabaseAuthTemplates() {
  const verification = compose("Your Aquifert verification code", {
    title: "Your Aquifert verification code",
    preheader: "Your Aquifert verification code is inside. It expires in about an hour.",
    tagline: "Transparent Global Fertiliser Access",
    eyebrow: "Security check",
    heading: "Confirm your email address",
    blocks: [
      {
        kind: "text",
        html: inline(
          `${SUPABASE_GREETING}, ${CODE_INTRO}`,
        ),
      },
      { kind: "code", label: "Verification code", code: "{{ .Token }}" },
      {
        kind: "note",
        html: inline(
          "The code expires in **about an hour**. If you did not request it, you can ignore this email. Never share this code with anyone, including Aquifert staff.\nSent to {{ .Email }}",
        ),
      },
    ],
    footerNote: "This is an automated security message. Please do not reply.",
  });
  const reset = compose("Reset your Aquifert password", {
    title: "Reset your Aquifert password",
    preheader: "A link to reset your Aquifert password is inside. It expires in about an hour.",
    tagline: "Transparent Global Fertiliser Access",
    eyebrow: "Account recovery",
    heading: "Reset your password",
    blocks: [
      {
        kind: "text",
        html: inline(
          `${SUPABASE_GREETING}, we received a request to reset the password on your Aquifert ONE account. Choose a new password using the button below. The link is valid for **about an hour**.`,
        ),
      },
      { kind: "button", label: "Reset my password", href: RESET_LINK, tone: "teal" },
      {
        kind: "note",
        html: `Button not working? Paste this link into your browser:<br><a href="${escapeHtml(RESET_LINK)}" style="color:#31648F; word-break:break-all;">${escapeHtml(RESET_LINK)}</a>`,
      },
      {
        kind: "callout",
        html: inline("If you did not ask for a reset, your password is unchanged and you can ignore this email. Consider signing in and changing your password as a precaution."),
      },
      { kind: "note", html: "Sent to {{ .Email }}" },
    ],
    footerNote: "This is an automated security message. Please do not reply.",
  });
  const invite = compose("You are invited to Aquifert ONE", {
    title: "You are invited to Aquifert ONE",
    preheader: "Set a password to finish opening your Aquifert account. The link expires in about a day.",
    tagline: "Transparent Global Fertiliser Access",
    eyebrow: "Account invitation",
    heading: "Finish setting up your account",
    blocks: [
      {
        kind: "text",
        html: inline(
          `${SUPABASE_GREETING}, an Aquifert admin created an account for you. Use the button below to choose a password. After that, sign in with this email and the password you set.`,
        ),
      },
      { kind: "button", label: "Set my password", href: INVITE_LINK, tone: "teal" },
      {
        kind: "note",
        html: `Button not working? Paste this link into your browser:<br><a href="${escapeHtml(INVITE_LINK)}" style="color:#31648F; word-break:break-all;">${escapeHtml(INVITE_LINK)}</a>`,
      },
      {
        kind: "callout",
        html: inline("If you were not expecting this invitation, you can ignore this email. The account stays unused until a password is set."),
      },
      { kind: "note", html: "Sent to {{ .Email }}" },
    ],
    footerNote: "This is an automated security message. Please do not reply.",
  });
  return { verification, reset, invite };
}

/** Messages arrive as "About: Topic" followed by a blank line when sent from a topic link. */
export function splitTopic(message: string, fallback = "General enquiry") {
  const match = message.match(/^About:\s*(.+?)\n\n([\s\S]*)$/);
  return match ? { topic: match[1].trim(), body: match[2].trim() } : { topic: fallback, body: message.trim() };
}

/** Mill mailbox only. Price is their RFQ quote — never the buyer indication. */
export function millFirmOfferEmail(input: {
  requestId: string;
  supplierName: string;
  product: string;
  specification?: string;
  quantityMt: number | null;
  packing: string;
  documentation: string;
  incoterm: string;
  destination: string;
  shipping: string;
  paymentTerms: string;
  priceLine: string;
}): ComposedEmail {
  const first = firstName(input.supplierName) || "there";
  const qty = input.quantityMt ? `${input.quantityMt} MT ` : "";
  const requestId = displayRfqCode(input.requestId);
  return compose(`Aquifert firm offer ${requestId} — ${input.product}`, {
    title: `Firm offer ${requestId}`,
    preheader: `${qty}${input.product}, specification ${input.specification?.trim() || "to confirm"}, at ${input.priceLine}. Reply if you can improve this offer.`,
    tagline: "Transparent Global Fertiliser Access",
    eyebrow: "Firm offer",
    heading: `Hello ${first}`,
    blocks: [
      {
        kind: "text",
        html: inline(
          `Please confirm this firm offer at **your quoted unit price**. Reply to this email if you can improve the offer.`,
        ),
      },
      {
        kind: "details",
        title: "Offer",
        sections: [
          {
            title: "Offer",
            rows: [
              ["Trade ID", requestId],
              ["Product", input.product],
              ["Specification", input.specification?.trim() || "to confirm"],
              ["Quantity", input.quantityMt ? `${input.quantityMt} MT` : ""],
              ["Packing", input.packing],
              ["Documents", input.documentation],
              ["Incoterm", input.incoterm],
              ["Destination", input.destination],
              ["Shipping", input.shipping],
              ["Payment / validity", input.paymentTerms],
              ["Price", input.priceLine],
            ],
          },
        ],
      },
    ],
    footerNote: "You received this because Aquifert selected your quote for this trade.",
    deskEmail: DESK_EMAIL,
  });
}

export function millSupplierPackEmail(input: {
  requestId: string;
  supplierName: string;
  product: string;
  specification?: string;
  quantityMt: number | null;
  priceLine: string;
}): ComposedEmail {
  const first = firstName(input.supplierName) || "there";
  const qty = input.quantityMt ? `${input.quantityMt} MT ` : "";
  const requestId = displayRfqCode(input.requestId);
  const specification = input.specification?.trim() || "to confirm";
  return compose(`Aquifert supplier documents ${requestId} — ${input.product}`, {
    title: `Supplier documents ${requestId}`,
    preheader: `${qty}${input.product} ${specification} at ${input.priceLine}. Purchase order, purchase contract and documentary instructions attached.`,
    tagline: "Transparent Global Fertiliser Access",
    eyebrow: "Supplier documents",
    heading: `Hello ${first}`,
    blocks: [
      {
        kind: "text",
        html: inline(
          `Please find attached the purchase order, purchase contract and documentary instructions for **${requestId}**. Product: **${input.product}**. Specification: **${specification}**. Price is **your quoted unit** (${input.priceLine}).`,
        ),
      },
    ],
    footerNote: "You received this because Aquifert selected your quote for this trade.",
    deskEmail: DESK_EMAIL,
  });
}

/** Short alert for the desk inbox. Rows are label, value. */
export function deskAlertEmail(input: { subject: string; heading: string; preheader: string; rows: Array<[string, string]> }): ComposedEmail {
  const rows = input.rows.filter(([, value]) => value.trim());
  return compose(input.subject, {
    title: input.heading,
    preheader: input.preheader,
    tagline: "Transparent Global Fertiliser Access",
    eyebrow: "Desk alert",
    heading: input.heading,
    blocks: [
      {
        kind: "details",
        title: "Details",
        sections: [{ title: "Details", rows }],
      },
    ],
    footerNote: "You received this because an event on Aquifert was addressed to the desk.",
    deskEmail: DESK_EMAIL,
  });
}

export function contactReceiptEmail(input: { name: string; reference: string; topic: string; message: string; deskEmail?: string }): ComposedEmail {
  const first = firstName(input.name);
  const snippet = input.message.replace(/\s+/g, " ").trim();
  return compose(`We have received your message — ${input.reference}`, {
    title: "We have received your message",
    preheader: "Thank you for contacting Aquifert. Your message is with the team and we will reply shortly.",
    tagline: "Transparent Global Fertiliser Access",
    eyebrow: "Message received",
    heading: first ? `Thank you, ${first}` : "Thank you",
    blocks: [
      {
        kind: "text",
        html: inline("Your message has landed with the Aquifert team. We reply to every enquiry personally, and you can expect to hear from us within **one working day**."),
      },
      {
        kind: "details",
        title: "Your enquiry",
        sections: [
          {
            title: "Your enquiry",
            rows: [
              ["Reference", input.reference],
              ["Topic", input.topic],
              ["Message", snippet.length > 280 ? `${snippet.slice(0, 277).trimEnd()}…` : snippet],
            ],
          },
        ],
      },
      { kind: "button", label: "Explore Aquifert ONE", href: SITE_URL, tone: "teal" },
      { kind: "note", html: inline("While you wait, the AQ ONE Hub is free to explore: daily market news, expert trader commentary and the Nitrogen Report tool.") },
    ],
    footerNote: "You received this email because you sent us a message through the Aquifert contact form.",
    deskEmail: input.deskEmail,
  });
}

/** The supplier's uploaded file, sent to the buyer. No supplier name, cost, or template. */
export function buyerQualityDocsEmail(input: { requestId: string; product: string; specification?: string; buyerName: string; documents: string[] }) {
  const code = displayRfqCode(input.requestId);
  const first = firstName(input.buyerName) || "there";
  const product = input.product.trim();
  const specification = input.specification?.trim() || (product ? "to confirm" : "");
  const named = [product, specification].filter(Boolean).join(", ");
  const list = input.documents.join(", ");
  return compose(`Documents for ${code}`, {
    title: "Documents for your enquiry",
    preheader: `${list}${named ? ` for ${named}` : ""}.`,
    tagline: "Transparent Global Fertiliser Access",
    eyebrow: code,
    heading: `Hi ${first}`,
    blocks: [
      {
        kind: "text",
        html: inline(named ? `Please find attached the ${list} for the ${named}.` : `Please find attached the ${list} for your enquiry.`),
      },
    ],
    footerNote: "Sent by the Aquifert desk with the documents for this enquiry.",
    signature: true,
  });
}
