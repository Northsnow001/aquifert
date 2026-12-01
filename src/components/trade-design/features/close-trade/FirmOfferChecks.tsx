import { AlertTriangle } from 'lucide-react';
import type { FirmOfferCheck } from '@/components/trade-design/types';

/** Mismatches the desk should fix before sending the firm offer. */
export function FirmOfferChecks({ checks }: { checks: FirmOfferCheck[] }) {
  if (checks.length === 0) return null;
  return (
    <div role="alert" className="rounded-2xl border border-amber-line bg-amber-tint p-4">
      <p className="flex items-center gap-2 text-sm font-bold text-amber-deep">
        <AlertTriangle className="size-4" aria-hidden="true" />
        {checks.length} checks before you send
      </p>
      <ul className="mt-2 flex list-disc flex-col gap-1 pl-6 text-[13px] text-amber-deep">
        {checks.map((check) => (
          <li key={check.id}>
            <b>{check.label}:</b> {check.detail}
          </li>
        ))}
      </ul>
    </div>
  );
}
