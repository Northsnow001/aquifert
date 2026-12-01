import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/components/aq-zero-design/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-btn text-sm font-bold transition-colors focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-navy text-white hover:bg-navy-800',
        portal: 'bg-navy-800 text-white hover:bg-navy',
        blue: 'bg-blue text-white hover:bg-[#185FA8]',
        success: 'bg-success-grad text-white hover:brightness-105',
        secondary: 'border-[1.5px] border-line-strong bg-white text-ink hover:bg-surface-subtle',
        ghost: 'text-ink-2 hover:bg-surface-subtle',
        danger: 'border-[1.5px] border-line-strong bg-white text-red-text hover:bg-red-soft',
        glass: 'border border-white/20 bg-white/10 text-white hover:bg-white/15',
        inverse: 'bg-white text-navy hover:bg-white/90',
        link: 'h-auto min-h-0 px-0 text-blue hover:underline',
      },
      size: {
        sm: 'min-h-9 px-3 text-[13px]',
        md: 'min-h-touch px-[18px]',
        lg: 'min-h-[52px] px-6 text-base',
        icon: 'size-11',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  /** Render the child element (e.g. a router Link) with button styles. */
  asChild?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, type, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        {...(asChild ? {} : { type: type ?? 'button' })}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export { buttonVariants };
