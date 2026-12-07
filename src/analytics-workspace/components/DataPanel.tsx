import type { ReactNode } from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'
import { useCmsPreviewOverride } from '@/components/cms-preview'
import { useActiveCmsHeading } from '@/analytics-workspace/cms-headings'

interface QueryState {
  isLoading?: boolean
  isError?: boolean
  error?: Error | null
  refetch?: () => void
}

interface DataPanelProps {
  title: string
  description?: string
  actions?: ReactNode
  children: ReactNode
  query?: QueryState
  isEmpty?: boolean
  emptyMessage?: string
  className?: string
  contentClassName?: string
  id?: string
}

export function DataPanel({ title, description, actions, children, query, isEmpty, emptyMessage = 'No data is available for this view.', className = '', contentClassName = '', id }: DataPanelProps) {
  return (
    <section id={id} className={`panel min-w-0 ${className}`} aria-busy={query?.isLoading}>
      <div className="mb-4 flex min-h-8 flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="section-title">{title}</h2>
          {description && <p className="mt-1 text-xs leading-5 text-[var(--text2)]">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div className={contentClassName}>
        {query?.isLoading ? <PanelSkeleton /> : query?.isError ? (
          <div className="empty-state" role="alert">
            <AlertCircle className="mx-auto mb-2 h-5 w-5 text-[var(--red)]" aria-hidden="true" />
            <p className="font-medium text-[var(--text)]">This panel could not be loaded</p>
            <p className="mt-1 text-xs">{query.error?.message ?? 'Check the API connection and try again.'}</p>
            {query.refetch && <button type="button" className="button-secondary mt-3" onClick={() => query?.refetch?.()}><RefreshCw className="h-3.5 w-3.5" /> Retry</button>}
          </div>
        ) : isEmpty ? (
          <div className="empty-state" role="status"><p>{emptyMessage}</p></div>
        ) : children}
      </div>
    </section>
  )
}

export function PanelSkeleton() {
  return (
    <div className="space-y-3" role="status" aria-label="Loading data">
      <div className="skeleton h-4 w-2/5" />
      <div className="skeleton h-28 w-full" />
      <div className="grid grid-cols-3 gap-3"><div className="skeleton h-4" /><div className="skeleton h-4" /><div className="skeleton h-4" /></div>
    </div>
  )
}

export function KpiTile({ label, value, note, tone = 'default' }: { label: string; value: string; note?: string; tone?: 'default' | 'blue' | 'green' | 'amber' }) {
  const colours = { default: 'text-[var(--text)]', blue: 'text-[var(--accent)]', green: 'text-[var(--green)]', amber: 'text-[var(--amber)]' }
  return (
    <div className="panel min-w-0 p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text2)]">{label}</p>
      <p className={`numeric mt-2 truncate text-2xl font-semibold leading-tight ${colours[tone]}`} title={value}>{value}</p>
      {note && <p className="mt-1.5 text-xs leading-5 text-[var(--text2)]">{note}</p>}
    </div>
  )
}

export function FilterChip({ active, children, onClick, label }: { active: boolean; children: ReactNode; onClick: () => void; label?: string }) {
  return <button type="button" aria-label={label} aria-pressed={active} onClick={onClick} className={`filter-chip ${active ? 'filter-chip-active' : ''}`}>{children}</button>
}

export function UnitNote({ children }: { children: ReactNode }) {
  return <p className="text-xs leading-5 text-[var(--text2)]">{children}</p>
}

export function PageIntro({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
  const saved = useActiveCmsHeading()
  const draft = useCmsPreviewOverride()
  const eyebrow = draft?.eyebrow ?? saved?.eyebrow ?? ''
  const heading = draft?.title || saved?.title || title
  const intro = draft?.description ?? saved?.description ?? description
  const tip = draft?.tip ?? saved?.tip ?? ''
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow ? <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--accent)]">{eyebrow}</p> : null}
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[var(--text)]">{heading}</h1>
        {intro ? <p className="mt-1 max-w-3xl text-sm leading-6 text-[var(--text2)]">{intro}</p> : null}
        {tip ? <p className="mt-1 max-w-3xl text-xs leading-5 text-[var(--text2)]">{tip}</p> : null}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}
