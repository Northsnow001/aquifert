import { useMemo, useState } from 'react';
import type { ExecutionActions } from '@/components/trade-design/actions';
import { formatPricePerMT } from '@/components/trade-design/lib/format';
import { sendableFor, type SendRecipient } from '@/components/trade-design/lib/execution';
import type { ExecutionTrade } from '@/components/trade-design/types';
import { DocumentPicker } from './DocumentPicker';
import { EmailComposer } from './EmailComposer';
import { RecipientPicker } from './RecipientPicker';

const DEFAULT_PICKS: Record<SendRecipient, string[]> = { buyer: ['coa'], supplier: ['po', 'sgs'] };

interface SendTabProps {
  trade: ExecutionTrade;
  actions: ExecutionActions;
  initialRecipient?: SendRecipient;
}

/** Send documents to the buyer or the supplier, with recipient locks and safety checks. */
export function SendTab({ trade, actions, initialRecipient = 'buyer' }: SendTabProps) {
  const [recipient, setRecipient] = useState<SendRecipient>(initialRecipient);
  const [picked, setPicked] = useState<Set<string>>(new Set(DEFAULT_PICKS[initialRecipient]));
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const isBuyer = recipient === 'buyer';
  const party = isBuyer ? trade.buyer : trade.supplier;

  const documents = useMemo(
    () =>
      trade.documents
        .map((d) => ({ id: d.id, name: d.name, certificate: d.certificate, ...sendableFor(d, recipient, trade) }))
        .filter((d) => d.copy.status !== 'not_needed'),
    [trade, recipient],
  );
  const attachments = documents.filter((d) => d.ok && picked.has(d.id)).map((d) => (d.certificate ? `${d.name} · Aquifert copy` : d.name));

  const changeRecipient = (next: SendRecipient) => {
    setRecipient(next);
    setPicked(new Set(DEFAULT_PICKS[next]));
    setSentMessage(null);
  };

  const toggle = (id: string) => {
    setSentMessage(null);
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const send = () => {
    const who = `${party.name || (isBuyer ? "the buyer" : "the supplier")} (${party.email || "no email"})`;
    const what = attachments.join(", ") || "the selected documents";
    const ok = window.confirm(`Send ${what} to ${who}?\n\nThis is the last check. A supplier document must not go to the buyer, and a buyer document must not go to the supplier.`);
    if (!ok) return;
    actions.deliver({ recipient, to: party.email, subject: `${trade.reference} | ${trade.shortLabel} | ${isBuyer ? 'Documents' : 'Order documents'}`, body: isBuyer ? `Dear ${trade.buyer.name}, please find the documents for this trade.` : `Please find the order documents for ${trade.reference}.`, ids: [...picked] });
    actions.log({ at: 'Just now', channel: 'Email', actor: 'You', area: 'Documents', what: `Sent ${attachments.length} documents to ${party.name}`, detail: attachments.join(', '), highlight: true });
    setSentMessage(`Sent ${attachments.length} documents to ${party.name}. It shows in History.`);
  };

  return (
    <div className="flex flex-col gap-4">
      <RecipientPicker value={recipient} onChange={changeRecipient} buyer={trade.buyer} supplier={trade.supplier} />
      <div className="grid items-start gap-4 lg:grid-cols-[5fr_6fr]">
        <DocumentPicker recipientLabel={recipient} documents={documents} picked={picked} onToggle={toggle} />
        <EmailComposer
          to={party.email}
          recipientName={party.name}
          subject={`${trade.reference} | ${trade.shortLabel} | ${isBuyer ? 'Documents' : 'Order documents'}`}
          body={
            isBuyer
              ? `Dear ${trade.buyer.name},\n\nPlease find attached the latest documents for your ${trade.shortLabel} order (${trade.reference}). We will send the shipping documents as soon as loading completes.\n\nBest regards,\nAquifert Team`
              : `Dear ${trade.supplier.name} team,\n\nPlease find attached our documents for ${trade.reference}. Kindly confirm receipt and send the COA, COO, TDS and loading schedule.\n\nBest regards,\nAquifert Team`
          }
          attachments={attachments}
          guards={
            isBuyer
              ? ['No supplier name or supplier cost in any attachment', 'Certificates are Aquifert copies', `Buyer price matches the accepted firm offer: ${formatPricePerMT(trade.buyerPricePerMT)}`]
              : ['No buyer name or buyer price in any attachment', `Prices use the supplier cost: ${formatPricePerMT(trade.supplierCostPerMT)}`, `Reference ${trade.reference} on every document`]
          }
          onSend={send}
        />
      </div>
      {sentMessage ? (
        <p role="status" className="rounded-[14px] bg-green-soft px-4 py-3.5 text-sm font-bold text-green-text">{sentMessage}</p>
      ) : null}
    </div>
  );
}
