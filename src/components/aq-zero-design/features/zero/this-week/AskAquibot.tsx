import { Sparkles } from 'lucide-react';
import Link from 'next/link';

const PROMPTS = ['What changed in this week’s prices?', 'Which firm offers are waiting on me?', 'What is included in an at-cost price?'];

export function AskAquibot() {
  return (
    <section className="rounded-card bg-hero-navy p-5 text-white">
      <span className="flex size-10 items-center justify-center rounded-xl bg-aquibot"><Sparkles className="size-5" aria-hidden="true" /></span>
      <h2 className="mt-3 text-lg font-bold">Ask Aquibot about your week</h2>
      <p className="mt-1 text-sm text-[#C3CCD9]">Get a plain answer from the desk’s data on your products and routes.</p>
      <ul className="mt-4 flex flex-col gap-2">
        {PROMPTS.map((prompt) => (
          <li key={prompt}>
            <Link href="/hub/aquibot" className="block w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-left text-sm hover:bg-white/10">{prompt}</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
