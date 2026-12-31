import { useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { DropdownMenu } from 'radix-ui'
import {
  ArrowUpToLine,
  ChartNoAxesColumn,
  ChevronDown,
  ListOrdered,
  ChartSpline,
  ChartNoAxesCombined,
  ClipboardList,
  Coins,
  Compass,
  MapPinned,
  Medal,
  Star,
  Timer,
  Trophy,
} from 'lucide-react'
import { isArchivedTool } from '@/data/tools'
import { tracker } from './common'
import type { Activity } from './session'
import { BrowseSpots, useLibrary } from './tracker/Navigation'
import { modePath, runMode } from './tracker/locations'

const routes = [
  ['summary', 'Summary', '/user/summary', ChartNoAxesColumn],
  ['sessions', 'Sessions', '/user/sessions', ClipboardList],
  ['insights', 'Insights', '/insights', ChartNoAxesCombined],
  ['spots', 'Best grind spots', '/best-grind-spots', MapPinned],
  ['discover', 'Discover', '/discover', Compass],
  ['exp', 'Combat EXP', '/combat-exp', ChartSpline],
  ['timer', 'Grind timer', '/grind-timer', Timer],
  ['league', 'Grind league', '/league', Trophy],
  ['tiers', 'Grind tiers', '/tier-list', Medal],
  ['classes', 'Class popularity', '/class-popularity', Star],
  ['prices', 'Custom prices', '/custom-prices', Coins],
  ['caps', 'Monster Zone AP Caps', '/monster-ap-caps', ArrowUpToLine],
  ['leaderboard', 'Grind leaderboard', '/leaderboard', ListOrdered],
] as const
export type Page = (typeof routes)[number][0]
const links = routes.filter(([key, , route]) => !isArchivedTool(key === 'timer' ? route : tracker + route))

export function getPage(path: string): Page {
  const clean = path.replace(/\/+$/, '')
  if (clean === '/grind-timer') return 'timer'
  if (clean.endsWith('/leaderboard')) return 'league'
  if (clean.endsWith('/monster-ap-caps')) return 'spots'
  if (clean.endsWith('/sessions')) return 'sessions'
  return routes.find(([, , route]) => clean === tracker + route)?.[0] ?? 'summary'
}

export default function Nav({ active, activity }: { active: Page; activity?: Activity }) {
  const { pathname } = useLocation()
  const custom = useLibrary()
  const mode = activity ?? runMode(pathname, custom)
  const nav = useRef<HTMLElement>(null)
  const [limit, setLimit] = useState(1)
  useLayoutEffect(() => {
    const element = nav.current!
    // Reserve room for More. The available width also changes with the spot button and page margins.
    const fit = () => setLimit(Math.max(1, Math.min(links.length, Math.floor((element.clientWidth - 80) / 116))))
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const selected = pathname.endsWith('/monster-ap-caps')
    ? 'caps'
    : pathname.endsWith('/leaderboard')
      ? 'leaderboard'
      : active
  const extra = links.slice(limit)
  function href(key: Page, route: string) {
    const query = mode === 'pve' ? '' : '?mode=' + mode
    if (key === 'timer') return route + query
    if (key === 'sessions') return tracker + route + query
    if (key === 'summary') return modePath(mode)
    if (key === 'discover' && mode === 'life') return tracker + '/user/life/discover'
    return tracker + route
  }
  return (
    <div className="gr-nav-row">
      <nav ref={nav} className="gr-nav" aria-label="Grind tools">
        {links.slice(0, limit).map(([key, label, route, Icon]) => (
          <Link key={key} to={href(key, route)} aria-current={key === selected ? 'page' : undefined}>
            <Icon size={16} />
            {label}
          </Link>
        ))}
        {!!extra.length && (
          <DropdownMenu.Root>
            <DropdownMenu.Trigger className="gr-nav-more" data-selected={extra.some(([key]) => key === selected)}>
              More <ChevronDown size={14} />
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content className="cc-menu gr-nav-menu" align="end" sideOffset={6} collisionPadding={12}>
                {extra.map(([key, label, route, Icon]) => (
                  <DropdownMenu.Item key={key} asChild>
                    <Link
                      className="cc-menu-item"
                      to={href(key, route)}
                      aria-current={key === selected ? 'page' : undefined}
                    >
                      <Icon size={16} />
                      {label}
                    </Link>
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        )}
      </nav>
      <BrowseSpots mode={mode} custom={custom} />
    </div>
  )
}
