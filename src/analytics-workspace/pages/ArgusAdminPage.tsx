import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { AlertCircle, CheckCircle2, Download, FileSearch, FileUp, Inbox, LoaderCircle, RefreshCw, RotateCcw, Search } from 'lucide-react'
import { api, useMock } from '@/analytics-workspace/api'
import { useArgusDocument, useArgusDocuments } from '@/analytics-workspace/api/hooks'
import type { ArgusStatus } from '@/analytics-workspace/api/types'
import { DataPanel, KpiTile, PageIntro, PanelSkeleton } from '@/analytics-workspace/components/DataPanel'
import { fmtInteger } from '@/analytics-workspace/lib/format'

const statusLabel: Record<ArgusStatus, string> = {
  received: 'Received', processing: 'Processing', processed: 'Published', needs_review: 'Needs review', failed: 'Failed',
}

function fileSize(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`
}

export default function ArgusAdminPage() {
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<ArgusStatus | ''>('')
  const [selectedId, setSelectedId] = useState<string>()
  const [tab, setTab] = useState<'pdf' | 'evidence' | 'articles' | 'audit'>('pdf')
  const [pdfUrl, setPdfUrl] = useState<string>()
  const [pdfError, setPdfError] = useState('')
  const [pdfLoading, setPdfLoading] = useState(false)
  const [action, setAction] = useState<'upload' | 'sync' | 'reprocess' | null>(null)
  const [notice, setNotice] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const queryClient = useQueryClient()
  const documents = useArgusDocuments({ search: search || undefined, status: status || undefined })
  const selected = documents.data?.documents.find((document) => document.id === selectedId) ?? documents.data?.documents[0]
  const detail = useArgusDocument(selected?.id)
  const selectedDocumentId = selected?.id

  useEffect(() => {
    if (!selectedDocumentId) {
      setPdfUrl(undefined)
      return
    }
    let active = true
    let objectUrl: string | undefined
    setPdfLoading(true)
    setPdfError('')
    api.getArgusDocumentContent(selectedDocumentId).then((blob) => {
      if (!active) return
      objectUrl = URL.createObjectURL(blob)
      setPdfUrl(objectUrl)
    }).catch((error: unknown) => {
      if (active) setPdfError(error instanceof Error ? error.message : 'Unable to load PDF')
    }).finally(() => { if (active) setPdfLoading(false) })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [selectedDocumentId])

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['argus-documents'] })
    await queryClient.invalidateQueries({ queryKey: ['argus-document', selected?.id] })
    await queryClient.invalidateQueries({ queryKey: ['argus-intelligence'] })
  }

  const upload = async (file?: File) => {
    if (!file) return
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setNotice('Choose a PDF file. Other attachment types are not accepted.')
      return
    }
    setAction('upload')
    setNotice('')
    try {
      const response = await api.uploadArgusDocument(file)
      setSelectedId(response.document.id)
      setNotice(response.created ? 'PDF stored and processed using the validated Argus layout.' : 'This PDF was already stored. The existing document was returned without duplication.')
      await refresh()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Upload failed')
    } finally {
      setAction(null)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const sync = async () => {
    setAction('sync')
    setNotice('')
    try {
      const response = await api.syncArgusMailbox()
      const result = response.result
      setNotice(`Mailbox checked: ${result.imported} imported, ${result.duplicates} duplicate, ${result.rejected} rejected.${result.errors.length ? ` ${result.errors.join(' ')}` : ''}`)
      await refresh()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Mailbox sync failed')
    } finally {
      setAction(null)
    }
  }

  const reprocess = async () => {
    if (!selected) return
    setAction('reprocess')
    setNotice('')
    try {
      const response = await api.reprocessArgusDocument(selected.id)
      setNotice(response.document.status === 'processed' ? 'Document reprocessed; stable observation keys were replaced without duplication.' : 'Reprocessing finished with a review or failed state. No new evidence was published.')
      await refresh()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Reprocessing failed')
    } finally {
      setAction(null)
    }
  }

  const counts = (documents.data?.documents ?? []).reduce<Record<string, number>>((result, document) => {
    result[document.status] = (result[document.status] ?? 0) + 1
    return result
  }, {})

  return (
    <>
      <PageIntro title="Argus document intake" description="Receive licensed Argus Nitrogen PDFs, inspect the original report, review coordinate-aware extraction and publish only validated evidence into AQ Analytics." actions={<>
        <input ref={fileInput} className="hidden" type="file" accept="application/pdf,.pdf" onChange={(event) => void upload(event.target.files?.[0])} />
        <button type="button" className="button-secondary" disabled={useMock || action !== null} title={useMock ? 'Live FastAPI backend required; mock mode never pretends to parse an arbitrary PDF' : 'Upload an Argus Nitrogen PDF'} onClick={() => fileInput.current?.click()}>{action === 'upload' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />} Upload PDF</button>
        <button type="button" className="button-primary" disabled={useMock || action !== null || !documents.data?.mailbox.configured} title={useMock ? 'Server-side IMAP credentials are required' : documents.data?.mailbox.configured ? 'Poll the configured mailbox now' : 'Configure the server-side mailbox and sender allowlist first'} onClick={() => void sync()}>{action === 'sync' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Inbox className="h-4 w-4" />} Sync mailbox</button>
      </>} />
      <div className="mb-5 rounded-md border border-[var(--yellow-soft-text)] bg-[var(--yellow-soft)] px-4 py-3 text-xs leading-5 text-[var(--yellow-soft-text)]" role="note"><strong>Licensed data, internal use only.</strong> Original PDFs and mailbox credentials remain server-side. Argus observations stay separate from CRU, IFA, TurkStat and Signal Ocean.</div>
      {useMock && <div className="mb-5 rounded-md border border-[var(--border)] bg-[var(--blue-soft)] px-4 py-3 text-xs leading-5 text-[var(--blue-soft-text)]" role="status">This library contains the supplied issue 26-239 and its actual pre-extracted content. Upload, mailbox sync and reprocessing require live mode; this preview does not claim to analyse new files.</div>}
      {notice && <div className="mb-5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm" role="status">{notice}</div>}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiTile label="Documents" value={fmtInteger(documents.data?.count ?? 0)} note={search || status ? 'Matching current library filters' : 'Stored original PDFs'} />
        <KpiTile label="Published" value={fmtInteger(counts.processed ?? 0)} note="Validated analytics evidence" tone="green" />
        <KpiTile label="Needs review" value={fmtInteger((counts.needs_review ?? 0) + (counts.failed ?? 0))} note="Excluded from publication" tone="amber" />
        <KpiTile label="Mailbox" value={documents.data?.mailbox.configured ? 'Ready' : 'Not configured'} note={documents.data ? `${documents.data.mailbox.folder} · ${documents.data.mailbox.enabled ? 'scheduled polling on' : 'manual sync'}` : 'Server configuration'} tone="blue" />
      </div>
      <div className="grid min-w-0 items-start gap-5 2xl:grid-cols-[520px_minmax(0,1fr)]">
        <DataPanel title="Argus library" description="Search by issue, filename, subject or sender. Select a row to inspect its PDF and extracted evidence." query={documents} isEmpty={!documents.data?.documents.length} emptyMessage="No Argus documents match this library filter." contentClassName="min-w-0">
          <form className="mb-3 flex gap-2" onSubmit={(event) => { event.preventDefault(); setSearch(searchInput.trim()) }}>
            <label className="relative min-w-0 flex-1"><span className="sr-only">Search Argus documents</span><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[var(--text2)]" /><input className="form-control !pl-9" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Issue, file, subject or sender" /></label>
            <button type="submit" className="button-secondary">Search</button>
          </form>
          <label className="form-label mb-3 block">Processing status<select className="form-control mt-1" value={status} onChange={(event) => setStatus(event.target.value as ArgusStatus | '')}><option value="">All statuses</option><option value="processed">Published</option><option value="needs_review">Needs review</option><option value="failed">Failed</option><option value="processing">Processing</option></select></label>
          <div className="max-h-[650px] overflow-auto rounded-md border border-[var(--border)]"><table className="data-table min-w-[470px]"><thead><tr><th>Report</th><th>Published</th><th>Status</th><th className="text-right">Evidence</th></tr></thead><tbody>{documents.data?.documents.map((document) => <tr key={document.id} className={selected?.id === document.id ? 'row-selected' : ''}><td><button type="button" className="text-left font-medium text-[var(--accent)]" onClick={() => { setSelectedId(document.id); setTab('pdf') }}>{document.title ?? document.filename}</button><span className="numeric mt-1 block text-[10px] text-[var(--text2)]">Issue {document.issue ?? '—'} · {document.publicationDate ?? '—'}</span><span className="mt-1 block max-w-[210px] truncate text-[10px] text-[var(--text2)]" title={document.filename}>{document.filename} · {fileSize(document.byteSize)}</span></td><td className="numeric whitespace-nowrap">{document.publicationDate ?? '—'}</td><td><span className={`cargo-tag ${document.status !== 'processed' ? 'cargo-tag-bagged' : ''}`}>{statusLabel[document.status]}</span></td><td className="numeric text-right">{document.observationCount}<span className="block text-[10px] text-[var(--text2)]">{document.articleCount} articles</span></td></tr>)}</tbody></table></div>
        </DataPanel>
        <div className="min-w-0">
          {!selected ? <div className="empty-state">Select an Argus report to view it.</div> : <DataPanel title={selected.title ?? selected.filename} description={`Issue ${selected.issue ?? '—'} · ${selected.publicationDate ?? 'Publication date unavailable'} · ${selected.pageCount ?? '—'} pages`} actions={<>
            <button type="button" className="button-secondary" disabled={useMock || action !== null} onClick={() => void reprocess()}>{action === 'reprocess' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />} Reprocess</button>
            {pdfUrl && <a className="button-secondary" href={pdfUrl} download={selected.filename}><Download className="h-4 w-4" /> Download</a>}
          </>}>
            {selected.validationNotes.length > 0 && <div className="mb-4 rounded-md border border-[var(--yellow-soft-text)] bg-[var(--yellow-soft)] px-3 py-2 text-xs leading-5 text-[var(--yellow-soft-text)]">{selected.validationNotes.map((note) => <p key={note}>{note}</p>)}</div>}
            {selected.error && <div className="mb-4 rounded-md border border-[var(--red)] px-3 py-2 text-xs text-[var(--red)]" role="alert">{selected.error}</div>}
            <div className="mb-4 flex flex-wrap gap-1 border-b border-[var(--border)] pb-3" role="tablist" aria-label="Argus document views">{([
              ['pdf', 'Original PDF'], ['evidence', `Extracted evidence · ${selected.observationCount}`], ['articles', `Editorial · ${selected.articleCount}`], ['audit', 'Audit trail'],
            ] as const).map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={tab === value} className={`filter-chip ${tab === value ? 'filter-chip-active' : ''}`} onClick={() => setTab(value)}>{label}</button>)}</div>
            {tab === 'pdf' && <div className="min-h-[650px] overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface2)]">{pdfLoading ? <div className="grid min-h-[650px] place-items-center"><LoaderCircle className="h-7 w-7 animate-spin text-[var(--accent)]" /><span className="sr-only">Loading PDF</span></div> : pdfError ? <div className="empty-state m-4" role="alert"><AlertCircle className="mx-auto mb-2 h-5 w-5" />{pdfError}</div> : pdfUrl ? <iframe className="h-[720px] w-full bg-white" src={`${pdfUrl}#view=FitH`} title={`${selected.title ?? 'Argus report'} PDF`} /> : null}</div>}
            {tab === 'evidence' && (detail.isLoading ? <PanelSkeleton /> : detail.isError ? <div className="empty-state" role="alert">{detail.error?.message}</div> : <div className="max-h-[720px] overflow-auto rounded-md border border-[var(--border)]"><table className="data-table min-w-[900px]"><thead><tr><th>Type</th><th>Product / route / vessel</th><th>Market / destination</th><th className="text-right">Current / quantity</th><th className="text-right">Previous / rate</th><th>Page</th></tr></thead><tbody>{detail.data?.observations.map((item) => <tr key={item.key}><td><span className="cargo-tag">{item.kind.replace('_', ' ')}</span><span className="mt-1 block text-[10px] text-[var(--text2)]">{item.frequency ?? item.product ?? ''}</span></td><td>{item.product ?? item.vessel ?? `${item.loading ?? ''}`}</td><td>{item.market ?? item.destination ?? item.dischargePort ?? item.period ?? '—'}</td><td className="numeric text-right">{item.current ?? (item.quantityKt !== undefined ? `${item.quantityKt} kt` : item.tonnageKt !== undefined ? `${item.tonnageKt} kt` : '—')}</td><td className="numeric text-right">{item.previous ?? (item.rateLow !== undefined ? `${item.rateLow}–${item.rateHigh} ${item.unit}` : '—')}</td><td className="numeric">{item.page}</td></tr>)}</tbody></table></div>)}
            {tab === 'articles' && (detail.isLoading ? <PanelSkeleton /> : <div className="max-h-[720px] space-y-3 overflow-auto pr-1">{detail.data?.articles.map((article) => <article key={article.key} className="rounded-md border border-[var(--border)] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text2)]">{article.section || 'Market news'} · page {article.page}</p><span className="numeric text-[10px] text-[var(--text2)]">{article.publicationDate}</span></div><h3 className="mt-2 text-sm font-semibold">{article.title}</h3><p className="mt-2 text-xs leading-6 text-[var(--text2)]">{article.body}</p></article>)}</div>)}
            {tab === 'audit' && (detail.isLoading ? <PanelSkeleton /> : detail.data?.audit.length ? <div className="space-y-3">{detail.data.audit.map((event) => <div key={event.id} className="flex gap-3 rounded-md border border-[var(--border)] p-3"><CheckCircle2 className="mt-0.5 h-4 w-4 text-[var(--green)]" /><div><p className="text-xs font-semibold">{event.action} · {event.actor}</p><p className="numeric mt-1 text-[10px] text-[var(--text2)]">{new Date(event.createdAt).toLocaleString('en-GB')}</p></div></div>)}</div> : <div className="empty-state"><FileSearch className="mx-auto mb-2 h-5 w-5" /><p>No live audit events are supplied in this preview.</p></div>)}
          </DataPanel>}
        </div>
      </div>
      <button type="button" className="button-secondary mt-5" onClick={() => void documents.refetch()}><RefreshCw className="h-4 w-4" /> Refresh library</button>
    </>
  )
}
