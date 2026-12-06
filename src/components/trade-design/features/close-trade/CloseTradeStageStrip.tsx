import { cn } from '@/components/trade-design/cn';

const STAGES = [
  {
    n: 1,
    title: 'Trade Negotiation · this page',
    desc: 'Requests, supplier quotes, Matt’s pick and margin, negotiation with the supplier and buyer, and the firm offer.',
    accent: 'bg-blue',
  },
  {
    n: 2,
    title: 'Trade execution',
    desc: 'The 10-step trade tracker: quote accepted, trade confirmed, contract and PO, production and bagging, inspection, loading, in transit, arrived and discharged, balance paid, trade closed.',
    accent: 'bg-green',
  },
];

/** The two Trade book stages, shown at the top of the Close trade list. */
export function CloseTradeStageStrip() {
  return (
    <ol className="grid gap-3 md:grid-cols-2">
      {STAGES.map((stage) => (
        <li key={stage.n} className="flex gap-3.5 rounded-card border border-line bg-white p-4">
          <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl text-base font-extrabold text-white', stage.accent)}>
            {stage.n}
          </span>
          <div>
            <p className="font-bold">{stage.title}</p>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">{stage.desc}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
