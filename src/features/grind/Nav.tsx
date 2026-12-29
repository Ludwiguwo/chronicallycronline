import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  ChartNoAxesColumn,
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
import { tracker } from './common'

const links = [
  ['summary', 'Summary', '/user/summary', ChartNoAxesColumn],
  ['sessions', 'Sessions', '/user/sessions', ClipboardList],
  ['insights', 'Insights', '/insights', ChartNoAxesCombined],
  ['spots', 'Best grind spots', '/best-grind-spots', MapPinned],
  ['discover', 'Discover', '/discover', Compass],
  ['exp', 'Combat EXP', '/combat-exp', ChartSpline],
  ['league', 'Grind league', '/league', Trophy],
  ['tiers', 'Grind tiers', '/tier-list', Medal],
  ['classes', 'Class popularity', '/class-popularity', Star],
  ['prices', 'Custom prices', '/custom-prices', Coins],
  ['timer', 'Grind timer', '/grind-timer', Timer],
] as const
export type Page = (typeof links)[number][0]

export function getPage(path: string): Page {
  const clean = path.replace(/\/+$/, '')
  if (clean === '/grind-timer') return 'timer'
  if (clean.endsWith('/leaderboard')) return 'league'
  if (clean.endsWith('/monster-ap-caps')) return 'spots'
  if (clean.endsWith('/sessions')) return 'sessions'
  return links.find(([, , route]) => clean === tracker + route)?.[0] ?? 'summary'
}

export default function Nav({ active }: { active: Page }) {
  const current = useRef<HTMLAnchorElement>(null)
  useEffect(() => {
    const link = current.current
    const nav = link?.parentElement
    if (link && nav && nav.scrollWidth > nav.clientWidth)
      nav.scrollLeft = Math.max(0, link.offsetLeft - nav.clientWidth / 2 + link.offsetWidth / 2)
  }, [active])
  return (
    <nav className="gr-nav" aria-label="Grind tools">
      {links.map(([key, label, route, Icon]) => (
        <Link
          ref={key === active ? current : undefined}
          key={key}
          to={key === 'timer' ? route : tracker + route}
          aria-current={key === active ? 'page' : undefined}
        >
          <Icon size={16} />
          {label}
        </Link>
      ))}
    </nav>
  )
}
