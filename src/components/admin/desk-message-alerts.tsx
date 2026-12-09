"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { latestBuyerWhatsAppAction } from "@/app/admin/(console)/trade/actions";

const SOUND_KEY = "aquifert-desk-sound";

type AlertLine = { id: string; at: string; body: string; buyerName: string; href: string };

function chime(ctx: AudioContext) {
  const now = ctx.currentTime;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.07, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
  gain.connect(ctx.destination);
  for (const [frequency, at] of [
    [784, 0],
    [1046, 0.12],
  ] as const) {
    const tone = ctx.createOscillator();
    tone.type = "sine";
    tone.frequency.setValueAtTime(frequency, now + at);
    tone.connect(gain);
    tone.start(now + at);
    tone.stop(now + at + 0.22);
  }
}

export function DeskMessageAlerts() {
  const seen = useRef<Set<string> | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const [toast, setToast] = useState<AlertLine | null>(null);
  const [count, setCount] = useState(0);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    setMuted(window.localStorage.getItem(SOUND_KEY) === "0");
    const arm = () => {
      if (!audio.current) audio.current = new AudioContext();
      void audio.current.resume().catch(() => undefined);
      if (typeof Notification !== "undefined" && Notification.permission === "default") {
        void Notification.requestPermission().catch(() => undefined);
      }
    };
    window.addEventListener("pointerdown", arm, { once: true });
    return () => window.removeEventListener("pointerdown", arm);
  }, []);

  useEffect(() => {
    let live = true;
    const pull = () => {
      latestBuyerWhatsAppAction().then((result) => {
        if (!live || !result.ok) return;
        if (!seen.current) {
          seen.current = new Set(result.lines.map((line) => line.id));
          return;
        }
        const fresh = result.lines.filter((line) => !seen.current?.has(line.id));
        for (const line of result.lines) seen.current.add(line.id);
        if (!fresh.length) return;
        const newest = fresh[0];
        const ctx = audio.current;
        if (ctx && window.localStorage.getItem(SOUND_KEY) !== "0") {
          void ctx.resume().then(() => chime(ctx)).catch(() => undefined);
        }
        if (typeof Notification !== "undefined" && Notification.permission === "granted" && document.hidden) {
          const note = new Notification(`New message from ${newest.buyerName}`, { body: newest.body.slice(0, 180) });
          note.onclick = () => {
            window.focus();
            window.location.href = newest.href;
            note.close();
          };
        }
        if (document.hidden) {
          const base = document.title.replace(/^\(\d+\)\s/, "");
          document.title = `(${fresh.length}) ${base}`;
        }
        setCount(fresh.length);
        setToast(newest);
      });
    };
    pull();
    const timer = window.setInterval(pull, 8000);
    const clearTitle = () => {
      document.title = document.title.replace(/^\(\d+\)\s/, "");
    };
    window.addEventListener("focus", clearTitle);
    return () => {
      live = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", clearTitle);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 12000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  if (!toast) return null;
  return (
    <aside className="fixed bottom-4 right-4 z-[70] w-[min(100%-2rem,340px)] rounded-2xl border border-border bg-white p-4 shadow-[0_18px_50px_-28px_rgb(16_38_59/0.6)]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-dim">
        {count > 1 ? `${count} new messages` : "New message"}
      </p>
      <Link href={toast.href} className="mt-1 block text-[14px] font-semibold text-ink no-underline hover:text-blue">
        {toast.buyerName}
      </Link>
      <p className="mt-1 line-clamp-3 text-[13px] leading-relaxed text-mid">{toast.body}</p>
      <div className="mt-3 flex items-center gap-3">
        <Link href={toast.href} className="text-[12.5px] font-semibold text-blue no-underline">
          Open chat
        </Link>
        <button
          type="button"
          className="text-[12.5px] font-semibold text-dim"
          onClick={() => {
            const next = !muted;
            setMuted(next);
            window.localStorage.setItem(SOUND_KEY, next ? "0" : "1");
          }}
        >
          {muted ? "Unmute" : "Mute"}
        </button>
        <button type="button" className="ml-auto text-[12.5px] font-semibold text-dim" onClick={() => setToast(null)}>
          Dismiss
        </button>
      </div>
    </aside>
  );
}
