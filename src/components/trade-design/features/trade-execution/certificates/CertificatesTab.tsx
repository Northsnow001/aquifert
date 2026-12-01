import { useState } from 'react';
import { Card } from '@/components/trade-design/ui/card';
import type { ExecutionActions } from '@/components/trade-design/actions';
import { certificateState } from '@/components/trade-design/lib/execution';
import type { CertificateType, ExecutionTrade } from '@/components/trade-design/types';
import { CertificateCards } from './CertificateCards';
import { CertificateDropzone } from './CertificateDropzone';
import { CertificateReview } from './CertificateReview';

const FLOW = ['Upload', 'Supplier details removed', 'Review side by side', 'Approve for the buyer'];

/** COA, COO and TDS → Aquifert copies with every supplier detail removed. */
export function CertificatesTab({ trade, actions }: { trade: ExecutionTrade; actions: ExecutionActions }) {
  const [selected, setSelected] = useState<CertificateType>('COA');
  const certificate = trade.certificates.find((c) => c.type === selected);
  const state = certificateState(trade, selected);

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-wrap items-center gap-5 p-5">
        <div className="min-w-[280px] flex-1">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-blue">Aquifert copies of supplier certificates</p>
          <p className="mt-1 text-[15px] leading-relaxed text-ink-2">
            Upload the supplier’s COA, COO and TDS. We take out everything that identifies the supplier, put the details on Aquifert letterhead and show you both side by side.
            Approve the Aquifert copy to make it available to send to the buyer.
          </p>
        </div>
        <ol className="flex flex-wrap gap-2">
          {FLOW.map((step, i) => (
            <li key={step} className="flex items-center gap-2 rounded-full bg-page px-3 py-2 text-[13px] font-bold">
              <span className="flex size-[22px] items-center justify-center rounded-full bg-navy text-[11px] text-white">{i + 1}</span>
              {step}
            </li>
          ))}
        </ol>
      </Card>
      <CertificateCards certificates={trade.certificates} stateOf={(t) => certificateState(trade, t)} selected={selected} onSelect={setSelected} />
      {certificate && state === 'not_uploaded' ? (
        <CertificateDropzone certificateName={certificate.name} supplierName={trade.supplier.name} onUpload={(file) => actions.upload(selected, file)} onRequest={() => actions.request(selected)} />
      ) : null}
      {certificate && state !== 'not_uploaded' ? (
        <CertificateReview
          certificate={certificate}
          state={state}
          supplierName={trade.supplier.name}
          tradeLabel={`${trade.reference} · ${trade.buyer.name}`}
          onApprove={() => actions.approve(selected)}
          onRuleChange={(key, action) => actions.setRule(selected, key, action)}
        />
      ) : null}
    </div>
  );
}
