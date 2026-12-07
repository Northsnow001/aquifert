"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { CalendarClock, CheckCircle2, CircleAlert, FileText, MessageSquare, Phone, Send, X } from "lucide-react";
import { sendContactMessage } from "@/app/hub/(one)/contact/actions";
import { track } from "@/lib/analytics";
import { areaClass, btnPrimary, fieldClass, labelClass, noticeError, noticeOk } from "@/components/app/form";
import { CmsField, CmsSectionField, CmsTip, useCmsSectionValue } from "@/components/cms-preview";
import type { SiteContent } from "@/lib/site-content/schema";
import { CalendlyFrame } from "@/components/hub/calendly-frame";

type View = "cards" | "meeting" | "message";
type Channels = SiteContent["hubContact"]["channels"];
type FormCopy = SiteContent["hubContact"]["form"];

export function ContactBoard({
  name,
  email,
  topic = "",
  eyebrow = "",
  title = "Trade Desk",
  intro = "Choose how you want to reach the Aquifert Trade Desk.",
  tip = "",
  channels,
  form,
}: {
  name: string;
  email: string;
  topic?: string;
  eyebrow?: string;
  title?: string;
  intro?: string;
  tip?: string;
  channels: Channels;
  form: FormCopy;
}) {
  const [view, setView] = useState<View>(topic ? "message" : "cards");
  const [about, setAbout] = useState(topic);
  const [sent, setSent] = useState<"remote" | "local" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (view !== "meeting") return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setView("cards");
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [view]);

  const whatsapp = useCmsSectionValue("channels", "whatsappLink", channels.whatsappLink);
  const buyLink = useCmsSectionValue("channels", "buyLink", channels.buyLink);
  const tile = "aq-card aq-lift group flex flex-col gap-3 p-5 text-left no-underline";
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div>
        <CmsField field="eyebrow" text={eyebrow} as="p" className="mb-1 text-[12px] font-bold uppercase tracking-[0.14em] text-teal-700" />
        <h1 className="flex items-center gap-1 text-[26px] font-semibold tracking-[-0.02em] text-ink md:text-[30px]">
          <CmsField field="title" text={title} as="span" />
          <CmsTip text={tip} label={title} />
        </h1>
        <CmsField field="description" text={intro} as="p" className="mt-1 text-[15.5px] text-mid" />
      </div>

      <div className="aq-stagger grid gap-3 sm:grid-cols-2">
        <a href={whatsapp || channels.whatsappLink} target="_blank" rel="noopener noreferrer" className={tile}>
          <span className="aq-chip flex h-10 w-10 items-center justify-center rounded-xl text-white">
            <MessageSquare className="h-[18px] w-[18px]" />
          </span>
          <div>
            <h2 className="text-[17px] font-semibold text-ink"><CmsSectionField section="channels" field="whatsappTitle" text={channels.whatsappTitle} as="span" /></h2>
            <CmsSectionField section="channels" field="whatsappBody" text={channels.whatsappBody} as="p" className="mt-1 text-[15px] leading-relaxed text-mid" />
          </div>
          <span className="mt-auto inline-flex items-center gap-1.5 text-[15px] font-semibold text-[#2f8a66]">
            <Phone className="h-4 w-4" /> <CmsSectionField section="channels" field="whatsappAction" text={channels.whatsappAction} as="span" />
          </span>
        </a>

        <button type="button" onClick={() => setView("meeting")} className={`${tile} ${view === "meeting" ? "ring-2 ring-blue/30" : ""}`}>
          <span className="aq-chip aq-chip-blue flex h-10 w-10 items-center justify-center rounded-xl text-white">
            <CalendarClock className="h-[18px] w-[18px]" />
          </span>
          <div>
            <h2 className="text-[17px] font-semibold text-ink"><CmsSectionField section="channels" field="meetingTitle" text={channels.meetingTitle} as="span" /></h2>
            <CmsSectionField section="channels" field="meetingBody" text={channels.meetingBody} as="p" className="mt-1 text-[15px] leading-relaxed text-mid" />
          </div>
          <span className="mt-auto inline-flex items-center gap-1.5 text-[15px] font-semibold text-blue">
            <CalendarClock className="h-4 w-4" /> <CmsSectionField section="channels" field="meetingAction" text={channels.meetingAction} as="span" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSent(null);
            setError(null);
            setView("message");
          }}
          className={`${tile} ${view === "message" ? "ring-2 ring-[#d9951f]/35" : ""}`}
        >
          <span className="aq-chip aq-chip-amber flex h-10 w-10 items-center justify-center rounded-xl text-white">
            <Send className="h-[18px] w-[18px]" />
          </span>
          <div>
            <h2 className="text-[17px] font-semibold text-ink"><CmsSectionField section="channels" field="messageTitle" text={channels.messageTitle} as="span" /></h2>
            <CmsSectionField section="channels" field="messageBody" text={channels.messageBody} as="p" className="mt-1 text-[15px] leading-relaxed text-mid" />
          </div>
          <span className="mt-auto inline-flex items-center gap-1.5 text-[15px] font-semibold text-[#b87a12]">
            <Send className="h-4 w-4" /> <CmsSectionField section="channels" field="messageAction" text={channels.messageAction} as="span" />
          </span>
        </button>

        <Link href={buyLink || channels.buyLink || "/hub/order-desk?tab=desk"} className={tile}>
          <span className="aq-chip aq-chip-blue flex h-10 w-10 items-center justify-center rounded-xl text-white">
            <FileText className="h-[18px] w-[18px]" />
          </span>
          <div>
            <h2 className="text-[17px] font-semibold text-ink"><CmsSectionField section="channels" field="buyTitle" text={channels.buyTitle} as="span" /></h2>
            <CmsSectionField section="channels" field="buyBody" text={channels.buyBody} as="p" className="mt-1 text-[15px] leading-relaxed text-mid" />
          </div>
          <span className="mt-auto inline-flex items-center gap-1.5 text-[15px] font-semibold text-blue">
            <FileText className="h-4 w-4" /> <CmsSectionField section="channels" field="buyAction" text={channels.buyAction} as="span" />
          </span>
        </Link>
      </div>

      {view === "meeting" ? (
        <div
          className="aq-backdrop fixed inset-0 z-[80] flex items-end justify-center bg-[#0b1e2d]/45 sm:items-center sm:p-4"
          role="presentation"
          onClick={() => setView("cards")}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="meeting-title"
            className="aq-sheet flex h-[92dvh] w-full max-w-[980px] flex-col overflow-hidden rounded-t-[22px] bg-surface shadow-2xl sm:h-[min(85vh,780px)] sm:rounded-[22px]"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <h2 id="meeting-title" className="text-[17px] font-semibold text-ink"><CmsSectionField section="channels" field="meetingDialog" text={channels.meetingDialog} as="span" /></h2>
              <button type="button" onClick={() => setView("cards")} className="rounded-full bg-s3 p-1.5 text-mid hover:text-ink" aria-label="Close scheduler">
                <X className="h-4 w-4" />
              </button>
            </header>
            <CalendlyFrame name={name} email={email} className="min-h-0 flex-1" />
          </section>
        </div>
      ) : null}

      {view === "message" ? (
        <section className="aq-card aq-rise max-w-3xl p-5 md:p-6">
          <header className="flex items-center justify-between">
            <div>
              <h2 className="text-[17px] font-semibold text-ink"><CmsSectionField section="form" field="title" text={form.title} as="span" /></h2>
              <CmsSectionField section="form" field="intro" text={form.intro} as="p" className="mt-0.5 text-[15px] text-mid" />
            </div>
            <button type="button" onClick={() => setView("cards")} className="rounded-full bg-s3 p-1.5 text-mid hover:text-ink" aria-label="Close contact form">
              <X className="h-4 w-4" />
            </button>
          </header>
          {sent ? (
            <p className={`${noticeOk} mt-5`}>
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              {sent === "remote"
                ? form.sent
                : form.captured}
            </p>
          ) : (
            <form
              className="mt-5 grid gap-4 sm:grid-cols-2"
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                setError(null);
                startTransition(async () => {
                  const body = String(data.get("message") ?? "");
                  const result = await sendContactMessage({
                    name: String(data.get("name") ?? ""),
                    email: String(data.get("email") ?? ""),
                    company: String(data.get("company") ?? ""),
                    message: about && body.trim() ? `About: ${about}\n\n${body}` : body,
                  });
                  if (!result.ok) {
                    setError(result.message);
                    return;
                  }
                  setSent(result.delivered ? "remote" : "local");
                  track("generate_lead", { form_name: "hub_contact" });
                });
              }}
            >
              <label className="block">
                <span className={labelClass}>{form.nameLabel}</span>
                <input name="name" required autoComplete="name" defaultValue={name} className={fieldClass} />
              </label>
              <label className="block">
                <span className={labelClass}>{form.emailLabel}</span>
                <input name="email" type="email" required autoComplete="email" defaultValue={email} className={fieldClass} />
              </label>
              <label className="block sm:col-span-2">
                <span className={labelClass}>{form.companyLabel}</span>
                <input name="company" autoComplete="organization" className={fieldClass} />
              </label>
              <div className="sm:col-span-2">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="contact-message" className="block text-[14.5px] font-medium text-mid">
                    {form.messageLabel}
                  </label>
                  {about ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-light py-0.5 pl-2.5 pr-1 text-[13px] font-semibold text-blue">
                      About: {about}
                      <button type="button" onClick={() => setAbout("")} aria-label={`Remove the ${about} topic`} className="rounded-full p-0.5 hover:bg-blue/10">
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ) : null}
                </div>
                <textarea
                  id="contact-message"
                  name="message"
                  required
                  rows={5}
                  autoFocus={Boolean(topic)}
                  placeholder={about ? form.topicPrompt.replace("{topic}", about.toLowerCase()) : form.placeholder}
                  className={areaClass}
                />
                {about ? <p className="mt-1.5 text-[13px] text-dim">{form.topicNote}</p> : null}
              </div>
              {error ? (
                <p className={`${noticeError} sm:col-span-2`}>
                  <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /> {error}
                </p>
              ) : null}
              <div className="flex justify-end sm:col-span-2">
                <button type="submit" disabled={pending} className={`${btnPrimary} w-full sm:w-auto`}>
                  <Send className="h-4 w-4" />
                  {pending ? form.sendingLabel : form.sendLabel}
                </button>
              </div>
            </form>
          )}
        </section>
      ) : null}
    </div>
  );
}
