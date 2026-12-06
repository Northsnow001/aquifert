import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { useNavigate } from '@/analytics-workspace/router'
import { useMeta } from '@/analytics-workspace/api/hooks'

export function CountrySearch({ currentIso3, onSelect }: { currentIso3?: string; onSelect?: (iso3: string) => void }) {
  const meta = useMeta()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const matches = useMemo(() => {
    if (!query.trim()) return []
    const needle = query.toLowerCase()
    return meta.data?.countries.filter((country) => country.iso3 && `${country.displayName} ${country.iso3}`.toLowerCase().includes(needle)).slice(0, 8) ?? []
  }, [meta.data, query])
  const select = (iso3: string) => { setQuery(''); setOpen(false); onSelect?.(iso3); if (!onSelect) navigate(`/country/${iso3}`) }
  return (
    <div className="relative w-full min-[500px]:w-72">
      <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[var(--text2)]" />
      <input className="form-control pl-9" value={query} onChange={(event) => { setQuery(event.target.value); setOpen(true) }} onFocus={() => setOpen(true)} onKeyDown={(event) => { if (event.key === 'Enter' && matches[0]?.iso3) { event.preventDefault(); select(matches[0].iso3) } if (event.key === 'Escape') setOpen(false) }} placeholder={currentIso3 ? `Search another country · ${currentIso3}` : 'Search country or ISO3'} aria-label="Search country" aria-expanded={open && Boolean(query)} aria-controls="country-suggestions" />
      {open && query && <div id="country-suggestions" className="absolute left-0 right-0 top-11 z-40 overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)] shadow-lg" role="listbox">
        {meta.isLoading ? <p className="p-3 text-xs text-[var(--text2)]">Loading countries…</p> : matches.length ? matches.map((country) => <button type="button" role="option" aria-selected="false" key={`${country.iso3}-${country.name}`} className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-[var(--surface2)] focus:bg-[var(--surface2)]" onClick={() => select(country.iso3!)}><span>{country.displayName}</span><span className="numeric text-xs text-[var(--text2)]">{country.iso3}</span></button>) : <p className="p-3 text-xs text-[var(--text2)]">No matching country found.</p>}
      </div>}
    </div>
  )
}
