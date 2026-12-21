"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { inviteSupplierWhatsAppAction, recordSupplierWhatsAppConsentAction, saveSupplierWhatsAppAction } from "@/app/admin/(console)/trade/actions";
import { btnSecondary, field, label } from "@/components/admin/ui";
import type { TradeSupplier } from "@/lib/trade/types";
import { emptyWhatsAppOnboarding, type SupplierChannel } from "@/lib/whatsapp/supplier-channel";

const CHANNELS: SupplierChannel[] = ["whatsapp", "email", "wechat"];

export function WhatsAppOnboard({ supplier }: { supplier: TradeSupplier }) {
  const current = supplier.whatsappOnboarding ?? emptyWhatsAppOnboarding();
  const [pending, start] = useTransition();
  const [number, setNumber] = useState(current.number || supplier.whatsappE164 || "");
  const [preferred, setPreferred] = useState<SupplierChannel[]>(current.preferredChannels.length ? current.preferredChannels : ["wechat", "email", "whatsapp"]);
  const [multi, setMulti] = useState(current.multiChannel);
  const [consent, setConsent] = useState(current.consent);
  const [source, setSource] = useState(current.consentSource || "desk");

  const move = (channel: SupplierChannel, direction: -1 | 1) => {
    setPreferred((list) => {
      const index = list.indexOf(channel);
      const next = index + direction;
      if (index < 0 || next < 0 || next >= list.length) return list;
      const copy = [...list];
      [copy[index], copy[next]] = [copy[next], copy[index]];
      return copy;
    });
  };

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-s2/60 p-4">
      <h3 className="text-[12px] font-semibold uppercase tracking-[0.12em] text-dim">WhatsApp</h3>
      <p className="text-[12.5px] leading-relaxed text-mid">
        Status: {current.state.replace("_", " ")}. Consent {current.consent ? `recorded ${current.consentAt || ""}` : "is missing"}. Number {current.verified ? "verified" : "not verified"}.
      </p>
      <label className={label} htmlFor="wa-number">
        WhatsApp number
      </label>
      <input id="wa-number" value={number} onChange={(event) => setNumber(event.target.value)} className={`${field} h-10 w-full`} placeholder="+44…" />
      <p className={label}>Preferred channels</p>
      <ul className="space-y-1">
        {preferred.map((channel) => (
          <li key={channel} className="flex items-center justify-between rounded-lg bg-white px-2 py-1 text-[13px]">
            <span className="capitalize">{channel}</span>
            <span className="flex gap-1">
              <button type="button" className="px-1 text-dim" onClick={() => move(channel, -1)}>
                Up
              </button>
              <button type="button" className="px-1 text-dim" onClick={() => move(channel, 1)}>
                Down
              </button>
            </span>
          </li>
        ))}
      </ul>
      <label className="flex items-start gap-2 text-[13px] text-ink">
        <input type="checkbox" className="mt-1" checked={multi} onChange={(event) => setMulti(event.target.checked)} />
        Send on every usable preferred channel
      </label>
      <label className="flex items-start gap-2 text-[13px] text-ink">
        <input type="checkbox" className="mt-1" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
        WhatsApp consent recorded
      </label>
      <input value={source} onChange={(event) => setSource(event.target.value)} className={`${field} h-9 w-full`} placeholder="Consent source" />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={btnSecondary}
          disabled={pending}
          onClick={() =>
            start(async () => {
              const result = await saveSupplierWhatsAppAction({ id: supplier.id, number, preferredChannels: preferred, multiChannel: multi, consent, consentSource: source });
              if (!result.ok) toast.error(result.error);
              else toast.success("WhatsApp details saved.");
            })
          }
        >
          Save WhatsApp
        </button>
        <button
          type="button"
          className={btnSecondary}
          disabled={pending}
          onClick={() =>
            start(async () => {
              const result = await inviteSupplierWhatsAppAction(supplier.id);
              if (!result.ok) toast.error(result.error);
              else toast.success("WhatsApp invite sent. They must reply YES to confirm the number.");
            })
          }
        >
          Invite on WhatsApp
        </button>
        <button
          type="button"
          className={btnSecondary}
          disabled={pending}
          onClick={() =>
            start(async () => {
              const result = await recordSupplierWhatsAppConsentAction(supplier.id, source);
              if (!result.ok) toast.error(result.error);
              else toast.success("Consent and number recorded.");
            })
          }
        >
          Record offline consent
        </button>
      </div>
    </section>
  );
}
