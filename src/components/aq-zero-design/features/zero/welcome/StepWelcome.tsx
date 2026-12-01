import { CalendarClock, Ship, Tag } from 'lucide-react';
import { IMG } from '@/components/aq-zero-design/data/images';

const POINTS = [
  { icon: Tag, title: 'At-cost prices', text: 'You see exactly what suppliers quote. No margin is added.' },
  { icon: CalendarClock, title: 'Fresh every week', text: 'Suppliers send prices weekly; the desk checks and publishes them.' },
  { icon: Ship, title: 'Every trade, tracked', text: 'From firm offer to delivery: contract, payment, vessel and documents.' },
];

export function StepWelcome({ titleId, firstName }: { titleId: string; firstName: string }) {
  return (
    <div>
      <div className="relative -mx-6 -mt-6 h-44 overflow-hidden md:-mx-10 md:-mt-8">
        <img src={IMG.ureaGranular} alt="Urea granules" className="size-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-navy/80 to-transparent" />
        <span className="absolute bottom-4 left-6 rounded-full bg-green px-3 py-1 text-xs font-extrabold tracking-[0.1em] text-white md:left-10">SUBSCRIPTION ACTIVE</span>
      </div>
      <h2 id={titleId} className="mt-6 text-2xl font-extrabold tracking-tight md:text-[30px]">Welcome to AQ Zero, {firstName}</h2>
      <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-ink-2">Fertiliser at the published supplier price, with no margin added. Let’s set up your dashboard in under two minutes.</p>
      <ul className="mt-6 grid gap-3 sm:grid-cols-3">
        {POINTS.map((p) => (
          <li key={p.title} className="rounded-tile border border-line bg-surface-subtle p-4">
            <p.icon className="size-5 text-blue" aria-hidden="true" />
            <p className="mt-2 font-bold">{p.title}</p>
            <p className="mt-1 text-[13px] leading-snug text-ink-muted">{p.text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
