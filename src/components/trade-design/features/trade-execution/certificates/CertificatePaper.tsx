import { AquifertLogo } from '@/components/trade-design/AquifertLogo';
import { cn } from '@/components/trade-design/cn';
import type { Certificate, RedactionAction } from '@/components/trade-design/types';

interface CertificatePaperProps {
  certificate: Certificate;
  variant: 'original' | 'aquifert';
  supplierName: string;
  tradeLabel: string;
  actionFor: (ruleKey: string | undefined) => RedactionAction;
}

/** Paper preview of a certificate: the supplier original (removals marked) or the Aquifert copy. */
export function CertificatePaper({ certificate, variant, supplierName, tradeLabel, actionFor }: CertificatePaperProps) {
  const original = variant === 'original';
  const fields = certificate.fields
    .map((f) => ({ ...f, action: actionFor(f.rule) }))
    .filter((f) => original || f.action !== 'remove');

  return (
    <div className={cn('min-h-[520px] bg-white p-6 font-serif text-[11.5px] leading-relaxed text-[#1A1A1A] shadow-card', original ? 'border border-line' : 'border-[1.5px] border-[#9FC9AE]')}>
      {original ? (
        <div className="mb-3.5 flex items-start justify-between rounded-md border-2 border-dashed border-red bg-red/5 p-2">
          <div className="font-sans">
            <b className="text-[15px] text-[#2F5D2F]">{supplierName.toUpperCase()}</b>
            <br />[SUPPLIER ADDRESS]
            <br />[SUPPLIER PHONE] · [SUPPLIER EMAIL]
          </div>
          <span className="flex size-11 items-center justify-center rounded-full bg-[#CFE3CF] font-sans font-extrabold text-[#2F5D2F]" aria-hidden="true">WF</span>
        </div>
      ) : (
        <div className="mb-3.5 flex items-start justify-between border-b border-line-strong pb-2">
          <span className="max-w-[260px] font-sans text-[8px] text-ink-muted">Aquifert Limited · Company No. 14506592 · 71-75 Shelton Street, London WC2H 9JQ</span>
          <AquifertLogo size="sm" className="text-base" />
        </div>
      )}
      <p className="mb-2.5 text-center text-[15px] font-bold">{certificate.title}</p>
      <dl>
        {!original && certificate.type !== 'COO' ? (
          <div className="mb-1 grid grid-cols-[140px_1fr] gap-2.5 rounded bg-[#EAF4FC] px-1 py-0.5"><dt className="text-[10px] font-bold">TRADE REF</dt><dd>{tradeLabel}</dd></div>
        ) : null}
        {fields.map((f) => {
          const marked = original && f.action !== 'keep';
          const replaced = !original && f.action === 'replace';
          return (
            <div key={f.label} className={cn('mb-1 grid grid-cols-[140px_1fr] gap-2.5 rounded px-1 py-0.5', marked && 'bg-red/5 outline-dashed outline-2 outline-red', replaced && 'bg-[#EAF4FC]')}>
              <dt className="text-[10px] font-bold tracking-wide">{f.label}</dt>
              <dd className={cn(original && f.action === 'remove' && 'line-through')}>{replaced ? f.replacement : f.value}</dd>
            </div>
          );
        })}
      </dl>
      {certificate.results.length > 0 ? (
        <table className="mt-2.5 w-full border-collapse text-[11px]">
          <thead>
            <tr className="border-b border-[#1A1A1A]"><th className="py-1 text-left">Parameter</th><th className="text-left">Method</th><th className="text-right">Specification</th><th className="text-right">Result</th></tr>
          </thead>
          <tbody>
            {certificate.results.map((r) => (
              <tr key={r.parameter}><td className="py-1">{r.parameter}</td><td>{r.method}</td><td className="text-right">{r.specification}</td><td className="text-right">{r.result}</td></tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {original ? (
        <p className="mt-4 rounded-md border-2 border-dashed border-red bg-red/5 px-2 py-1.5">Signed for {supplierName} · [SUPPLIER SIGNATORY]</p>
      ) : (
        <p className="mt-4 text-[10px] text-ink-2">{certificate.footer}</p>
      )}
    </div>
  );
}
