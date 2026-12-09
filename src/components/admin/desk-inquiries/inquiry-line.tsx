"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { CopyText } from "@/components/admin/copy-text";
import { Pill } from "@/components/admin/ui";
import type { InquiryRow } from "@/lib/desk-inquiries/model";

function when(at: string) {
  const time = Date.parse(at);
  if (!Number.isFinite(time)) return "—";
  const mins = Math.max(0, Math.round((Date.now() - time) / 60000));
  const rel = mins < 60 ? `${mins}m ago` : mins < 60 * 24 ? `${Math.round(mins / 60)}h ago` : `${Math.round(mins / 1440)}d ago`;
  const local = new Date(time).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
  return { local, rel };
}

function cell(value: string) {
  return value || "—";
}

function sourceLabel(row: InquiryRow) {
  if (row.source === "ai_agent") return `AI · ${row.channel}`;
  if (row.source === "contact") return "Contact";
  return "Trade Desk App";
}

export function InquiryLine({ row }: { row: InquiryRow }) {
  const router = useRouter();
  const stamp = when(row.at);
  return (
    <tr
      className="cursor-pointer border-t border-border hover:bg-s2/60"
      onClick={() => router.push(row.href)}
    >
      <td className="px-3 py-2.5">
        <Link href={row.href} className="font-semibold text-blue no-underline" onClick={(event) => event.stopPropagation()}>
          {row.ref}
        </Link>
      </td>
      <td className="whitespace-nowrap px-3 py-2.5" title={typeof stamp === "object" ? stamp.rel : ""}>
        {typeof stamp === "object" ? stamp.local : stamp}
      </td>
      <td className="px-3 py-2.5">
        <Pill tone={row.source === "ai_agent" ? "teal" : row.source === "contact" ? "amber" : "blue"}>{sourceLabel(row)}</Pill>
      </td>
      <td className="px-3 py-2.5">{cell(row.buyerName)}</td>
      <td className="px-3 py-2.5">{cell(row.company)}</td>
      <td className="px-3 py-2.5" onClick={(event) => event.stopPropagation()}>
        <CopyText value={row.contact} />
      </td>
      <td className="px-3 py-2.5">
        {cell(row.product)}
        {row.grade ? <span className="block text-[11px] text-dim">{row.grade}</span> : null}
      </td>
      <td className="whitespace-nowrap px-3 py-2.5">{cell(row.quantity)}</td>
      <td className="px-3 py-2.5">{cell(row.packaging)}</td>
      <td className="px-3 py-2.5">{cell(row.incoterm)}</td>
      <td className="px-3 py-2.5">{cell(row.destination)}</td>
      <td className="px-3 py-2.5">{cell(row.window)}</td>
      <td className="whitespace-nowrap px-3 py-2.5">{cell(row.targetPrice)}</td>
      <td className="px-3 py-2.5">{row.quotes}</td>
      <td className="px-3 py-2.5">{row.completeness || "—"}</td>
      <td className="whitespace-nowrap px-3 py-2.5">{row.status}</td>
      <td className="px-3 py-2.5">
        <Link href={row.href} className="font-semibold text-blue no-underline" onClick={(event) => event.stopPropagation()}>
          View
        </Link>
      </td>
    </tr>
  );
}
