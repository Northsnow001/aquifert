import { useLayoutEffect, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BarChart3, CalendarRange, CircleDollarSign, FolderLock, Globe2, LayoutDashboard, Moon, Play, Settings, Ship, Sun, TrendingUp } from 'lucide-react'
import { NavLink, useLocation } from '@/analytics-workspace/router'
import { AquibotIcon } from './AquibotIcon'
import { MarketTicker } from './AquifertHeader'
import { applyChartTheme } from './charts'
import { PreferencesDialog } from './PreferencesDialog'
import { AnalyticsFilterBar } from './AnalyticsFilterBar'
import { IntelligenceBrief } from './IntelligenceBrief'
import { OnboardingWizard } from './OnboardingWizard'
import { api, useMock } from '@/analytics-workspace/api'
import { hasArgusAdminPresentation } from '@/analytics-workspace/api/auth'
import { usePersonalisationOptions, useSavePersonalisation } from '@/analytics-workspace/api/hooks'
import { EMPTY_PROFILE, isOnboardingResolved } from '@/analytics-workspace/lib/personalisation'
import { useUiStore } from '@/analytics-workspace/store'

type Theme = 'light' | 'dark'

const navigation = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/exporters', label: 'Exporters', icon: Globe2 },
  { to: '/importers', label: 'Importers', icon: Globe2 },
  { to: '/seasonal', label: 'Seasonal Trends', icon: CalendarRange },
  { to: '/country/TUR', label: 'Country Report', icon: BarChart3 },
  { to: '/freight', label: 'Freight', icon: Ship },
  { to: '/tracker/TUR', label: 'Market Tracker', icon: TrendingUp, marker: true },
  { to: '/prices', label: 'Prices', icon: CircleDollarSign, play: true },
]

