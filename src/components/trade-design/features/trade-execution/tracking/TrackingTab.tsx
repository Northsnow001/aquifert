import { TradeTracker } from '@/components/trade-design/features/tracker/TradeTracker';
import type { ExecutionActions } from '@/components/trade-design/actions';
import type { ExecutionTrade } from '@/components/trade-design/types';
import { CadenceCard } from './CadenceCard';
import { RepliesFeed } from './RepliesFeed';
import { TrackerControls } from './TrackerControls';

interface TrackingTabProps {
  trade: ExecutionTrade;
  actions: ExecutionActions;
  onCertificates: () => void;
}

export function TrackingTab({ trade, actions, onCertificates }: TrackingTabProps) {
  const move = (by: 1 | -1) => {
    // TODO: POST /trades/:id/tracker — logs the move, emails the buyer and regenerates the trade summary.
    actions.moveStep(by);
    actions.log({ at: 'Just now', channel: 'System', actor: 'You', area: 'Tracking', what: by === 1 ? `Step ${trade.trackerStep} marked done` : `Moved back from step ${trade.trackerStep}`, highlight: true });
  };
  return (
    <div className="flex flex-col gap-5">
      <TradeTracker
        current={trade.trackerStep}
        title="Trade tracker · 10 steps"
        description="Starts when the buyer accepts the quote and ends when the trade is closed."
        footer={<TrackerControls step={trade.trackerStep} onBack={() => move(-1)} onNext={() => move(1)} />}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        {trade.cadences.map((c) => (
          <CadenceCard key={c.id} cadence={c} onToggle={(enabled) => actions.setCadence(c.id, { enabled })} onFrequency={(frequency) => actions.setCadence(c.id, { frequency })} />
        ))}
      </div>
      <RepliesFeed
        replies={trade.replies}
        onAction={(reply) => {
          if (reply.action === 'Make Aquifert copies') onCertificates();
          if (reply.action === 'Update tracker') window.scrollTo({ top: 0, behavior: 'smooth' });
          // TODO: Reply opens the email composer for this thread.
        }}
      />
    </div>
  );
}
