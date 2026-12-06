import type { BriefRequest } from '@/analytics-workspace/api/types'

const escapeHtml = (value: unknown) => String(value ?? '—').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!)

export function buildBriefReport(request: BriefRequest, text: string, recommendation: string, generatedAt: string): string {
  const profile = request.profile
  const filters = request.filters
  const page = request.page
  const metricRows = (page?.metrics ?? []).map((metric) => `<tr><th>${escapeHtml(metric.label)}</th><td>${escapeHtml(metric.value)}</td><td>${escapeHtml(metric.detail)}</td><td>${escapeHtml(metric.source)}</td></tr>`).join('')
  const seriesSections = (page?.series ?? []).map((series) => `<section><h3>${escapeHtml(series.name)}</h3><p class="meta">${escapeHtml(series.source)} ${series.unit ? `· ${escapeHtml(series.unit)}` : ''}</p><table><thead><tr><th>Period</th><th>Visible value</th></tr></thead><tbody>${series.labels.map((label, index) => `<tr><td>${escapeHtml(label)}</td><td>${series.values[index] === null || series.values[index] === undefined ? '—' : escapeHtml(series.values[index])}</td></tr>`).join('')}</tbody></table></section>`).join('')
  const tableSections = (page?.tables ?? []).map((table) => `<section><h3>${escapeHtml(table.name)}</h3><p class="meta">${escapeHtml(table.source)} · captured visible rows</p><table><thead><tr>${table.columns.map((column) => `<th>${escapeHtml(column)}</th>`).join('')}</tr></thead><tbody>${table.rows.map((row) => `<tr>${table.columns.map((_, index) => `<td>${escapeHtml(row[index])}</td>`).join('')}</tr>`).join('')}</tbody></table></section>`).join('')

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AQ Intelligence Brief · ${escapeHtml(page?.pageTitle)}</title><style>
  :root{font-family:"Segoe UI",Arial,sans-serif;color:#1f2328;background:#f6f8fa}body{margin:0}main{max-width:1040px;margin:auto;background:#fff;min-height:100vh;padding:44px}header{border-bottom:3px solid #1b7c83;padding-bottom:24px}header p{letter-spacing:.1em;font-size:11px;font-weight:700;color:#59636e}h1{font-size:30px;margin:8px 0}h2{font-size:19px;margin-top:32px;border-bottom:1px solid #d0d7de;padding-bottom:8px}h3{font-size:15px;margin-bottom:4px}.meta{font-size:12px;color:#59636e}.brief{line-height:1.75;font-size:15px}.recommendation{background:#ddf4ff;border-left:3px solid #0969da;padding:18px;line-height:1.65}dl{display:grid;grid-template-columns:180px 1fr;gap:8px 16px;font-size:13px}dt{font-weight:600}dd{margin:0}table{border-collapse:collapse;width:100%;font-size:12px;margin:10px 0 24px}th,td{border:1px solid #d0d7de;padding:8px;text-align:left;vertical-align:top}thead{background:#f1f4f7}.note{font-size:12px;color:#59636e;line-height:1.6}button{background:#0969da;color:#fff;border:0;border-radius:5px;padding:10px 16px;font-weight:600;cursor:pointer}@media(max-width:650px){main{padding:22px}dl{grid-template-columns:1fr}table{display:block;overflow-x:auto}}@media print{body,main{background:#fff}main{padding:0}button{display:none}section{break-inside:avoid}h2{break-after:avoid}}
  </style></head><body><main><header><p>AQUIFERT ONE · AQ ANALYTICS</p><h1>AQ Intelligence Brief</h1><div class="meta">${escapeHtml(page?.pageTitle)} · Generated ${escapeHtml(generatedAt)} · Captured ${escapeHtml(request.capturedAt)}</div></header>
  <button type="button" onclick="window.print()" style="margin-top:20px">Print or save as PDF</button>
  <h2>Scope and personalisation</h2><dl><dt>Personalisation status</dt><dd>${profile?.completed ? 'Completed — personalised brief' : 'Setup skipped — non-personalised brief'}</dd><dt>Page and route</dt><dd>${escapeHtml(page?.route)}</dd><dt>Date range</dt><dd>${escapeHtml(filters?.range)} ${filters?.from ? `(${escapeHtml(filters.from)} to ${escapeHtml(filters.to)})` : ''}</dd><dt>Region</dt><dd>${escapeHtml(filters?.region ?? 'All regions')}</dd><dt>Countries</dt><dd>${escapeHtml(filters?.countries.join(', ') || 'All countries')}</dd><dt>Primary objective</dt><dd>${escapeHtml(profile?.primaryObjective)}</dd><dt>Roles</dt><dd>${escapeHtml(profile?.roles.join(', '))}</dd><dt>Markets</dt><dd>${escapeHtml(profile?.markets.join(', '))}</dd><dt>Priority countries</dt><dd>${escapeHtml(profile?.countries.join(', '))}</dd><dt>Telex Tags</dt><dd>${escapeHtml(profile?.telexTags.join(', '))}</dd><dt>News categories</dt><dd>${escapeHtml(profile?.newsCategories.join(', '))}</dd></dl>
  <h2>Generated brief</h2><div class="brief">${text.split('\n\n').filter(Boolean).map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('')}</div>
  <h2>Aquibot recommendation and alert focus</h2><div class="recommendation">${escapeHtml(recommendation)}</div>
  <h2>Visible KPI snapshot</h2>${metricRows ? `<table><thead><tr><th>Metric</th><th>Value</th><th>Detail</th><th>Source</th></tr></thead><tbody>${metricRows}</tbody></table>` : '<p class="note">No KPI observations were visible at capture time.</p>'}
  <h2>Visible chart data</h2>${seriesSections || '<p class="note">No chart observations were visible at capture time.</p>'}<h2>Visible table data</h2>${tableSections || '<p class="note">No table rows were visible at capture time.</p>'}
  <h2>Method and coverage</h2><p class="note">${escapeHtml(page?.notes.join(' ') || 'No additional method notes were captured.')} This report reflects only the data visible when Generate Brief with Aquibot was clicked. Missing observations remain missing. Official statistics, customs data, vessel-tracked estimates and licensed prices retain their separate methodologies.</p>
  </main></body></html>`
}

export function downloadBriefReport(request: BriefRequest, text: string, recommendation: string, generatedAt: string): void {
  const blob = new Blob([buildBriefReport(request, text, recommendation, generatedAt)], { type: 'text/html;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  const page = (request.page?.pageTitle ?? 'AQ Analytics').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  anchor.href = url
  anchor.download = `AQ-Intelligence-${page}-${generatedAt.slice(0, 10)}.html`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
