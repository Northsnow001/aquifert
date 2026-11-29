"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { saveWelcomeAction } from "@/app/hub/aq-zero/actions";
import {
  BUSINESS_TYPES, CHANNELS, COUNTRIES, DASHBOARD_SECTIONS, FREQUENCIES, ORIGINS, PORTS, REGIONS, TOPICS,
  profileComplete, type WelcomeAnswers,
} from "@/lib/aq-zero/welcome";

export function PreferencesForm({ initial, products }: { initial: WelcomeAnswers; products: { id: string; name: string }[] }) {
  const router = useRouter();
  const [answers, setAnswers] = useState(initial);
  const [saved, setSaved] = useState(true);
  const [pending, start] = useTransition();
  const toggle = (group: keyof WelcomeAnswers, value: string) => {
    setSaved(false);
    setAnswers((current) => {
      const list = current[group];
      return { ...current, [group]: list.includes(value) ? list.filter((item) => item !== value) : [...list, value] };
    });
  };
  const chips = (group: keyof WelcomeAnswers, labels: readonly string[]) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
      {labels.map((label) => <button key={label} type="button" className="aqz-chip" aria-pressed={answers[group].includes(label)} onClick={() => toggle(group, label)}>{label}</button>)}
    </div>
  );
  return (
    <div className="aqz-grid" style={{ gridTemplateColumns: "minmax(0,1.4fr) minmax(260px,0.8fr)" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <section className="aqz-card" style={{ padding: 18 }}><h2>Your business</h2>{chips("biz", BUSINESS_TYPES)}{chips("ctry", COUNTRIES)}</section>
        <section className="aqz-card" style={{ padding: 18 }}>
          <h2>Products</h2>
          {products.length === 0 ? <p>No catalogue product is visible yet.</p> : chips("prod", products.map((product) => product.name))}
        </section>
        <section className="aqz-card" style={{ padding: 18 }}><h2>Markets and regions</h2>{chips("orig", ORIGINS)}{chips("reg", REGIONS)}{chips("port", PORTS)}</section>
        <section className="aqz-card" style={{ padding: 18 }}>
          <h2>Dashboard</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
            {DASHBOARD_SECTIONS.map((section) => <button key={section.id} type="button" className="aqz-chip" aria-pressed={answers.mod.includes(section.id)} onClick={() => toggle("mod", section.id)}>{section.label}</button>)}
          </div>
        </section>
        <section className="aqz-card" style={{ padding: 18 }}><h2>Weekly updates</h2>{chips("chan", CHANNELS.map((channel) => channel.id))}{chips("top", TOPICS)}{chips("freq", FREQUENCIES)}</section>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="aqz-btn aqz-btn-ghost" onClick={() => { setAnswers(initial); setSaved(true); }}>Undo changes</button>
          <button type="button" className="aqz-btn" disabled={pending} onClick={() => start(async () => {
            const result = await saveWelcomeAction(answers);
            if (!result.ok) {
              toast.error(result.message);
              return;
            }
            setSaved(true);
            toast.success("Saved. This week now reflects your choices.");
            router.refresh();
          })}>Save preferences</button>
          <Link className="aqz-btn aqz-btn-ghost" href="/hub/aq-zero/preferences?welcome=1">Replay the welcome tour</Link>
        </div>
        <p style={{ color: "var(--aqz-muted)" }}>{saved ? "All changes saved." : "You have unsaved changes."} Profile {profileComplete(answers)}% complete.</p>
      </div>
      <aside className="aqz-card" style={{ padding: 18, alignSelf: "start" }}>
        <div className="aqz-eyb">LIVE PREVIEW</div>
        <h2 style={{ marginTop: 6 }}>This week</h2>
        <p style={{ marginTop: 8 }}>{answers.mod.length ? answers.mod.join(", ") : "No dashboard section selected."}</p>
        <p style={{ marginTop: 8 }}>{answers.prod.length ? answers.prod.join(", ") : "No product selected."}</p>
      </aside>
    </div>
  );
}
