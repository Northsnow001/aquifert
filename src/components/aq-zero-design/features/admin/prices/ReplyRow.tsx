import { Check, X } from 'lucide-react';
import { Badge } from '@/components/aq-zero-design/ui/badge';
import { Button } from '@/components/aq-zero-design/ui/button';
import { Checkbox } from '@/components/aq-zero-design/ui/checkbox';
import { Td } from '@/components/aq-zero-design/ui/table';
import { formatMoney2 } from '@/components/aq-zero-design/lib/format';
import { tableFlags } from '@/components/aq-zero-design/lib/replyChecks';
import { cn } from '@/components/aq-zero-design/lib/utils';
import type { ReplyFlag, ReplyStatus, SupplierReply } from '@/components/aq-zero-design/types';
import { FlagChip } from './FlagChip';

interface ReplyRowProps {
  reply: SupplierReply;
  flags: ReplyFlag[];
  status: ReplyStatus;
  active: boolean;
  checked: boolean;
  onOpen: () => void;
  onCheck: () => void;
  onSet: (s: ReplyStatus) => void;
}

export function ReplyRow({ reply: r, flags, status, active, checked, onOpen, onCheck, onSet }: ReplyRowProps) {
  const shown = tableFlags(flags);
  return (
    <tr onClick={onOpen} className={cn('cursor-pointer', active ? 'bg-blue-tint' : 'hover:bg-surface-muted')} aria-selected={active}>
      <Td onClick={(e) => e.stopPropagation()}><Checkbox checked={checked} onChange={onCheck} aria-label={`Select ${r.product} reply from ${r.day} ${r.time}`} /></Td>
      <Td className="whitespace-nowrap"><b className="block">{r.day}</b><span className="text-xs text-ink-muted">{r.time}</span></Td>
      <Td>{r.supplier ? <b>{r.supplier}</b> : <span><Badge tone="orange">Unmatched</Badge><button type="button" onClick={onOpen} className="mt-1 block text-xs font-bold text-blue hover:underline">Match supplier</button></span>}</Td>
      <Td className="max-w-[190px]"><span className="line-clamp-2 text-[13px] text-ink-2">{r.message}</span></Td>
      <Td className="whitespace-nowrap">
        <b className="block">{r.product}</b>
        <span className={cn('font-mono text-sm font-bold', r.price === 0 && 'text-red-text')}>USD {formatMoney2(r.price)}</span>
        <span className="block text-xs text-ink-muted">{r.basis || '—'} · {r.location || 'No location'}</span>
      </Td>
      <Td><span className="flex max-w-[150px] flex-wrap gap-1">{shown.length ? shown.map((f) => <FlagChip key={f.label} flag={f} />) : <span className="text-xs font-semibold text-green-text">Looks fine</span>}</span></Td>
      <Td onClick={(e) => e.stopPropagation()} className="whitespace-nowrap">
        {status === 'check' ? (
          <span className="flex gap-1.5">
            <Button size="icon" variant="success" className="size-9" aria-label={`Accept ${r.product} at USD ${formatMoney2(r.price)}`} onClick={() => onSet('accepted')}><Check /></Button>
            <Button size="icon" variant="secondary" className="size-9 text-red-text" aria-label={`Reject ${r.product} at USD ${formatMoney2(r.price)}`} onClick={() => onSet('rejected')}><X /></Button>
          </span>
        ) : (
          <span className="flex items-center gap-2">
            <Badge tone={status === 'accepted' ? 'green' : 'red'}>{status === 'accepted' ? 'Accepted' : 'Rejected'}</Badge>
            <button type="button" className="text-xs font-bold text-blue hover:underline" onClick={() => onSet('check')}>Undo</button>
          </span>
        )}
      </Td>
    </tr>
  );
}
