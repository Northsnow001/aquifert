import { StatCard } from '@/components/aq-zero-design/ui/stat-card';
import type { FirmOfferRequest } from '@/components/aq-zero-design/types';

export function FirmOfferStats({ requests }: { requests: FirmOfferRequest[] }) {
  const n = (s: FirmOfferRequest['state']) => requests.filter((r) => r.state === s).length;
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatCard label="In progress" value={String(n('progress'))} valueClassName="text-blue" />
      <StatCard label="Offers for you to review" value={String(n('offer'))} valueClassName="text-orange-text" />
      <StatCard label="Accepted, now trades" value={String(n('accepted'))} valueClassName="text-green-text" />
      <StatCard label="Expired or declined" value={String(n('expired'))} valueClassName="text-ink-muted" />
    </div>
  );
}
