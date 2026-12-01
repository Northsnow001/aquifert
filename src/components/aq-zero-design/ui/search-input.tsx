import { Search } from 'lucide-react';
import { cn } from '@/components/aq-zero-design/lib/utils';

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
  className?: string;
}

export function SearchInput({ value, onChange, placeholder, label, className }: SearchInputProps) {
  return (
    <div className={cn('relative w-full sm:w-72', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
      <input
        type="search"
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="h-[42px] w-full rounded-[10px] border-[1.5px] border-line-strong bg-white pl-9 pr-3 text-sm placeholder:text-ink-subtle focus-visible:border-blue focus-visible:ring-2 focus-visible:ring-blue/30 focus-visible:ring-offset-0"
      />
    </div>
  );
}
