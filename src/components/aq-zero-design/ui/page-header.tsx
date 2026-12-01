import type { ReactNode } from 'react';
import { cn } from '@/components/aq-zero-design/lib/utils';

interface PageHeaderProps {
  eyebrow?: string;
  eyebrowClassName?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  size?: 'md' | 'lg';
}

export function PageHeader({ eyebrow, eyebrowClassName, title, description, actions, size = 'md' }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-3xl">
        {eyebrow ? <p className={cn('text-eyebrow uppercase text-green', eyebrowClassName)}>{eyebrow}</p> : null}
        <h1 className={cn('mt-1.5 font-extrabold tracking-tight', size === 'lg' ? 'text-3xl md:text-[40px]' : 'text-2xl md:text-[32px]')}>
          {title}
        </h1>
        {description ? <p className="mt-1.5 text-[15px] leading-relaxed text-ink-2">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
