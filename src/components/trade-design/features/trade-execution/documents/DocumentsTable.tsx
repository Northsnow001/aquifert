import { Fragment } from 'react';
import { Button } from '@/components/trade-design/ui/button';
import { FileIcon } from '@/components/trade-design/ui/file-icon';
import { Table, TableScroll, Td, Th } from '@/components/trade-design/ui/table';
import { DOC_GROUP_META } from '@/components/trade-design/data/meta';
import { buyerCopyOf, visibilityLock } from '@/components/trade-design/lib/execution';
import type { DocGroupKey, ExecutionDocument, ExecutionTrade } from '@/components/trade-design/types';
import { CopyCell } from './CopyCell';
import { VisibilityToggle } from './VisibilityToggle';

interface DocumentsTableProps {
  trade: ExecutionTrade;
  documents: ExecutionDocument[];
  onToggleVisible: (docId: string) => void;
  onAction: (doc: ExecutionDocument, action: DocumentAction) => void;
}

export type DocumentAction = 'Send' | 'Chase' | 'Request' | 'Make Aquifert copy';

function actionFor(doc: ExecutionDocument, trade: ExecutionTrade): DocumentAction {
  const buyer = buyerCopyOf(doc, trade);
  if (doc.certificate && !trade.approved[doc.certificate]) return 'Make Aquifert copy';
  if (buyer.status === 'ready' || doc.supplierCopy.status === 'ready') return 'Send';
  if (buyer.status === 'after_loading' || doc.supplierCopy.status === 'requested') return 'Chase';
  return 'Request';
}

const GROUPS: DocGroupKey[] = ['contract', 'supplier', 'quality', 'shipping'];

/** Every document for the trade, grouped, with both parties' copies and the buyer visibility switch. */
export function DocumentsTable({ trade, documents, onToggleVisible, onAction }: DocumentsTableProps) {
  return (
    <TableScroll>
      <Table className="min-w-[1240px]">
        <thead>
          <tr>
            <Th>Document</Th>
            <Th>Made by</Th>
            <Th>Buyer copy · {trade.buyer.name}</Th>
            <Th>Supplier copy · {trade.supplier.name}</Th>
            <Th>Shown in buyer’s app</Th>
            <Th className="text-right">Actions</Th>
          </tr>
        </thead>
        <tbody>
          {GROUPS.map((group) => {
            const rows = documents.filter((d) => d.group === group);
            if (rows.length === 0) return null;
            return (
              <Fragment key={group}>
                <tr>
                  <td colSpan={6} className="border-b border-line bg-surface-subtle px-3.5 py-2.5">
                    <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-slate-deep">{DOC_GROUP_META[group].title}</span>
                    <span className="text-xs text-ink-muted"> · {DOC_GROUP_META[group].note}</span>
                  </td>
                </tr>
                {rows.map((doc) => {
                  const action = actionFor(doc, trade);
                  return (
                    <tr key={doc.id}>
                      <Td>
                        <span className="flex items-center gap-3">
                          <FileIcon kind={doc.format} />
                          <span>
                            <b>{doc.name}</b>
                            <span className="block font-mono text-[11px] text-ink-subtle">{doc.reference}</span>
                          </span>
                        </span>
                      </Td>
                      <Td className="text-[13px] text-ink-2">{doc.madeBy}</Td>
                      <Td><CopyCell copy={buyerCopyOf(doc, trade)} /></Td>
                      <Td><CopyCell copy={doc.supplierCopy} /></Td>
                      <Td>
                        <VisibilityToggle
                          id={`vis-${doc.id}`}
                          documentName={doc.name}
                          checked={doc.buyerVisible}
                          lockReason={visibilityLock(doc, trade)}
                          onToggle={() => onToggleVisible(doc.id)}
                        />
                      </Td>
                      <Td className="whitespace-nowrap text-right">
                        {doc.href ? (
                          <Button variant="secondary" size="sm" asChild>
                            <a href={doc.href} target="_blank" rel="noreferrer">View</a>
                          </Button>
                        ) : (
                          <Button variant="secondary" size="sm" disabled>View</Button>
                        )}{' '}
                        {doc.href ? (
                          <Button variant="secondary" size="sm" asChild>
                            <a href={`${doc.href}${doc.href.includes("?") ? "&" : "?"}download=1`}>Download</a>
                          </Button>
                        ) : (
                          <Button variant="secondary" size="sm" disabled>Download</Button>
                        )}{' '}
                        <Button variant={action === 'Send' ? 'blue' : 'secondary'} size="sm" onClick={() => onAction(doc, action)}>
                          {action}
                        </Button>
                      </Td>
                    </tr>
                  );
                })}
              </Fragment>
            );
          })}
        </tbody>
      </Table>
    </TableScroll>
  );
}
