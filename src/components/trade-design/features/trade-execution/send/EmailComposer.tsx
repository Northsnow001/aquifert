import { CheckCircle2 } from 'lucide-react';
import { Badge } from '@/components/trade-design/ui/badge';
import { Button } from '@/components/trade-design/ui/button';
import { Card, CardFooter, CardHeader, CardTitle } from '@/components/trade-design/ui/card';
import { Field, Input, Textarea } from '@/components/trade-design/ui/input';

interface EmailComposerProps {
  to: string;
  subject: string;
  body: string;
  attachments: string[];
  guards: string[];
  recipientName: string;
  sending?: boolean;
  onTo: (value: string) => void;
  onSubject: (value: string) => void;
  onBody: (value: string) => void;
  onSend: () => void;
}

/** Email preview with attachments and the safety checks (the server re-runs them). */
export function EmailComposer({ to, subject, body, attachments, guards, recipientName, sending, onTo, onSubject, onBody, onSend }: EmailComposerProps) {
  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <CardTitle className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-blue">Email</CardTitle>
        <Badge tone="blue">{attachments.length} attachments</Badge>
      </CardHeader>
      <div className="flex flex-col gap-3 px-5 py-4">
        <Field label="To" htmlFor="mail-to"><Input id="mail-to" type="email" value={to} onChange={(event) => onTo(event.target.value)} /></Field>
        <Field label="Subject" htmlFor="mail-subject"><Input id="mail-subject" className="font-mono text-[13px]" value={subject} onChange={(event) => onSubject(event.target.value)} /></Field>
        <Field label="Message" htmlFor="mail-body"><Textarea id="mail-body" value={body} onChange={(event) => onBody(event.target.value)} /></Field>
        <div>
          <p className="mb-2 text-eyebrow uppercase text-ink-muted">Attached</p>
          {attachments.length === 0 ? (
            <p className="text-[13px] text-ink-subtle">Pick at least one document.</p>
          ) : (
            <ul className="flex flex-wrap gap-1.5">
              {attachments.map((a) => (
                <li key={a} className="inline-flex items-center gap-1.5 rounded-[10px] border border-line bg-page px-2.5 py-1.5 text-[13px] font-semibold">
                  <span className="text-[9px] font-extrabold text-red-text">PDF</span>
                  {a}
                </li>
              ))}
            </ul>
          )}
        </div>
        <ul className="flex flex-col gap-1.5 rounded-xl border border-green-line bg-green-tint px-3.5 py-3">
          {guards.map((g) => (
            <li key={g} className="flex gap-2 text-[13px] text-green-deep">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {g}
            </li>
          ))}
        </ul>
      </div>
      <CardFooter>
        <Button variant="blue" onClick={onSend} disabled={attachments.length === 0 || sending}>Send to {recipientName}</Button>
      </CardFooter>
    </Card>
  );
}
