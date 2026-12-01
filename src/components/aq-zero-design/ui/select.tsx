import { ChevronDown } from 'lucide-react';
import { forwardRef, type SelectHTMLAttributes } from 'react';
import { cn } from '@/components/aq-zero-design/lib/utils';

/** Styled native select (keeps native keyboard and screen-reader behaviour). */
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(({ className, children, ...props }, ref) => (
  <div className="relative">
    <select
      ref={ref}
      className={cn(
        'h-11 w-full appearance-none rounded-[10px] border-[1.5px] border-line-strong bg-white pl-3 pr-9 text-sm text-ink focus-visible:border-blue focus-visible:ring-2 focus-visible:ring-blue/30 focus-visible:ring-offset-0',
        className,
      )}
      {...props}
    >
      {children}
    </select>
    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
  </div>
));
Select.displayName = 'Select';
