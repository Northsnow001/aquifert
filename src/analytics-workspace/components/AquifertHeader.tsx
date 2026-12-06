import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ChevronDown, Moon, Search, Settings, Sun } from 'lucide-react'
import { AquibotIcon } from './AquibotIcon'
import { useNavigate } from '@/analytics-workspace/router'
import { useFreightItems, useMeta, useTracker } from '@/analytics-workspace/api/hooks'
import { fmtInteger } from '@/analytics-workspace/lib/format'
import { useUiStore } from '@/analytics-workspace/store'

const modules = ['Dashboard', 'Client Suite', 'AQ Analytics', 'AQ Zero', 'Nitrogen Report', 'Order Fertiliser', 'Market Call', 'Trades', 'Trade Desk']

function AquifertMark({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M23.8 4.5C19.7 12.1 10 21.4 10 30.1C10 38 16.1 43 24 43C31.9 43 38 38 38 30.1C38 21.4 28.4 12.1 23.8 4.5Z" fill="url(#aq-drop)" />
      <path d="M7 34.5C9.7 40.3 16 44.3 23.5 44.3C31.7 44.3 38.5 39.5 41 32.7C36.6 37.4 31.4 39.7 25.2 39.7C17.8 39.7 11.5 37.8 7 34.5Z" fill="#8fc8bd" />
      <path d="M24 10C21 16.5 15.2 23.2 15.2 29.7C15.2 34.4 18.6 37.7 23.1 38.3C19.4 35.5 18.2 31.8 19.4 27.6C20.7 22.9 23.1 16.9 24 10Z" fill="#a9dcf4" fillOpacity=".72" />
      <defs><linearGradient id="aq-drop" x1="17" y1="9" x2="34" y2="39" gradientUnits="userSpaceOnUse"><stop stopColor="#69b9ec" /><stop offset=".55" stopColor="#347fb9" /><stop offset="1" stopColor="#315a8c" /></linearGradient></defs>
    </svg>
  )
}

export function MarketTicker() {
  const profile = useUiStore((state) => state.personalisation)
  const freight = useFreightItems({ stage: 'enquiry' })
  const tracker = useTracker('TUR')
  const totalTonnes = freight.data?.items.reduce((total, item) => total + (item.qtyMin + item.qtyMax) / 2, 0)
  const trackerYear = tracker.data?.latestMonth.slice(0, 4) ?? ''
  const trackerYtd = tracker.data?.monthly[trackerYear]?.reduce<number>((total, value) => total + (value ?? 0), 0)
  const trackerMonth = tracker.data ? new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' }).format(new Date(`${tracker.data.latestMonth}-01T00:00:00Z`)).toUpperCase() : ''
  const items = [
    { label: 'MARKETS INDICATORS', text: `${profile.primaryObjective || 'GLOBAL UREA SUPPLY & DEMAND INTELLIGENCE'}`.toUpperCase() },
    ...(profile.telexTags.includes('freight-enquiries') ? [{ label: 'TELEX · NITROGEN', text: freight.data ? `OPEN FREIGHT ENQUIRIES — ${freight.data.items.length} ENQUIRIES · ${fmtInteger(totalTonnes)} TONNES` : 'OPEN FREIGHT ENQUIRIES' }] : []),
    ...(profile.telexTags.includes('vessel-arrivals') || profile.newsCategories.includes('customs-imports') ? [{ label: 'TELEX · NITROGEN', text: tracker.data ? `TURKEY ${trackerYear} YTD IMPORTS — ${fmtInteger(trackerYtd)} TONNES THROUGH ${trackerMonth}` : 'TURKEY CUSTOMS TRACKER' }] : []),
    ...(profile.newsCategories.includes('benchmark-prices') ? [{ label: 'PRICES', text: 'LICENSED DATA · INTERNAL USE ONLY' }] : []),
    { label: 'PERSONALISED SCOPE', text: `${profile.markets.slice(0, 3).join(' · ') || 'AQ ANALYTICS'}`.toUpperCase() },
  ]
  const group = (hidden = false) => <div className="aq-ticker-group" aria-hidden={hidden || undefined}>{items.map((item, index) => <div className="aq-ticker-item" key={`${item.label}-${index}`}><span className="aq-ticker-dot" /><strong>{item.label}</strong><span>{item.text}</span></div>)}</div>
  return <div className="aq-ticker" aria-label="Market indicators"><div className="aq-ticker-track">{group()}{group(true)}</div></div>
}

interface AquifertHeaderProps {
  activeModule: string
  onModuleChange: (module: string) => void
  theme: 'light' | 'dark'
  onThemeChange: (theme: 'light' | 'dark') => void
}

export function AquifertHeader({ activeModule, onModuleChange, theme, onThemeChange }: AquifertHeaderProps) {
  const navigate = useNavigate()
  const meta = useMeta()
  const setPreferencesOpen = useUiStore((state) => state.setPreferencesOpen)
  const [query, setQuery] = useState('')
  const [searchMessage, setSearchMessage] = useState('')
  const [mobileSearch, setMobileSearch] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault(); setMobileSearch(true); window.setTimeout(() => searchRef.current?.focus(), 0)
      }
      if (event.key === 'Escape') { setAccountOpen(false); setSearchMessage('') }
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [])

  const search = (event: FormEvent) => {
    event.preventDefault()
    const needle = query.trim().toLowerCase()
    if (!needle) { searchRef.current?.focus(); return }
    const match = meta.data?.countries.find((country) => country.iso3 && (`${country.displayName} ${country.name} ${country.iso3}`.toLowerCase().includes(needle)))
    if (!match?.iso3) { setSearchMessage('No matching country found.'); return }
    onModuleChange('AQ Analytics'); setQuery(''); setSearchMessage(''); setMobileSearch(false)
    navigate(`/country/${match.iso3}?countries=${match.iso3}`)
  }

  const openAquibot = () => {
    onModuleChange('AQ Analytics')
    window.setTimeout(() => document.getElementById('intelligence-brief')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 180)
  }
  const today = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date())

  return (
    <header className="aq-one-header">
      <div className="aq-one-utility">
        <button type="button" className="aq-brand" onClick={() => { onModuleChange('AQ Analytics'); navigate('/') }} aria-label="Aquifert ONE analytics home">
          <AquifertMark /><span>aquifert</span>
        </button>
        <div className="aq-one-actions">
          <form className={`aq-one-search ${mobileSearch ? 'aq-one-search-mobile' : ''}`} onSubmit={search} role="search">
            <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
            <input ref={searchRef} value={query} onChange={(event) => { setQuery(event.target.value); setSearchMessage('') }} placeholder="Search…" aria-label="Search Aquifert ONE countries" />
            <kbd>Ctrl K</kbd>
            {searchMessage && <span className="aq-search-message" role="status">{searchMessage}</span>}
          </form>
          <button type="button" className="aq-mobile-icon lg:hidden" onClick={() => { setMobileSearch((open) => !open); window.setTimeout(() => searchRef.current?.focus(), 0) }} aria-label="Search"><Search className="h-4 w-4" /></button>
          <button type="button" className="aq-aquibot hidden min-[1280px]:inline-flex" onClick={openAquibot}><AquibotIcon className="h-5 w-5" /><span>Ask Aquibot</span></button>
          <button type="button" className="aq-mobile-icon min-[1280px]:hidden" onClick={openAquibot} aria-label="Ask Aquibot"><AquibotIcon className="h-5 w-5" /></button>
          <button type="button" className="aq-one-symbol" onClick={() => onThemeChange(theme === 'dark' ? 'light' : 'dark')} aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} aria-pressed={theme === 'dark'} title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>{theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</button>
          <span className="aq-one-language hidden md:inline-flex"><span>ENG</span><ChevronDown className="h-3 w-3" /></span>
          <div className="relative">
            <button type="button" className="aq-account" onClick={() => setAccountOpen((open) => !open)} aria-expanded={accountOpen} aria-haspopup="menu"><span>AO</span><ChevronDown className="hidden h-3 w-3 sm:block" /></button>
            {accountOpen && <div className="aq-account-menu" role="menu"><p>Buyer portal</p><span>INTERNAL RESEARCH</span><button type="button" role="menuitem" onClick={() => { setAccountOpen(false); setPreferencesOpen(true) }}><Settings className="h-4 w-4" /> Settings → Personalisation</button></div>}
          </div>
        </div>
      </div>
      <div className="aq-one-context"><h2>Aquifert ONE</h2><div><span>BUYER PORTAL</span><time>{today}</time></div></div>
      <nav className="aq-module-nav" aria-label="Aquifert ONE modules">{modules.map((module) => <button type="button" key={module} className={activeModule === module ? 'active' : ''} aria-current={activeModule === module ? 'page' : undefined} onClick={() => onModuleChange(module)}>{module}{module === 'Client Suite' && <ChevronDown className="h-3.5 w-3.5" />}</button>)}</nav>
      {activeModule === 'AQ Analytics' && <MarketTicker />}
    </header>
  )
}
