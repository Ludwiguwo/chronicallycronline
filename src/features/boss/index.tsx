import { Tooltip } from 'radix-ui'
import { useLocation } from 'react-router-dom'
import { useProfile, useRegion } from '@/lib/state'
import BossTimer from './BossTimer'
import GreaterPage from './GreaterPage'
import CavePage from './CavePage'
import BuffsPage from './BuffsPage'
import ChecklistPage from './ChecklistPage'
import './boss.css'
import './reports.css'
import './checklist.css'

const pages = {
  '/boss-timer': BossTimer,
  '/greater-world-bosses': GreaterPage,
  '/golden-pig-cave-tracker': CavePage,
  '/server-buffs': BuffsPage,
  '/checklist': ChecklistPage,
}

export default function BossFeature() {
  const path = useLocation().pathname.replace(/\/+$/, '').toLowerCase()
  const region = useRegion()
  const profile = useProfile()
  const Page = pages[path as keyof typeof pages] ?? BossTimer
  return (
    <Tooltip.Provider>
      <div className="bo-page" key={path + ':' + region + ':' + (profile?.id ?? 'guest')}>
        <Page />
      </div>
    </Tooltip.Provider>
  )
}
