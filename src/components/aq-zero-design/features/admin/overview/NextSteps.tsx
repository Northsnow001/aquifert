"use client";

import { Check } from 'lucide-react';
import { useState } from 'react';
import Link from 'next/link';
import { Badge } from '@/components/aq-zero-design/ui/badge';
import { Button } from '@/components/aq-zero-design/ui/button';
import { cn } from '@/components/aq-zero-design/lib/utils';
import type { OverviewTask } from '@/components/aq-zero-design/types';

/** "What to do next", from this week's real counts. */
export function NextSteps({ tasks }: { tasks: OverviewTask[] }) {
  const [done, setDone] = useState<Record<number, boolean>>({});
  const open = tasks.filter((task) => !done[task.id] && task.tone !== 'green').length;
  if (!tasks.length) {
    return (
      <section className="rounded-card border border-line bg-white p-5">
        <p className="text-eyebrow uppercase text-ink-muted">What to do next</p>
        <h2 className="mt-1 text-lg font-bold">Nothing is waiting</h2>
        <p className="text-[13px] text-ink-muted">Open a price week when you are ready to collect supplier replies.</p>
      </section>
    );
  }
  return (
    <section aria-labelledby="next-steps" className="rounded-card border border-line bg-white p-5">
      <p className="text-eyebrow uppercase text-ink-muted">What to do next</p>
      <h2 id="next-steps" className="mt-1 text-lg font-bold">{open} {open === 1 ? 'thing needs' : 'things need'} you this week</h2>
      <p className="text-[13px] text-ink-muted">In order of priority</p>
      <ol className="mt-4 flex flex-col gap-2.5">
        {tasks.map((task, index) => {
          const isDone = !!done[task.id] || task.tone === 'green';
          return (
            <li key={task.id} className={cn('flex gap-3 rounded-tile border p-4', isDone ? 'border-line bg-surface-subtle' : index === 0 ? 'border-orange/50 bg-orange-tint' : 'border-line bg-white')}>
              <button type="button" aria-pressed={isDone} aria-label={`Mark "${task.title}" as ${isDone ? 'not done' : 'done'}`} onClick={() => setDone((current) => ({ ...current, [task.id]: !current[task.id] }))}
                className={cn('mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-extrabold', isDone ? 'border-green bg-green text-white' : 'border-line-strong bg-white text-ink-2 hover:border-blue')}>
                {isDone ? <Check className="size-3.5" aria-hidden="true" /> : task.id}
              </button>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2">
                  <span className={cn('font-bold', isDone && 'text-ink-faint line-through')}>{task.title}</span>
                  <Badge tone={isDone ? 'green' : task.tone}>{isDone ? 'Done' : task.tag}</Badge>
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">{task.body}</p>
              </div>
              <Button asChild size="sm" variant={index === 0 && !isDone ? 'primary' : 'secondary'} className="self-center"><Link href={task.to}>{task.cta}</Link></Button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
