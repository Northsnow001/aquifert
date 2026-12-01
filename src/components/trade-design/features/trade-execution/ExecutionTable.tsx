import Link from 'next/link';
import { Badge } from '@/components/trade-design/ui/badge';
import { Button } from '@/components/trade-design/ui/button';
import { ProgressBar } from '@/components/trade-design/ui/segment-bar';
import { EmptyState } from '@/components/trade-design/ui/states';
import { Table, TableScroll, Td, Th } from '@/components/trade-design/ui/table';
import { TRACKER_STEPS } from '@/components/trade-design/data/tracker';
import type { CertificateState, ExecutionRow } from '@/components/trade-design/types';

const CERT_TONE: Record<CertificateState, 'green' | 'amber' | 'neutral'> = { approved: 'green', to_review: 'amber', not_uploaded: 'neutral' };

/** Trade execution list rows. */
export function ExecutionTable({ rows }: { rows: ExecutionRow[] }) {
  if (rows.length === 0) return <EmptyState title="No trades here" description="Try another filter." />;
  return (
    <TableScroll>
      <Table className="min-w-[1080px]">
        <thead>
          <tr>
            <Th>Trade</Th>
            <Th>Buyer</Th>
            <Th>Buyer documents</Th>
            <Th>Supplier documents</Th>
            <Th>Aquifert copies</Th>
            <Th>Trade stage (of 10)</Th>
            <Th>Next action</Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const to = row.sample ? '#' : `/admin/desk/execution/${row.id}`;
            return (
              <tr key={row.id} className={row.sample ? 'opacity-75' : undefined}>
                <Td>
                  <Link href={to} className="block hover:underline">
                    <span className="block font-mono text-xs font-bold text-blue">{row.reference}</span>
                    <span className="block text-[15px] font-bold">{row.product}</span>
                    <span className="block text-xs text-ink-muted">{row.route}</span>
                  </Link>
                  {row.sample ? <Badge className="mt-1">Sample</Badge> : null}
                </Td>
                <Td>{row.buyerName}</Td>
                <Td>
                  <b>{row.buyerDocs.sent} of {row.buyerDocs.total} sent</b>
                  <ProgressBar value={(row.buyerDocs.sent / row.buyerDocs.total) * 100} className="mt-1.5" label="Buyer documents sent" />
                </Td>
                <Td>
                  <b>{row.supplierDocs.sent} of {row.supplierDocs.total} sent</b>
                  <ProgressBar value={(row.supplierDocs.sent / row.supplierDocs.total) * 100} className="mt-1.5" barClassName="bg-orange" label="Supplier documents sent" />
                </Td>
                <Td>
                  <span className="flex gap-1">
                    {row.certificates.map((c) => (
                      <Badge key={c.type} tone={CERT_TONE[c.state]} className="px-2">{c.type}</Badge>
                    ))}
                  </span>
                </Td>
                <Td>
                  <Badge tone="blue">Step {row.trackerStep} · {TRACKER_STEPS[row.trackerStep]}</Badge>
                </Td>
                <Td>
                  <Button asChild size="sm">
                    <Link href={to}>{row.nextAction} →</Link>
                  </Button>
                </Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </TableScroll>
  );
}
