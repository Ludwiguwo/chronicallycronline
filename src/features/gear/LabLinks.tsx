import { Link, useLocation } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { equipmentPaths, type SourceItem } from '@/features/enhance/lab/bridge'
import { slotNames, type Piece } from './equipment'
import { pieceSource, upgradeItem } from './upgradeForecast'

export { pieceSource }

export function GearLinks({
  from,
  to,
  cls,
  slot,
  compact = false,
}: {
  from?: Piece
  to?: Piece
  cls: string
  slot?: string
  compact?: boolean
}) {
  if (!to && !from) return null
  const end = to && pieceSource(to, cls)
  const source = from && from.key === (to ?? from).key ? pieceSource(from, cls) : end && { ...end, level: 0 }
  if (!source) return null
  return (
    <UtilityLinks
      source={source}
      inPlanner={!!(slot && Object.hasOwn(slotNames, slot) && upgradeItem((to ?? from)!, cls))}
      goal={end?.level}
      context={{ class: cls, ...(slot ? { slot } : {}) }}
      compact={compact}
    />
  )
}
export function UtilityLinks({
  source,
  goal,
  compact,
  context,
  inPlanner,
}: {
  inPlanner?: boolean
  source: SourceItem
  goal?: number
  compact?: boolean
  context?: Record<string, string>
}) {
  const { pathname } = useLocation()
  const back: Record<string, string> = pathname.startsWith('/character/') ? { return: pathname } : {}
  const paths = equipmentPaths(source, goal, { ...context, ...back })
  if (!paths) return null
  const cost =
    inPlanner && paths.cost?.startsWith('/enhancing-simulator/costs/')
      ? '/character/default/upgrade-path?' + paths.cost.split('?')[1]
      : paths.cost
  return (
    <span className="gear-lab-links">
      {cost && (
        <Link
          className="gear-source"
          to={cost}
          title={inPlanner ? 'Review costs in Upgrade Path' : 'Open the Enhancement Costs calculator'}
        >
          {paths.label ?? (compact ? 'Costs' : 'Enhancement costs')}
          <ArrowUpRight size={13} />
        </Link>
      )}
      {paths.track && (
        <Link className="gear-source" to={paths.track} title="Preview this item in the Enhancement Workshop">
          {compact ? 'Track' : 'Track this item'}
          <ArrowUpRight size={13} />
        </Link>
      )}
    </span>
  )
}
