import { Component, lazy, Suspense, useEffect, type ReactNode, type ComponentType } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { DisplayEffects } from './components/Display'
import { ConnectionNotice } from './components/ConnectionNotice'
import { Header, Footer } from './components/Header'
import { Button, Empty } from './components/ui'
import { BossAlarms } from '@/features/boss/alarms'
import { GrindAlarms } from '@/features/grind/alarms'
import { MarketAlarms } from '@/features/market/alerts'
import { useAuth } from '@/lib/state'
import { useNavigationLanguage } from './lib/navigation'
import { pageFor } from '@/data/tools'
import { guides } from '@/data/guides'
import Home from './pages/Home'

const features = import.meta.glob<{ default: ComponentType }>('./features/*/index.tsx')
const pages = import.meta.glob<{ default: ComponentType }>(['./pages/*.tsx', '!./pages/Home.tsx'])
const groups: Record<string, string[]> = {
  market: ['market/*', 'pearl-items', 'market-alerts', 'imperial-crates', 'exchanges'],
  gear: ['character/*', 'artifacts/*', 'crystal-planner/*', 'consumable-planner/*', 'skill-addon-planner/*'],
  grind: ['grind-tracker/*', 'grind-timer'],
  boss: ['boss-timer', 'greater-world-bosses', 'golden-pig-cave-tracker', 'server-buffs', 'checklist'],
  enhance: ['enhancing-simulator/*', 'brackets', 'mastery-brackets/*', 'caphras-calculator', 'cron-stones-cost'],
  looks: ['tier-list/*', 'beauty-album/*', 'patch-notes/*', 'dressing-room/*'],
  Tools: ['tools'],
  Guides: ['guides', 'guides/post/:slug', 'guides/write', 'guides/write/:id'],
  Coupons: ['coupons'],
  Feeds: ['news', 'events', 'videos'],
  Settings: ['settings'],
  Player: ['player/:handle'],
  Companion: ['app'],
  Information: ['changelog', 'sources', 'privacy'],
}
const routes = Object.entries(groups).flatMap(([name, paths]) => {
  const load = features['./features/' + name + '/index.tsx'] ?? pages['./pages/' + name + '.tsx']
  const View = load ? lazy(load) : Unknown
  return paths.map((path) => <Route key={path} path={path} element={<View />} />)
})
function Unknown() {
  return (
    <Empty title="Page not found" description="Check the link or find the tool in the directory.">
      <Button asChild variant="primary">
        <Link to="/tools">Browse all tools</Link>
      </Button>
    </Empty>
  )
}
class PageBoundary extends Component<{ children: ReactNode }, { error: boolean }> {
  state = { error: false }
  static getDerivedStateFromError() {
    return { error: true }
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <Empty title="This page couldn’t load" description="Try reloading the page. Saved data stays on this device.">
        <Button onClick={() => window.location.reload()}>
          <RefreshCw size={16} />
          Reload page
        </Button>
      </Empty>
    )
  }
}
export function Loading() {
  return (
    <div className="cc-loading" role="status">
      <span />
      <span />
      <div className="sr-only">Loading…</div>
    </div>
  )
}
function TitleAndPosition() {
  const { pathname, hash, search } = useLocation()
  const { locale, t } = useNavigationLanguage()
  useEffect(() => {
    const part = pathname.split('/')[1]
    const title =
      (pageFor(pathname + search + hash) ?? pageFor(pathname + search) ?? pageFor(pathname + hash) ?? pageFor(pathname))
        ?.name ??
      (pathname.startsWith('/guides/post/')
        ? guides.find((g) => g.slug === pathname.split('/')[3])?.title
        : undefined) ??
      (
        { character: 'Gear Planner', privacy: 'Privacy & terms', artifacts: 'Artifacts & Lightstones' } as Record<
          string,
          string
        >
      )[part] ??
      part
        .split('-')
        .map((t) => t.charAt(0).toUpperCase() + t.slice(1))
        .join(' ')
    document.title = title ? t(title) + ' · ChronicallyCronline' : 'ChronicallyCronline · Black Desert Online Tools'
  }, [pathname, search, hash, locale])
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0)
    else {
      const target = hash.slice(1)
      const jump = () => {
        const el = document.getElementById(target)
        el?.scrollIntoView()
        return !!el
      }
      if (jump()) return
      const observer = new MutationObserver(() => {
        if (jump()) observer.disconnect()
      })
      observer.observe(document.getElementById('main')!, { subtree: true, childList: true })
      const id = setTimeout(() => observer.disconnect(), 3500)
      return () => {
        clearTimeout(id)
        observer.disconnect()
      }
    }
  }, [pathname, hash])
  return null
}
export default function App() {
  const ready = useAuth((s) => s.ready)
  const { pathname, search } = useLocation()
  if (!ready)
    return (
      <div className="cc-start" role="status">
        <img src="/crest.svg" alt="Opening ChronicallyCronline" />
      </div>
    )
  const compact = pathname === '/app' && new URLSearchParams(search).get('compact') === '1'
  return (
    <>
      <TitleAndPosition />
      <DisplayEffects />
      {!compact && <Header />}
      <ConnectionNotice />
      <main className={compact ? 'cc-compact' : 'cc-main cc-shell'} id="main" tabIndex={-1}>
        <PageBoundary key={pathname.split('/')[1]}>
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route index element={<Home />} />
              {routes}
              <Route path="character" element={<Navigate to={'/character/default' + search} replace />} />
              <Route path="gear-planner" element={<Navigate to={'/character/default' + search} replace />} />
              <Route path="grind-tracker" element={<Navigate to={'/grind-tracker/user/summary' + search} replace />} />
              <Route path="terms-of-service" element={<Navigate to="/privacy" replace />} />
              <Route path="*" element={<Unknown />} />
            </Routes>
          </Suspense>
        </PageBoundary>
      </main>
      {!compact && <Footer />}
      <BossAlarms />
      <GrindAlarms />
      <MarketAlarms />
    </>
  )
}
