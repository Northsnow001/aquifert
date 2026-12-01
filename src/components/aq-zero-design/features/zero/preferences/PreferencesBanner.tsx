import { RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/aq-zero-design/ui/button';
import { ProgressRing } from '@/components/aq-zero-design/ui/progress-ring';

/** Page banner: completion ring, title and the replay-tour link. */
export function PreferencesBanner({ pct }: { pct: number }) {
  return (
    <section className="flex flex-wrap items-center gap-5 rounded-card border border-line bg-white p-5 md:p-6">
      <ProgressRing pct={pct} size={72} label="Preferences complete" />
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-extrabold tracking-tight md:text-[30px]">Preferences</h1>
        <p className="mt-1 text-[15px] text-ink-2">Your answers decide what This week shows you. Pick as many as you like in each section.</p>
      </div>
      <Button asChild variant="secondary">
        <Link href="/hub/aq-zero?welcome=1"><RotateCcw aria-hidden="true" />Replay the welcome tour</Link>
      </Button>
    </section>
  );
}
