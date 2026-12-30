import { useLocation, useSearchParams } from 'react-router-dom'
import { BracketsPage, MasteryPage } from './BracketsPage'
import { CaphrasPage } from './CaphrasPage'
import { CronPage } from './CronPage'
import { PlanPage } from './PlanPage'
import { Simulator } from './Simulator'
import { OriginPlanner } from './StackTools'
import { Failstacks } from './lab/Failstacks'
import { Stones } from './lab/Stones'
import { WorkshopStream } from './lab/WorkshopStream'
import { Workshop } from './lab/Workshop'
import { SharedWorkshop } from './lab/Community'
import { Costs } from './lab/Costs'
import './enhance.css'

export default function Enhance() {
  const { pathname } = useLocation()
  const [query] = useSearchParams()
  const [root, subpage, part, detail] = pathname.toLowerCase().split('/').filter(Boolean)
  const tool = subpage ?? query.get('tool')
  function page() {
    switch (root) {
      case 'brackets':
        return <BracketsPage />
      case 'mastery-brackets':
        return <MasteryPage skill={subpage ?? 'gathering'} />
      case 'caphras-calculator':
        return <CaphrasPage />
      case 'cron-stones-cost':
        return <CronPage />
      default:
        if (tool === 'workshop' && part === 'overlay') return <WorkshopStream />
        if (tool === 'workshop' && part === 'shared') return <SharedWorkshop id={detail} />
        if (tool === 'workshop') return <Workshop />
        if (tool === 'costs') return <Costs id={part} />
        if (tool === 'upgrade-plan') return <PlanPage />
        if (tool === 'failstack-optimizer' || tool === 'fs-cost') return <Failstacks />
        if (tool === 'alchemy-stones') return <Stones kind={part} material={detail} />
        if (tool === 'dark-hunger') return <OriginPlanner />
        return <Simulator />
    }
  }
  return <div className="enh-root stack">{page()}</div>
}
