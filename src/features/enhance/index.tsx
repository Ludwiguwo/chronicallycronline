import { useLocation, useSearchParams } from 'react-router-dom'
import { BracketsPage, MasteryPage } from './BracketsPage'
import { CaphrasPage } from './CaphrasPage'
import { CronPage } from './CronPage'
import { PlanPage } from './PlanPage'
import { Simulator } from './Simulator'
import { OriginPlanner, StackOptimizer } from './StackTools'
import './enhance.css'

export default function Enhance() {
  const { pathname } = useLocation()
  const [query] = useSearchParams()
  const [root, subpage] = pathname.toLowerCase().split('/').filter(Boolean)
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
        if (tool === 'upgrade-plan') return <PlanPage />
        if (tool === 'failstack-optimizer') return <StackOptimizer />
        if (tool === 'dark-hunger') return <OriginPlanner />
        return <Simulator />
    }
  }
  return <div className="enh-root stack">{page()}</div>
}
