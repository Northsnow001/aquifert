import { Badge } from '@/components/trade-design/ui/badge';
import { SegmentBar } from '@/components/trade-design/ui/segment-bar';
import { cn } from '@/components/trade-design/cn';
import type { Certificate, CertificateState, CertificateType } from '@/components/trade-design/types';

export const CERT_STATE_META: Record<CertificateState, { label: string; tone: 'green' | 'amber' | 'neutral'; steps: number; note: string }> = {
  approved: { label: 'Approved', tone: 'green', steps: 4, note: 'Aquifert copy ready to send to the buyer' },
  to_review: { label: 'Ready to review', tone: 'amber', steps: 3, note: 'Supplier details removed, waiting for your approval' },
  not_uploaded: { label: 'Not uploaded', tone: 'neutral', steps: 0, note: 'Upload or request it from the supplier' },
};

interface CertificateCardsProps {
  certificates: Certificate[];
  stateOf: (type: CertificateType) => CertificateState;
  selected: CertificateType;
  onSelect: (type: CertificateType) => void;
}

export function CertificateCards({ certificates, stateOf, selected, onSelect }: CertificateCardsProps) {
  return (
    <div role="group" aria-label="Certificates" className="grid gap-3.5 md:grid-cols-3">
      {certificates.map((cert) => {
        const meta = CERT_STATE_META[stateOf(cert.type)];
        const active = cert.type === selected;
        return (
          <button
            key={cert.type}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(cert.type)}
            className={cn('flex flex-col gap-2.5 rounded-2xl border-[1.5px] bg-white p-4 text-left transition-shadow', active ? 'border-blue shadow-raised' : 'border-line hover:border-blue/50')}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2.5">
                <span className={cn('flex size-10 items-center justify-center rounded-xl text-[13px] font-extrabold', active ? 'bg-navy text-white' : 'bg-slate-chip text-slate-deep')}>{cert.type}</span>
                <span>
                  <span className="block text-[15px] font-extrabold">{cert.name}</span>
                  <span className="block text-xs text-ink-muted">{cert.fileName}</span>
                </span>
              </span>
              <Badge tone={meta.tone}>{meta.label}</Badge>
            </span>
            <SegmentBar total={4} done={meta.steps} showCurrent={false} label={`${meta.steps} of 4 steps done`} />
            <span className="text-xs text-ink-muted">{meta.note}</span>
          </button>
        );
      })}
    </div>
  );
}
