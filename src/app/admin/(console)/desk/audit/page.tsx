import Link from "next/link";
import { ensureLocalTradeBook } from "@/lib/trade-book/seed";
import { readTradeBook } from "@/lib/trade-book/store";

export const dynamic = "force-dynamic";

export default async function AuditIndexPage() {
  await ensureLocalTradeBook();
  const book = await readTradeBook();
  const rows = [...book.audit].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 40);
  return (
    <div>
      <h1>Audit trail</h1>
      <p>Every acceptance, request, upload, conversion and send is recorded against its trade.</p>
      <ul>
        {book.trades.map((trade) => (
          <li key={trade.id}><Link href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/audit`}>{trade.ref}</Link></li>
        ))}
      </ul>
      <table>
        <thead><tr><th>When</th><th>Trade</th><th>Action</th><th>Detail</th></tr></thead>
        <tbody>
          {rows.map((row) => {
            const trade = book.trades.find((item) => item.id === row.tradeId);
            return (
              <tr key={row.id}>
                <td>{new Date(row.at).toLocaleString("en-GB")}</td>
                <td>{trade ? <Link href={`/admin/desk/execution/${encodeURIComponent(trade.ref)}/audit`}>{trade.ref}</Link> : row.tradeId}</td>
                <td>{row.action}</td>
                <td>{row.detail}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
