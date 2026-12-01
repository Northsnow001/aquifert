import { cn } from '@/components/trade-design/cn';
import type { SendRecipient } from '@/components/trade-design/lib/execution';

interface Party {
  name: string;
  email: string;
  initials: string;
}

interface RecipientPickerProps {
  value: SendRecipient;
  onChange: (value: SendRecipient) => void;
  buyer: Party;
  supplier: Party;
}

/** Choose who the documents go to. A radio group under the hood. */
export function RecipientPicker({ value, onChange, buyer, supplier }: RecipientPickerProps) {
  const options: { id: SendRecipient; role: string; party: Party; avatar: string }[] = [
    { id: 'buyer', role: 'Buyer', party: buyer, avatar: 'bg-blue' },
    { id: 'supplier', role: 'Supplier', party: supplier, avatar: 'bg-orange' },
  ];
  return (
    <fieldset className="grid gap-3 md:grid-cols-2">
      <legend className="sr-only">Send to</legend>
      {options.map((o) => {
        const checked = value === o.id;
        return (
          <label
            key={o.id}
            className={cn('flex cursor-pointer items-center gap-3.5 rounded-2xl border-[1.5px] px-4 py-4 transition-colors focus-within:ring-2 focus-within:ring-blue', checked ? 'border-blue bg-blue-tint' : 'border-line bg-white')}
          >
            <input type="radio" name="recipient" value={o.id} checked={checked} onChange={() => onChange(o.id)} className="sr-only" />
            <span className={cn('flex size-11 shrink-0 items-center justify-center rounded-full font-extrabold text-white', o.avatar)} aria-hidden="true">{o.party.initials}</span>
            <span className="flex-1">
              <span className="block text-xs font-bold uppercase tracking-[0.12em] text-ink-muted">{o.role}</span>
              <span className="block text-[17px] font-extrabold">{o.party.name}</span>
              <span className="block text-[13px] text-ink-muted">{o.party.email}</span>
            </span>
            <span className={cn('flex size-[22px] items-center justify-center rounded-full border-2', checked ? 'border-blue' : 'border-line-dashed')} aria-hidden="true">
              <span className={cn('size-2.5 rounded-full', checked && 'bg-blue')} />
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
