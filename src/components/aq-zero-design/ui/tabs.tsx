import * as TabsPrimitive from '@radix-ui/react-tabs';
import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from 'react';
import { cn } from '@/components/aq-zero-design/lib/utils';

/** shadcn/ui Tabs (Radix) with two looks: "dark" (admin) and "soft" (buyer portal). */
export const Tabs = TabsPrimitive.Root;

type ListProps = ComponentPropsWithoutRef<typeof TabsPrimitive.List> & { look?: 'dark' | 'soft' };

export const TabsList = forwardRef<ElementRef<typeof TabsPrimitive.List>, ListProps>(
  ({ className, look = 'dark', ...props }, ref) => (
    <TabsPrimitive.List
      ref={ref}
      className={cn(
        'flex max-w-full flex-wrap gap-1 overflow-x-auto p-[5px]',
        look === 'dark' ? 'self-start rounded-[14px] border border-line bg-white' : 'rounded-2xl bg-surface-track',
        className,
      )}
      {...props}
    />
  ),
);
TabsList.displayName = 'TabsList';

type TriggerProps = ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger> & { look?: 'dark' | 'soft' };

export const TabsTrigger = forwardRef<ElementRef<typeof TabsPrimitive.Trigger>, TriggerProps>(
  ({ className, look = 'dark', ...props }, ref) => (
    <TabsPrimitive.Trigger
      ref={ref}
      className={cn(
        'inline-flex min-h-touch items-center gap-2 whitespace-nowrap px-[18px] font-bold transition-colors',
        look === 'dark'
          ? 'rounded-[10px] text-[15px] text-ink-2 hover:bg-surface-subtle data-[state=active]:bg-navy data-[state=active]:text-white'
          : 'rounded-xl px-[22px] text-base font-semibold text-ink-2 data-[state=active]:bg-white data-[state=active]:text-ink data-[state=active]:shadow-tab',
        className,
      )}
      {...props}
    />
  ),
);
TabsTrigger.displayName = 'TabsTrigger';

export const TabsContent = forwardRef<
  ElementRef<typeof TabsPrimitive.Content>,
  ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => <TabsPrimitive.Content ref={ref} className={cn('mt-5', className)} {...props} />);
TabsContent.displayName = 'TabsContent';
