import { useEffect, useRef } from 'react'
import { ArrowRight, X } from 'lucide-react'
import { useNavigate } from '@/analytics-workspace/router'
import { useBalance } from '@/analytics-workspace/api/hooks'
import { fmt, fmtPct } from '@/analytics-workspace/lib/format'
import { PanelSkeleton } from './DataPanel'

export function CountryDrawer({ iso3, displayName, onClose }: { iso3: string; displayName: string; onClose: () => void }) {
  const balance = useBalance(iso3)
  const navigate = useNavigate()
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => { closeRef.current?.focus() }, [iso3])
  const latest = balance.data?.years.at(-1)
  return (
    <aside className="fixed bottom-4 right-4 top-[88px] z-50 flex w-[min(360px,calc(100vw-32px))] flex-col overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--surface)] shadow-xl" aria-label={`${displayName} country selection`}>
      <div className="flex items-start justify-between border-b border-[var(--border)] p-4"><div><p className="section-title">Selected country</p><h2 className="mt-1 text-lg font-semibold">{displayName}</h2><p className="mt-0.5 text-xs text-[var(--text2)]">{iso3} · 2016 supply and demand</p></div><button ref={closeRef} type="button" className="icon-button" onClick={onClose} aria-label="Clear country selection"><X className="h-4 w-4" /></button></div>
      <div className="flex-1 p-4">{balance.isLoading ? <PanelSkeleton /> : balance.isError || !latest ? <div className="empty-state"><p>Country balance unavailable.</p><button className="button-secondary mt-3" type="button" onClick={() => balance.refetch()}>Retry</button></div> : <>
        <div className="grid grid-cols-2 gap-x-4 gap-y-5">{[
          ['Production', latest.production], ['Exports', latest.exports], ['Imports', latest.imports], ['Apparent consumption', latest.consumption],
        ].map(([label, value]) => <div key={label as string}><p className="text-xs text-[var(--text2)]">{label}</p><p className="numeric mt-1 text-lg font-semibold">{fmt(value as number)}</p></div>)}</div>
        <div className={`mt-5 rounded-md p-3 ${latest.net >= 0 ? 'bg-[var(--green-soft)]' : 'bg-[var(--blue-soft)]'}`}><p className="text-xs font-medium">Net trade position</p><p className={`numeric mt-1 text-xl font-semibold ${latest.net >= 0 ? 'text-[var(--green)]' : 'text-[var(--accent)]'}`}>{latest.net > 0 ? '+' : ''}{fmt(latest.net)} <span className="text-xs font-normal">000 t</span></p></div>
        <dl className="mt-5 space-y-2 text-xs"><div className="flex justify-between gap-4"><dt className="text-[var(--text2)]">Imports vs previous 5 years</dt><dd className="numeric font-medium">{fmtPct(balance.data?.vs5yr.importsPct, 1, true)}</dd></div><div className="flex justify-between gap-4"><dt className="text-[var(--text2)]">Exports vs previous 5 years</dt><dd className="numeric font-medium">{fmtPct(balance.data?.vs5yr.exportsPct, 1, true)}</dd></div></dl>
      </>}</div>
      <div className="border-t border-[var(--border)] p-4"><button type="button" className="button-primary w-full justify-center" onClick={() => navigate(`/country/${iso3}`)}>Open Country Report <ArrowRight className="h-4 w-4" /></button></div>
    </aside>
  )
}
