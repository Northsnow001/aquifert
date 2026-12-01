import { Send, Upload } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/trade-design/ui/badge';
import { Button } from '@/components/trade-design/ui/button';
import { Input } from '@/components/trade-design/ui/input';
import type { SupplierQuote } from '@/components/trade-design/types';

/** Expanded quote row: terms, documents to request/upload and the supplier conversation. */
export function QuoteDetails({ quote }: { quote: SupplierQuote }) {
  const [message, setMessage] = useState('');
  const inputId = `msg-${quote.id}`;
  return (
    <div className="grid gap-5 bg-surface-muted px-5 py-4 lg:grid-cols-3">
      <div>
        <p className="text-eyebrow uppercase text-ink-muted">Terms</p>
        <p className="mt-2 text-sm">{quote.terms}</p>
      </div>
      <div>
        <p className="text-eyebrow uppercase text-ink-muted">Documents</p>
        <ul className="mt-2 flex flex-col gap-2">
          {quote.documents.map((d) => (
            <li key={d.type} className="flex items-center justify-between gap-2 text-sm">
              <span className="font-semibold">{d.type}</span>
              <span className="flex items-center gap-1.5">
                <Badge tone={d.status === 'received' ? 'green' : d.status === 'requested' ? 'orange' : 'neutral'}>
                  {d.status === 'missing' ? 'Missing' : d.status === 'requested' ? 'Requested' : 'Received'}
                </Badge>
                {/* TODO: request via the supplier's channel (WeChat/email) and record it. */}
                <Button variant="secondary" size="sm">Request</Button>
                <Button variant="ghost" size="icon" className="size-9" aria-label={`Upload ${d.type} for ${quote.supplierName}`}>
                  <Upload />
                </Button>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="text-eyebrow uppercase text-ink-muted">Messages</p>
        {quote.messages.length === 0 ? <p className="mt-2 text-sm text-ink-muted">No messages yet.</p> : null}
        <ul className="mt-2 flex flex-col gap-2">
          {quote.messages.map((m) => (
            <li key={m.at + m.author} className="rounded-xl border border-line bg-white p-3 text-sm">
              <p className="text-xs text-ink-muted">
                {m.at} · {m.author}
              </p>
              <p className="mt-1">{m.text}</p>
            </li>
          ))}
        </ul>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            // TODO: send through the supplier channel API.
            setMessage('');
          }}
        >
          <label htmlFor={inputId} className="sr-only">
            Message {quote.supplierName}
          </label>
          <Input id={inputId} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={`Message ${quote.supplierName}`} />
          <Button type="submit" variant="blue" size="icon" aria-label="Send message" disabled={!message.trim()}>
            <Send />
          </Button>
        </form>
      </div>
    </div>
  );
}
