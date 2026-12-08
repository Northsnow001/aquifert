import { Send } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/trade-design/ui/badge';
import { Button } from '@/components/trade-design/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/trade-design/ui/card';
import { Input } from '@/components/trade-design/ui/input';
import { cn } from '@/components/trade-design/cn';
import type { ThreadMessage } from '@/components/trade-design/types';

/** Step 3 of Close trade: the WhatsApp conversation with the buyer. */
export function BuyerThread({
  buyerName,
  messages,
  onSend,
  locked = false,
  note,
}: {
  buyerName: string;
  messages: ThreadMessage[];
  onSend?: (text: string) => void;
  locked?: boolean;
  note?: string;
}) {
  const [thread, setThread] = useState(messages);
  const [draft, setDraft] = useState('');
  useEffect(() => {
    setThread(messages);
  }, [messages]);
  const description =
    note ||
    (locked
      ? `${buyerName} on WhatsApp. The firm offer agent has this thread and continues the documents from the conversation so far.`
      : `${buyerName} on WhatsApp. You have this thread through the indication and any negotiation. The agent stays quiet until you hand it over.`);

  return (
    <Card id="buyer-thread" className="overflow-hidden">
      <CardHeader>
        <div>
          <CardTitle className="text-eyebrow uppercase text-blue">Buyer thread</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <Badge tone={locked ? 'slate' : 'green'}>{locked ? 'Firm offer agent' : '● WhatsApp · desk in control'}</Badge>
      </CardHeader>
      <form
        className="flex gap-2 border-b border-line-soft px-5 py-3.5"
        onSubmit={(event) => {
          event.preventDefault();
          if (locked || !draft.trim()) return;
          if (onSend) onSend(draft.trim());
          else setThread((all) => [...all, { id: `m-${all.length}`, kind: 'desk', text: draft.trim(), at: 'Now' }]);
          setDraft('');
        }}
      >
        <label htmlFor="wa-reply" className="sr-only">Reply on WhatsApp</label>
        <Input id="wa-reply" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={locked ? 'The firm offer agent is replying' : 'Reply on WhatsApp'} disabled={locked} />
        <Button type="submit" variant="blue" disabled={locked || !draft.trim()}>
          <Send />
          Send
        </Button>
      </form>
      <ol className="flex max-h-[440px] flex-col gap-2.5 overflow-y-auto bg-surface-subtle px-5 py-4" aria-label="Messages" aria-live="polite">
        {thread.map((m) => (
          <li key={m.id} className={cn('flex', m.kind === 'note' ? 'justify-center' : m.kind === 'buyer' ? 'justify-end' : 'justify-start')}>
            {m.kind === 'note' ? (
              <p className="rounded-full bg-slate-chip px-3 py-1 text-xs text-slate-deep">{m.text}</p>
            ) : (
              <div className={cn('max-w-[75%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm', m.kind === 'buyer' ? 'rounded-br-md bg-blue text-white' : 'rounded-bl-md border border-line bg-white')}>
                <p className={cn('mb-0.5 text-[11px] font-bold', m.kind === 'buyer' ? 'text-white/80' : 'text-ink-muted')}>
                  {m.kind === 'buyer' ? buyerName : 'Aquifert desk'}
                </p>
                {m.text}
              </div>
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}
