"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { saveWelcomeAction } from "@/app/hub/aq-zero/actions";
import {
  DASHBOARD_SECTIONS, WELCOME_RAIL,
  welcomeLists, type WelcomeAnswers, type WelcomeLists,
} from "@/lib/aq-zero/welcome";

export function WelcomeTour({ open, firstName, initial, products, lists = welcomeLists() }: { open: boolean; firstName: string; initial: WelcomeAnswers; products: { id: string; name: string; grade: string }[]; lists?: WelcomeLists }) {
  const params = useSearchParams();
  const replay = params.get("welcome") === "1";
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState(initial);
  const [pending, start] = useTransition();
  const [closed, setClosed] = useState(false);
  if (closed || (!open && !replay)) return null;
  const toggle = (group: keyof WelcomeAnswers, value: string) => {
    setAnswers((current) => {
      const list = current[group];
      return { ...current, [group]: list.includes(value) ? list.filter((item) => item !== value) : [...list, value] };
    });
  };
  const finish = () => start(async () => {
    const result = await saveWelcomeAction(answers);
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    setClosed(true);
    router.replace("/hub/aq-zero");
    router.refresh();
  });

  return (
    <div className="aqz-modal" role="presentation">
      <div className="aqz-dialog" role="dialog" aria-labelledby="aqz-welcome-title">
        <aside style={{ background: "#0c1a2e", color: "#fff", padding: 22 }}>
          {WELCOME_RAIL.map((item, index) => (
            <button key={item[0]} type="button" onClick={() => setStep(index)} style={{ display: "block", width: "100%", textAlign: "left", background: index === step ? "rgba(255,255,255,.08)" : "transparent", color: index <= step ? "#fff" : "#8fa0b8", border: 0, borderRadius: 12, padding: "10px 12px", minHeight: 44, cursor: "pointer" }}>
              <strong>{index + 1}. {item[0]}</strong>
              <span style={{ display: "block", fontSize: 12 }}>{item[1]}</span>
            </button>
          ))}
        </aside>
        <div style={{ padding: 28, display: "flex", flexDirection: "column", gap: 16 }}>
          {step === 0 ? (
            <>
              <h2 id="aqz-welcome-title" style={{ fontSize: 34, fontWeight: 800, letterSpacing: "-0.02em" }}>Welcome to AQ Zero, {firstName}</h2>
              <p>AQ Zero prices are the published at-cost prices. No margin is added. Tell us what you buy and this week will show only those sections.</p>
            </>
          ) : null}
          {step === 1 ? <Chips title="Your business" groups={[{ key: "biz", labels: lists.biz }, { key: "ctry", labels: lists.ctry }]} answers={answers} toggle={toggle} /> : null}
          {step === 2 ? (
            <div>
              <h2 id="aqz-welcome-title" style={{ fontSize: 28, fontWeight: 800 }}>Products</h2>
              <div className="aqz-grid" style={{ marginTop: 12 }}>
                {(products.length ? products : []).map((product) => {
                  const on = answers.prod.includes(product.name);
                  return <button key={product.id} type="button" className="aqz-card" aria-pressed={on} onClick={() => toggle("prod", product.name)} style={{ padding: 14, textAlign: "left", cursor: "pointer", borderColor: on ? "#1d6fc4" : undefined }}><strong>{product.name}</strong><div style={{ color: "var(--aqz-muted)" }}>{product.grade}</div></button>;
                })}
              </div>
              {products.length === 0 ? <p>No catalogue product is visible yet.</p> : null}
            </div>
          ) : null}
          {step === 3 ? <Chips title="Markets and regions" groups={[{ key: "orig", labels: lists.orig }, { key: "reg", labels: lists.reg }, { key: "port", labels: lists.port }]} answers={answers} toggle={toggle} /> : null}
          {step === 4 ? (
            <div>
              <h2 id="aqz-welcome-title" style={{ fontSize: 28, fontWeight: 800 }}>Dashboard</h2>
              {DASHBOARD_SECTIONS.map((section) => (
                <button key={section.id} type="button" className="aqz-card" aria-pressed={answers.mod.includes(section.id)} onClick={() => toggle("mod", section.id)} style={{ display: "block", width: "100%", textAlign: "left", padding: 14, marginTop: 10, cursor: "pointer" }}>
                  <strong>{section.label}</strong>
                  <div style={{ color: "var(--aqz-muted)" }}>{section.desc}</div>
                </button>
              ))}
            </div>
          ) : null}
          {step === 5 ? (
            <div>
              <h2 id="aqz-welcome-title" style={{ fontSize: 28, fontWeight: 800 }}>Weekly updates</h2>
              <div className="aqz-grid">
                {lists.chan.map((channel) => (
                  <button key={channel.id} type="button" className="aqz-chip" aria-pressed={answers.chan.includes(channel.id)} onClick={() => toggle("chan", channel.id)}>{channel.label}</button>
                ))}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
                {lists.top.map((topic) => <button key={topic} type="button" className="aqz-chip" aria-pressed={answers.top.includes(topic)} onClick={() => toggle("top", topic)}>{topic}</button>)}
                {lists.freq.map((item) => <button key={item} type="button" className="aqz-chip" aria-pressed={answers.freq.includes(item)} onClick={() => toggle("freq", item)}>{item}</button>)}
              </div>
            </div>
          ) : null}
          {step === 6 ? (
            <div>
              <h2 id="aqz-welcome-title" style={{ fontSize: 28, fontWeight: 800 }}>All set</h2>
              <Summary title="Products" items={answers.prod} />
              <Summary title="Origins" items={answers.orig} />
              <Summary title="Destinations" items={[...answers.reg, ...answers.port]} />
              <Summary title="Dashboard" items={answers.mod} />
              <Summary title="Updates" items={answers.top} />
              <Summary title="Channels" items={[...answers.chan, ...answers.freq]} />
            </div>
          ) : null}
          <div style={{ display: "flex", gap: 8, marginTop: "auto" }}>
            {step > 0 ? <button type="button" className="aqz-btn aqz-btn-ghost" onClick={() => setStep(step - 1)}>Back</button> : null}
            {step < 6 ? <button type="button" className="aqz-btn aqz-btn-ok" onClick={() => setStep(step + 1)}>{step === 0 ? "Personalise my dashboard" : step === 5 ? "Finish" : "Continue"}</button> : <button type="button" className="aqz-btn aqz-btn-ok" disabled={pending} onClick={finish}>{pending ? "Saving…" : "Go to my dashboard"}</button>}
          </div>
        </div>
      </div>
    </div>
  );
}

function Chips({ title, groups, answers, toggle }: { title: string; groups: { key: keyof WelcomeAnswers; labels: readonly string[] }[]; answers: WelcomeAnswers; toggle: (group: keyof WelcomeAnswers, value: string) => void }) {
  return (
    <div>
      <h2 id="aqz-welcome-title" style={{ fontSize: 28, fontWeight: 800 }}>{title}</h2>
      {groups.map((group) => (
        <div key={group.key} style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
          {group.labels.map((label) => <button key={label} type="button" className="aqz-chip" aria-pressed={answers[group.key].includes(label)} onClick={() => toggle(group.key, label)}>{label}</button>)}
        </div>
      ))}
    </div>
  );
}

function Summary({ title, items }: { title: string; items: string[] }) {
  return <p style={{ marginTop: 10 }}><strong>{title}.</strong> {items.length ? items.join(", ") : "Nothing selected."}</p>;
}
