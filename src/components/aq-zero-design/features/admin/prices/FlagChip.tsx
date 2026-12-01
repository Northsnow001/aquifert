import { cn } from '@/components/aq-zero-design/lib/utils';
import type { ReplyFlag } from '@/components/aq-zero-design/types';

const TONE: Record<ReplyFlag['tone'], string> = {
  orange: 'bg-orange-soft text-orange-text',
  red: 'bg-red-soft text-red-text',
  amber: 'bg-amber-soft text-amber-text',
};

export function FlagChip({ flag, className }: { flag: ReplyFlag; className?: string }) {
  return <span className={cn('inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold', TONE[flag.tone], className)}>{flag.label}</span>;
}

export const flagToneClass = (tone: ReplyFlag['tone']) => TONE[tone];
