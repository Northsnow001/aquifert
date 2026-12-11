"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeftRight, ArrowUp, Calculator, Library } from "lucide-react";
import { AquibotAvatar } from "@/components/app/aquibot-avatar";
import { CmsField } from "@/components/cms-preview";

const PROMPTS = [
  "Summarise this week's urea Telex",
  "What is moving phosphate prices?",
  "Is potash well supplied right now?",
  "Explain the latest paper forward curve",
];

const ACTIONS = [
  { href: "/hub/freight-calculator", label: "Price a freight", icon: Calculator },
  { href: "/hub/netback", label: "Check netback", icon: ArrowLeftRight },
  { href: "/hub/library", label: "Open the Library", icon: Library },
];

/** `hub` is the hub's centred greeting, without the shortcut buttons. */
export function HomeHero({ name, variant = "dashboard", line = "What do you want to check today?", firstShortcut }: { name: string; variant?: "dashboard" | "hub"; line?: string; firstShortcut?: { label: string; href: string } }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [hint, setHint] = useState(0);
  const first = name.trim().split(/\s+/)[0] || "there";

  useEffect(() => {
    const timer = setInterval(() => setHint((index) => (index + 1) % PROMPTS.length), 4000);
    return () => clearInterval(timer);
  }, []);

  const ask = () => {
    const text = value.trim() || PROMPTS[hint];
    router.push(`/hub/aquibot?q=${encodeURIComponent(text)}`);
  };

  const hub = variant === "hub";

  return (
    <section className={`aq-rise flex flex-col items-center px-1 text-center ${hub ? "py-4" : "pb-2 pt-2 sm:pt-4"}`}>
      {hub ? (
        <h1 className="max-w-[18ch] text-[22px] font-normal leading-tight tracking-tight text-ink sm:max-w-none sm:text-[32px] sm:leading-[40px]">
          Hi, <span translate="no">{first}</span>! <CmsField field="title" text={line} as="span" />
        </h1>
      ) : (
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[32px]">
          Hi, <span translate="no">{first}</span>.
          <span className="block text-mid sm:inline"> <CmsField field="title" text={line} as="span" /></span>
        </h1>
      )}
      <form
        className={`mt-5 w-full ${hub ? "max-w-[520px]" : "max-w-[640px]"}`}
        onSubmit={(event) => {
          event.preventDefault();
          ask();
        }}
      >
        <div className="flex items-center gap-2 rounded-full border border-black/[.08] bg-white py-1.5 pl-1.5 pr-1.5 shadow-[0_10px_32px_-14px_rgb(11_30_45/0.3)] transition-shadow focus-within:shadow-[0_10px_32px_-10px_rgb(47_111_179/0.4)] focus-within:ring-2 focus-within:ring-blue/40">
          <AquibotAvatar size={hub ? 32 : 36} />
          <input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={PROMPTS[hint]}
            aria-label="Ask Aquibot"
            className={`min-w-0 flex-1 bg-transparent px-1 text-ink outline-none ${hub ? "text-[16px] sm:text-[15px]" : "text-[16.5px]"}`}
          />
          <button type="submit" aria-label="Ask Aquibot" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue text-white transition hover:bg-blue-dim">
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
      </form>
      {hub ? null : (
        <div className="mt-4 flex max-w-full flex-wrap justify-center gap-2">
          {ACTIONS.map((action, index) => (
            <Link
              key={action.href}
              href={index === 0 && firstShortcut?.href ? firstShortcut.href : action.href}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/[.07] bg-white px-3.5 py-2 text-[14.5px] font-medium text-ink no-underline shadow-[0_1px_2px_rgb(16_38_59/0.05)] transition hover:-translate-y-px hover:border-blue/30 hover:text-blue"
            >
              <action.icon className="h-3.5 w-3.5 text-blue" />
              {index === 0 && firstShortcut?.label ? firstShortcut.label : action.label}
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
