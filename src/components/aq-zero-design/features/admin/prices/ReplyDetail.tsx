import { Button } from '@/components/aq-zero-design/ui/button';
import { Card } from '@/components/aq-zero-design/ui/card';
import { Field, Input } from '@/components/aq-zero-design/ui/input';
import { Select } from '@/components/aq-zero-design/ui/select';
import { formatMoney2 } from '@/components/aq-zero-design/lib/format';
import { cn } from '@/components/aq-zero-design/lib/utils';
import type { ReplyFlag, ReplyStatus, SupplierReply } from '@/components/aq-zero-design/types';
import { flagToneClass } from './FlagChip';

interface ReplyDetailProps {
  reply: SupplierReply;
  flags: ReplyFlag[];
  status: ReplyStatus;
  suppliers?: string[];
  onSet: (s: ReplyStatus) => void;
}

const BASES = ['FOB', 'CFR', 'CIF', 'FCA', 'DAP'];

/** Side panel: the WeChat message as received, its flags, and editable fields we read from it. Keyed by reply id so fields reset. */
export function ReplyDetail({ reply: r, flags, status, suppliers = [], onSet }: ReplyDetailProps) {
  // TODO: PATCH /admin/aq-zero/replies/:id with the corrected fields before accepting.
  return (
    <Card className="flex flex-col gap-4 p-5 2xl:sticky 2xl:top-6">
      <div>
        <p className="text-eyebrow uppercase text-ink-muted">Reply detail</p>
        <h2 className="mt-1 text-lg font-bold">{r.product} · USD {formatMoney2(r.price)}</h2>
      </div>
      <div className="rounded-tile bg-wechat p-4">
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-wechat-text">WECHAT</p>
        <p className="text-xs text-ink-muted">{r.supplier ?? 'Unmatched contact'} · {r.day} {r.time}</p>
        <p className="mt-2 rounded-xl rounded-tl-sm bg-white p-3 text-sm leading-relaxed shadow-card">{r.message}</p>
      </div>
      {flags.length ? (
        <ul className="flex flex-col gap-2">
          {flags.map((f) => <li key={f.label} className={cn('rounded-xl px-3 py-2 text-[13px]', flagToneClass(f.tone))}><b>{f.label}.</b> {f.why}</li>)}
        </ul>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Supplier" htmlFor="rd-supplier" className="sm:col-span-2">
          <Select id="rd-supplier" defaultValue={r.supplier ?? ''}>
            <option value="" disabled>Choose a supplier</option>
            {(suppliers.length ? suppliers : r.supplier ? [r.supplier] : []).map((s) => <option key={s}>{s}</option>)}
          </Select>
        </Field>
        <Field label="Product" htmlFor="rd-product"><Input id="rd-product" defaultValue={r.product} /></Field>
        <Field label="Price, USD / MT" htmlFor="rd-price"><Input id="rd-price" inputMode="decimal" defaultValue={formatMoney2(r.price)} className="font-mono" /></Field>
        <Field label="Basis" htmlFor="rd-basis">
          <Select id="rd-basis" defaultValue={r.basis}>
            <option value="" disabled>Choose</option>
            {BASES.map((b) => <option key={b}>{b}</option>)}
          </Select>
        </Field>
        <Field label="Port or location" htmlFor="rd-loc"><Input id="rd-loc" defaultValue={r.location} placeholder={r.messageLocation ? `Message says ${r.messageLocation}` : 'Port or location'} /></Field>
      </div>
      {status === 'check' ? (
        <div className="flex gap-2">
          <Button variant="success" className="flex-1" onClick={() => onSet('accepted')}>Accept price</Button>
          <Button variant="danger" onClick={() => onSet('rejected')}>Reject</Button>
        </div>
      ) : (
        <p className={cn('text-sm font-bold', status === 'accepted' ? 'text-green-text' : 'text-red-text')}>
          {status === 'accepted' ? 'Accepted' : 'Rejected'}. <button type="button" className="text-blue hover:underline" onClick={() => onSet('check')}>Undo</button>
        </p>
      )}
    </Card>
  );
}
