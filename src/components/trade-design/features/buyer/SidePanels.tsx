import { Mail } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/trade-design/ui/button';
import { Card } from '@/components/trade-design/ui/card';
import { Textarea } from '@/components/trade-design/ui/input';
import { cn } from '@/components/trade-design/cn';
import type { KeyValue } from '@/components/trade-design/types';

const VALUE_TONE: Record<NonNullable<KeyValue['tone']>, string> = { default: 'text-ink', good: 'text-green-text', warn: 'text-amber-text', muted: 'text-ink-subtle' };

export function KeyValuePanel({ title, rows }: { title: string; rows: KeyValue[] }) {
  return (
    <Card className="px-5 py-5">
      <h2 className="text-[17px] font-bold">{title}</h2>
      <dl className="mt-2">
        {rows.map((r) => (
          <div key={r.label} className="flex justify-between gap-3 border-t border-line-soft py-2.5 text-sm">
            <dt className="text-ink-2">{r.label}</dt>
            <dd className={cn('text-right font-bold', VALUE_TONE[r.tone ?? 'default'])}>{r.value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

/** Read-only notification policy: buyers can't change it. */
export function UpdatesPolicyPanel({ email }: { email: string }) {
  return (
    <Card className="px-5 py-5">
      <h2 className="text-[17px] font-bold">How we keep you updated</h2>
      <div className="mt-3 flex items-center gap-3 rounded-xl border border-blue-line bg-blue-tint px-3.5 py-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-blue text-white"><Mail className="size-[18px]" aria-hidden="true" /></span>
        <p className="text-sm leading-snug">
          <b className="block">Email update every 2 days</b>
          <span className="text-[13px] text-ink-muted">Plus an email whenever your trade moves to a new step.</span>
        </p>
      </div>
      <p className="mt-2.5 text-[13px] text-ink-2">To <b>{email}</b></p>
    </Card>
  );
}

export function MessageDeskPanel({ reference, textareaId = 'desk-message' }: { reference: string; textareaId?: string }) {
  const [text, setText] = useState('');
  const [sent, setSent] = useState(false);
  return (
    <Card className="px-5 py-5">
      <h2 className="text-[17px] font-bold">Message the desk</h2>
      <form
        className="mt-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          // TODO: POST /buyer/trades/:id/messages
          setSent(true);
          setText('');
        }}
      >
        <label htmlFor={textareaId} className="text-xs font-semibold text-ink-muted">About {reference}</label>
        <Textarea id={textareaId} value={text} onChange={(e) => { setText(e.target.value); setSent(false); }} placeholder="Ask a question about this trade" className="mt-1.5 min-h-[72px]" />
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <span className="text-xs text-ink-muted" aria-live="polite">{sent ? 'Sent. The desk will reply by email or WhatsApp.' : 'Replies come by email and WhatsApp'}</span>
          <Button type="submit" variant="portal" size="sm" disabled={!text.trim()}>Send</Button>
        </div>
      </form>
    </Card>
  );
}