export function AppShell({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => typeof window !== 'undefined' && localStorage.getItem('aq-analytics-theme') === 'dark' ? 'dark' : 'light')
  const location = useLocation()
  const profile = useUiStore((state) => state.personalisation)
  const setPersonalisation = useUiStore((state) => state.setPersonalisation)
  const setPreferencesOpen = useUiStore((state) => state.setPreferencesOpen)
  const options = usePersonalisationOptions()
  const save = useSavePersonalisation()
  const serverProfile = useQuery({
    queryKey: ['personalisation-profile'],
    enabled: !useMock,
    retry: false,
    queryFn: async () => {
      const response = await api.getPersonalisationProfile()
      setPersonalisation(response.profile ?? EMPTY_PROFILE, 'server')
      return response
    },
  })

  useLayoutEffect(() => {
    localStorage.setItem('aq-analytics-theme', theme)
    applyChartTheme(theme)
  }, [theme])
  const profileLoading = !useMock && serverProfile.isLoading
  const profileError = !useMock && serverProfile.isError
  const isArgusAdmin = location.pathname === '/admin/argus'
  const showArgusAdmin = useMock || hasArgusAdminPresentation()

  const analyticsContent = () => {
    if (!isArgusAdmin && profileLoading) return <main className="grid min-h-[50dvh] place-items-center p-6"><div className="empty-state w-full max-w-lg" role="status">Loading your AQ Analytics profile…</div></main>
    if (!isArgusAdmin && profileError) return <main className="grid min-h-[50dvh] place-items-center p-6"><div className="empty-state w-full max-w-lg" role="alert"><p className="font-semibold text-[var(--text)]">Your server profile could not be loaded</p><p className="mt-2">{serverProfile.error instanceof Error ? serverProfile.error.message : 'Check authentication and the AQ API connection.'}</p><p className="mt-2 text-xs">Live mode does not substitute browser storage for an authenticated server profile.</p><button type="button" className="button-secondary mt-4" onClick={() => void serverProfile.refetch()}>Retry profile</button></div></main>
    return <div className="flex min-h-[calc(100dvh-204px)] flex-col min-[700px]:flex-row">
      <aside className="z-30 w-full shrink-0 border-b border-[var(--border)] bg-[var(--surface)] min-[700px]:w-[210px] min-[700px]:border-b-0 min-[700px]:border-r">
        <nav aria-label="Primary navigation" className="sticky top-0 flex overflow-x-auto p-2 min-[700px]:max-h-dvh min-[700px]:flex-col min-[700px]:overflow-y-auto min-[700px]:px-0 min-[700px]:py-4">
          {navigation.map(({ to, label, icon: Icon, end, marker, play }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-item shrink-0 ${isActive ? 'nav-item-active' : ''}`}><Icon className="h-4 w-4 shrink-0" aria-hidden="true" /><span>{label}</span>{marker && <span className="ml-auto h-2 w-2 rounded-full bg-[var(--amber)]" title="Latest customs tracker" />}{play && <Play className="ml-auto h-3 w-3" aria-hidden="true" />}</NavLink>)}
          {showArgusAdmin && <div className="mt-2 flex shrink-0 items-center border-t border-[var(--border)] pt-2 min-[700px]:mt-5 min-[700px]:block min-[700px]:pt-4"><span className="section-title mx-3 hidden !text-[9px] min-[700px]:mb-1 min-[700px]:block">Administration</span><NavLink to="/admin/argus" className={({ isActive }) => `nav-item shrink-0 ${isActive ? 'nav-item-active' : ''}`}><FolderLock className="h-4 w-4 shrink-0" aria-hidden="true" /><span>Argus intake</span></NavLink></div>}
          <div className="mx-4 mt-4 w-full border-t border-[var(--border)] pt-4 min-[700px]:mt-6">
            <span className="section-title !text-[10px]">Your AQ workspace</span>
            <p className="mt-2 text-xs font-semibold leading-5">{profile.completed ? profile.primaryObjective : profile.skipped ? 'Setup skipped · non-personalised access' : 'Personalisation setup pending'}</p>
            <p className="mt-1 text-[11px] leading-5 text-[var(--text2)]">{profile.completed ? `${profile.countries.length} priority countries · ${profile.telexTags.length} Telex topics · ${profile.newsCategories.length} categories` : 'Complete Settings → Personalisation at any time for tailored priorities, recommendations and reports.'}</p>
            <button type="button" className="button-secondary mt-3 w-full !px-2" onClick={() => document.getElementById('intelligence-brief')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}><AquibotIcon className="h-4 w-4" /> Ask Aquibot</button>
            <button type="button" className="button-secondary mt-2 w-full !px-2" onClick={() => setPreferencesOpen(true)}><Settings className="h-4 w-4" /> Personalisation</button>
            <button type="button" className="button-secondary mt-2 w-full !px-2" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-pressed={theme === 'dark'}>{theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />} {theme === 'dark' ? 'Light workspace' : 'Dark workspace'}</button>
            <p className="mt-4 text-[11px] leading-5 text-[var(--text2)]"><span className="badge mb-3">INTERNAL RESEARCH</span><br />Trade volumes in 000 tonnes product unless labelled otherwise.</p>
          </div>
        </nav>
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-5 lg:p-6"><div className="mx-auto w-full max-w-[1680px]">{!isArgusAdmin && <><AnalyticsFilterBar /><IntelligenceBrief key={location.pathname} /></>}{children}</div></main>
      {!isArgusAdmin && !isOnboardingResolved(profile) && <OnboardingWizard
        options={options.data}
        optionsLoading={options.isLoading}
        optionsError={options.isError}
        onRetryOptions={() => void options.refetch()}
        initialProfile={profile}
        persistence={useMock ? 'browser' : 'server'}
        onSave={save}
        onSkip={save}
      />}
    </div>
  }

  return (
    <div className={`aq-workspace bg-[var(--bg)] text-[var(--text)] ${theme === 'dark' ? 'dark' : ''}`}>
      <MarketTicker />
      {analyticsContent()}
      <PreferencesDialog />
    </div>
  )
}
