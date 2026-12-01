import { AlertTriangle, Check, Download } from 'lucide-react';
import { useMemo } from 'react';
import { Badge } from '@/components/trade-design/ui/badge';
import { Button } from '@/components/trade-design/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/trade-design/ui/card';
import type { Certificate, CertificateState, RedactionAction } from '@/components/trade-design/types';
import { CERT_STATE_META } from './CertificateCards';
import { CertificatePaper } from './CertificatePaper';
import { RedactionRules } from './RedactionRules';

interface CertificateReviewProps {
  certificate: Certificate;
  state: CertificateState;
  supplierName: string;
  tradeLabel: string;
  onApprove: () => void;
  onRuleChange: (key: string, action: RedactionAction) => void;
}

/** Side-by-side review of the supplier original and the Aquifert copy, with approval. */
export function CertificateReview({ certificate, state, supplierName, tradeLabel, onApprove, onRuleChange }: CertificateReviewProps) {
  const meta = CERT_STATE_META[state];
  const actions = useMemo(() => Object.fromEntries(certificate.rules.map((r) => [r.key, r.action])) as Record<string, RedactionAction>, [certificate.rules]);
  const defaults = useMemo(() => Object.fromEntries(certificate.rules.map((r) => [r.key, r.action])) as Record<string, RedactionAction>, [certificate.rules]);
  const actionFor = (key: string | undefined): RedactionAction => (key ? actions[key] ?? 'keep' : 'keep');
  const approved = state === 'approved';

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <div>
          <CardTitle className="flex flex-wrap items-center gap-2.5 text-[19px]">
            {certificate.name} · review <Badge tone={meta.tone}>{meta.label}</Badge>
          </CardTitle>
          <CardDescription>Left: what {supplierName} sent. Right: what the buyer will receive.</CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          {/* TODO: replace the stored original and re-run extraction. */}
          <Button variant="secondary">Replace upload</Button>
          {/* TODO: download the generated Aquifert PDF (signed URL). */}
          <Button variant="secondary"><Download />Download Aquifert PDF</Button>
          <Button variant="success" onClick={onApprove} disabled={approved}>
            {approved ? <><Check />Approved</> : 'Approve for the buyer'}
          </Button>
        </div>
      </CardHeader>
      {certificate.official ? (
        <div role="note" className="mx-5 mt-4 flex gap-2.5 rounded-xl border border-amber-line bg-amber-tint p-3.5 text-[13px] leading-relaxed text-amber-deep">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p><b>Official certificate.</b> The original certificate of origin still goes with the shipping documents, because customs and the bank need it. The Aquifert copy is for sharing the details before shipment.</p>
        </div>
      ) : null}
      <div className="grid gap-5 p-5 xl:grid-cols-[1fr_1fr_300px]">
        <div className="min-w-0">
          <p className="mb-2 text-eyebrow uppercase text-ink-muted">Supplier original</p>
          <CertificatePaper certificate={certificate} variant="original" supplierName={supplierName} tradeLabel={tradeLabel} actionFor={actionFor} />
        </div>
        <div className="min-w-0">
          <p className="mb-2 text-eyebrow uppercase text-green-text">Aquifert copy · goes to the buyer</p>
          <CertificatePaper certificate={certificate} variant="aquifert" supplierName={supplierName} tradeLabel={tradeLabel} actionFor={actionFor} />
        </div>
        <RedactionRules rules={certificate.rules} defaults={defaults} onChange={onRuleChange} />
      </div>
      <p className="px-5 pb-4 text-xs text-ink-subtle">The buyer sees the Aquifert copy only, after you approve it.</p>
    </Card>
  );
}
