import { Badge } from '@/components/trade-design/ui/badge';
import { COPY_STATUS_META } from '@/components/trade-design/lib/execution';
import type { PartyCopy } from '@/components/trade-design/types';

/** One party's copy of a document: status pill + note. */
export function CopyCell({ copy }: { copy: PartyCopy }) {
  const meta = COPY_STATUS_META[copy.status];
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Badge tone={meta.tone}>
        <span aria-hidden="true">{meta.icon}</span> {meta.label}
      </Badge>
      <span className="text-[11px] text-ink-muted">{copy.note}</span>
    </span>
  );
}
