import { Download } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/trade-design/ui/badge';
import { Button } from '@/components/trade-design/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/trade-design/ui/card';
import { FileIcon } from '@/components/trade-design/ui/file-icon';
import type { BuyerTrade } from '@/components/trade-design/types';
import { DOC_STATUS_META } from './buyerTone';

/** Documents the desk has shared on one trade, plus what is coming next (names only). */
export function BuyerDocumentsCard({ trade }: { trade: BuyerTrade }) {
  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <div>
          <CardTitle>Documents</CardTitle>
          <CardDescription>{trade.documentsNote}</CardDescription>
        </div>
        {/* TODO: GET a zip of the visible documents (signed URL). */}
        <Button variant="secondary" size="sm" disabled={trade.documents.length === 0}><Download />Download all (ZIP)</Button>
      </CardHeader>
      <ul>
        {trade.documents.map((d) => {
          const meta = DOC_STATUS_META[d.status];
          return (
            <li key={d.id} className="flex flex-wrap items-center gap-3.5 border-b border-line-soft px-5 py-3.5">
              <FileIcon className="h-10 w-[34px]" />
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-bold">{d.name}</p>
                <p className="text-xs text-ink-muted"><span className="font-mono">{d.reference}</span> · {d.status === 'auto' ? `auto-generated · ${d.sharedAt.toLowerCase()}` : d.sharedAt === 'Accepted' ? 'shared earlier' : `shared ${d.sharedAt}`}</p>
              </div>
              <Badge tone={meta.tone}>{meta.label}</Badge>
              <Button asChild variant="secondary" size="sm"><Link href={d.href || `/hub/trade/${encodeURIComponent(trade.id)}/summary`}>View</Link></Button>
              {d.href && d.type !== 'Summary' ? <Button asChild variant="secondary" size="sm" aria-label={`Download ${d.name}`}><a href={`${d.href}?download=1`}><Download /></a></Button> : null}
            </li>
          );
        })}
      </ul>
      {trade.comingNext.length > 0 ? (
        <div className="bg-surface-muted px-5 py-4">
          <p className="mb-2 text-eyebrow uppercase text-ink-muted">Coming next</p>
          <ul className="flex flex-wrap gap-2">
            {trade.comingNext.map((c) => (
              <li key={c.name} className="rounded-[10px] border border-dashed border-line-dashed bg-white px-3 py-1.5 text-[13px]">
                <b>{c.name}</b> <span className="text-ink-subtle">{c.when}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Card>
  );
}
