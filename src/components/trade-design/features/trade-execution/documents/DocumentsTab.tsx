import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/trade-design/ui/button';
import { Card, CardHeader } from '@/components/trade-design/ui/card';
import { Segmented } from '@/components/trade-design/ui/segmented';
import { buyerCopyOf, visibilityLock } from '@/components/trade-design/lib/execution';
import type { ExecutionActions } from '@/components/trade-design/actions';
import type { ExecutionDocument, ExecutionTrade } from '@/components/trade-design/types';
import { DocumentsExplainer } from './DocumentsExplainer';
import { DocumentsTable, type DocumentAction } from './DocumentsTable';
import { VisibilityBar } from './VisibilityBar';

type DocFilter = 'all' | 'buyer' | 'supplier' | 'quality';

interface DocumentsTabProps {
  trade: ExecutionTrade;
  actions: ExecutionActions;
  goTo: (tab: 'certificates' | 'send', recipient?: 'buyer' | 'supplier') => void;
  onGuideAction?: (docId: string, action: DocumentAction) => void;
}

export function DocumentsTab({ trade, actions, goTo, onGuideAction }: DocumentsTabProps) {
  const [filter, setFilter] = useState<DocFilter>('all');
  const visibleCount = trade.documents.filter((d) => d.buyerVisible && !visibilityLock(d, trade)).length;

  const documents = useMemo(
    () =>
      trade.documents.filter((d) => {
        if (filter === 'buyer') return !['not_for_party', 'not_needed'].includes(buyerCopyOf(d, trade).status);
        if (filter === 'supplier') return !['not_for_party', 'not_needed'].includes(d.supplierCopy.status);
        if (filter === 'quality') return Boolean(d.certificate);
        return true;
      }),
    [trade, filter],
  );

  const handleAction = (doc: ExecutionDocument, action: DocumentAction) => {
    if (action === 'Make Aquifert copy') goTo('certificates');
    if (action === 'Send' || action === 'Request' || action === 'Chase') {
      if (onGuideAction) onGuideAction(doc.id, action);
      else if (action === 'Send') goTo('send', buyerCopyOf(doc, trade).status === 'ready' ? 'buyer' : 'supplier');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <DocumentsExplainer />
      <VisibilityBar
        buyerName={trade.buyer.name}
        reference={trade.reference}
        visibleCount={visibleCount}
        onShowAll={actions.showAllReady}
        previewHref={`/hub/trade/${encodeURIComponent(trade.id)}`}
      />
      <Card className="overflow-hidden">
        <CardHeader>
          <Segmented<DocFilter>
            label="Filter documents"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All' },
              { value: 'buyer', label: 'For the buyer' },
              { value: 'supplier', label: 'For the supplier' },
              { value: 'quality', label: 'COA, COO, TDS' },
            ]}
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => document.getElementById("execution-checklist")?.scrollIntoView({ behavior: "smooth" })}><Plus />Upload a document</Button>
            <Button variant="blue" onClick={() => goTo('send')}>Send documents</Button>
          </div>
        </CardHeader>
        <DocumentsTable trade={trade} documents={documents} onToggleVisible={actions.toggleVisible} onAction={handleAction} />
      </Card>
    </div>
  );
}
