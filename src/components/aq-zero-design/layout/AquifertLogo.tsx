import { cn } from '@/components/aq-zero-design/lib/utils';

interface AquifertLogoProps {
  className?: string;
  /** "light" for dark backgrounds. */
  tone?: 'light' | 'brand';
  size?: 'sm' | 'md' | 'lg';
}

const sizes = { sm: { icon: 'h-[22px] w-4', text: 'text-lg' }, md: { icon: 'h-[30px] w-[22px]', text: 'text-[26px]' }, lg: { icon: 'h-10 w-7', text: 'text-[34px]' } };

export function AquifertLogo({ className, tone = 'brand', size = 'md' }: AquifertLogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2 font-sans font-extrabold tracking-tight', tone === 'light' ? 'text-white' : 'text-brand', sizes[size].text, className)}>
      <svg viewBox="0 0 24 32" className={sizes[size].icon} aria-hidden="true">
        <path d="M12 1C12 1 2 14 2 21A10 10 0 0 0 22 21C22 14 12 1 12 1Z" fill="#2F86D6" />
        <path d="M5 22a7 7 0 0 0 7 7 7 7 0 0 0 5-2c-3 0-9-1-12-5Z" fill="#7FC9A0" />
      </svg>
      aquifert
    </span>
  );
}
