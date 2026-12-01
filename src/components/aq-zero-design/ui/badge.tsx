import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes } from 'react';
import { cn } from '@/components/aq-zero-design/lib/utils';

const badgeVariants = cva('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold', {
  variants: {
    tone: {
      neutral: 'bg-slate-soft text-ink-muted',
      slate: 'bg-slate-chip text-slate-deep',
      blue: 'bg-blue-soft text-blue',
      green: 'bg-green-soft text-green-text',
      orange: 'bg-orange-soft text-orange-text',
      amber: 'bg-amber-soft text-amber-text',
      red: 'bg-red-soft text-red-text',
      purple: 'bg-purple-soft text-purple',
      dark: 'bg-navy text-white',
      glass: 'bg-white/10 text-[#C3CCD9]',
    },
  },
  defaultVariants: { tone: 'neutral' },
});

export type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>['tone']>;

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
