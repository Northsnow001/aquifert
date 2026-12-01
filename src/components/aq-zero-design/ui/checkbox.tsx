import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '@/components/aq-zero-design/lib/utils';

/** Native checkbox, sized for touch and themed with the brand blue. */
export const Checkbox = forwardRef<HTMLInputElement, Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>>(({ className, ...props }, ref) => (
  <input ref={ref} type="checkbox" className={cn('size-[18px] cursor-pointer rounded accent-blue', className)} {...props} />
));
Checkbox.displayName = 'Checkbox';
