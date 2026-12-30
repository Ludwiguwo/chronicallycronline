import { Link, useLocation } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { equipmentPaths, type SourceItem } from '@/features/enhance/lab/bridge'
import { equipmentName, marketId, marketLevel, pieceByKey, type Piece } from './equipment'

export function pieceSource(p: Piece, cls: string): SourceItem | undefined {
  const gear = pieceByKey.get(p.key)
  if (!gear) return p.listing ? { id: p.listing, level: p.level, name: '' } : undefined
  return { id: marketId(gear, cls), name: equipmentName(gear, cls), level: marketLevel(gear, p.level), key: gear.key }
}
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
}: {
  source: SourceItem
  goal?: number
  compact?: boolean
  context?: Record<string, string>
}) {
  const { pathname } = useLocation()
  const back: Record<string, string> = pathname.startsWith('/character/') ? { return: pathname } : {}
  const paths = equipmentPaths(source, goal, { ...context, ...back })
  if (!paths) return null
  return (
    <span className="gear-lab-links">
      {paths.cost && (
        <Link className="gear-source" to={paths.cost} title="Open the Enhancement Costs calculator">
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
