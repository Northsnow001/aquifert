import { Plus } from 'lucide-react';
import { useState } from 'react';
import { usePreferences } from '@/components/aq-zero-design/hooks/usePreferences';

/** "+ Add a port or town" free-text chip. */
export function PortInput({ id }: { id: string }) {
  const { add } = usePreferences();
  const [value, setValue] = useState('');
  return (
    <form
      className="inline-flex min-h-touch items-center gap-1 rounded-full border-[1.5px] border-dashed border-line-dashed bg-white pl-3 pr-1"
      onSubmit={(e) => {
        e.preventDefault();
        add('port', value);
        setValue('');
      }}
    >
      <label htmlFor={id} className="sr-only">Add a port or town</label>
      <Plus className="size-3.5 text-ink-muted" aria-hidden="true" />
      <input id={id} value={value} onChange={(e) => setValue(e.target.value)} placeholder="Add a port or town" className="w-40 bg-transparent text-sm outline-none placeholder:text-ink-subtle" />
      <button type="submit" disabled={!value.trim()} className="rounded-full bg-navy px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40">Add</button>
    </form>
  );
}
