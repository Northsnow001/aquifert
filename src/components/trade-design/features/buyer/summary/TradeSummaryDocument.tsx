import { AquifertLogo } from '@/components/trade-design/AquifertLogo';
import type { TrackerPosition, TradeSummaryData } from '@/components/trade-design/types';
import { SummaryDocuments, SummaryHeading, SummaryKeyValues, SummaryTimeline } from './SummaryParts';

interface TradeSummaryDocumentProps {
  data: TradeSummaryData;
  current: TrackerPosition;
}

/**
 * One A4 page (794 × 1123 px at 96 dpi). Never contains supplier data.
 * TODO: the server renders the same layout to PDF (interim on every step change, final at step 10).
 */
export function TradeSummaryDocument({ data, current }: TradeSummaryDocumentProps) {
  return (
    <article
      aria-label={`Trade summary ${data.tradeReference}`}
      className="print-page flex h-[1123px] w-[794px] shrink-0 flex-col gap-3.5 overflow-hidden border border-line bg-white px-10 pb-[26px] pt-[34px] text-[10.5px] leading-[1.4] text-[#1A2433] shadow-paper"
    >
      <header className="flex items-start justify-between gap-4 border-b-[3px] border-navy pb-3">
        <div>
          <AquifertLogo size="sm" className="text-[22px]" />
          <p className="mt-1 text-[8.5px] text-ink-muted">Aquifert Limited · Company No. 14506592 · 71-75 Shelton Street, London WC2H 9JQ</p>
        </div>
        <div className="text-right">
          <p className="text-lg font-extrabold tracking-[0.06em] text-navy">TRADE SUMMARY</p>
          <p className="mt-0.5 font-mono text-[10.5px]">{data.tradeReference} · {data.reference}</p>
          <p className="mt-px text-[9px] text-ink-muted">
            Generated {data.generatedAt} · <b className="text-amber-text">{data.version === 'final' ? 'Final' : 'Interim'}</b>
          </p>
        </div>
      </header>

      <section>
        <SummaryHeading>1 · Parties and trade</SummaryHeading>
        <dl className="grid grid-cols-3 gap-x-[18px] gap-y-1.5">
          {data.parties.map((p) => (
            <div key={p.label}>
              <dt className="text-[8px] font-bold uppercase tracking-[0.1em] text-ink-muted">{p.label}</dt>
              <dd className="mt-px text-[11px] font-bold">{p.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid grid-cols-[1.1fr_1fr] gap-5">
        <section>
          <SummaryHeading>2 · Product and shipment</SummaryHeading>
          <SummaryKeyValues rows={data.product} />
        </section>
        <section className="flex flex-col">
          <SummaryHeading>5 · Financial summary</SummaryHeading>
          <dl>
            {data.financial.map((f) => (
              <div key={f.label} className="flex justify-between gap-2 border-b border-[#F0F2F6] py-[3.5px]">
                <dt className="text-ink-2">{f.label}</dt>
                <dd className={`text-right font-mono ${f.tone === 'good' ? 'font-extrabold' : 'font-semibold'}`}>{f.value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-2 flex items-center justify-between rounded-md bg-navy px-3 py-2.5 text-white">
            <b className="text-[11px]">Balance outstanding</b>
            <b className="font-mono text-[13px]">{data.balanceOutstanding}</b>
          </div>
        </section>
      </div>

      <section>
        <SummaryHeading>3 · Trade timeline</SummaryHeading>
        <SummaryTimeline current={current} dates={data.timelineDates} />
      </section>

      <section>
        <SummaryHeading>4 · Process and documents</SummaryHeading>
        <SummaryDocuments rows={data.documents} />
      </section>

      <footer className="mt-auto flex items-end justify-between gap-4 border-t border-line-strong pt-2.5 text-[8px] leading-[1.45] text-ink-muted">
        <p className="max-w-[560px]">
          Generated automatically by Aquifert ONE from the trade record. {data.version === 'final' ? 'Final summary.' : 'Interim summary: the final version is issued when the trade reaches step 10, Trade closed.'} Figures in USD; weights in metric tonnes (MT). Certificates are provided as Aquifert copies.
        </p>
        <p className="whitespace-nowrap text-right"><b className="text-brand">aquifert.com</b><br />Page 1 of 1</p>
      </footer>
    </article>
  );
}
