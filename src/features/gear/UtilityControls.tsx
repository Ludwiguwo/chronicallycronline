import { UtilityLinks as EnhancementLinks } from './LabLinks'
import { Link } from 'react-router-dom'
import { PackageOpen } from 'lucide-react'
import { ItemIcon, Select } from '@/components/ui'
import { silver } from '@/lib/format'
import { partPaths } from './build'
import { lookupPiece, type QuoteBook } from './pricing'
import { listingStage } from './equipment'
import { route } from './shared'
import { utilityListings } from './utilityListings'
import { utilityNames } from './vehicles'

type Part = { id: number; level: number }
export function UtilityLinks({ active }: { active: 'life' | 'horse' | 'ship' }) {
  return (
    <div className="gear-subnav">
      <Link to={partPaths.build}>Equipment</Link>
      {(
        [
          ['life', 'Life skills'],
          ['horse', 'Horse'],
          ['ship', 'Ship'],
        ] as const
      ).map(([key, name]) => (
        <Link aria-current={key === active ? 'page' : undefined} key={key} to={route(key + '-gear')}>
          {name}
        </Link>
      ))}
    </div>
  )
}
export function utilityPrice(p: Part, book: QuoteBook) {
  return lookupPiece({ key: 'custom', listing: p.id, level: p.level, custom: {} }, '', {
    ...book,
    manual: undefined,
  })
}
export function utilityQuotes(items: readonly (Part | undefined)[], materials: number[] = []) {
  const ids = [...new Set(items.flatMap((p) => (p ? [p.id] : [])))].sort((a, b) => a - b)
  return { basic: [...new Set([...ids, ...materials])].join(','), variants: ids.join(',') }
}
export function StagePicker({
  label,
  value,
  onChange,
  disabled = false,
  max = 10,
  levels,
}: {
  label: string
  value: number
  onChange: (level: number) => void
  disabled?: boolean
  max?: number
  levels?: number[]
}) {
  return (
    <Select
      aria-label={label}
      value={String(value)}
      onChange={(v) => onChange(Number(v))}
      disabled={disabled}
      options={(levels ?? Array.from({ length: max + 1 }, (_, i) => i)).map((n) => ({
        label: listingStage(0, n),
        value: String(n),
      }))}
    />
  )
}
export function UtilityPicker({
  group,
  title,
  part,
  book,
  onPick,
  manualStage = false,
  loading = false,
}: {
  group: string
  title: string
  part?: Part
  book: QuoteBook
  onPick: (p?: Part) => void
  manualStage?: boolean
  loading?: boolean
}) {
  const price = part ? utilityPrice(part, book) : undefined
  // Tools do not all share an enhancement track. Only offer the stages
  // actually reported by this region, always retaining a saved selection.
  const offered = manualStage
    ? Array.from({ length: 21 }, (_, i) => i).filter(
        (i) => !i || i === part?.level || book.variants[part?.id + ':' + i] !== undefined,
      )
    : undefined
  const label = part ? utilityNames.get(part.id) : undefined
  return (
    <div className="gear-utility-item">
      {part ? (
        <ItemIcon id={part.id} name={label} size={42} />
      ) : (
        <span className="gear-utility-empty">
          <PackageOpen size={19} />
        </span>
      )}
      <div className="gear-utility-select">
        <div className="gear-between">
          <h3>{title}</h3>
          {price &&
            (price.marketUrl && price.price !== undefined ? (
              <Link className="gear-source" to={price.marketUrl} title={silver(price.price)}>
                {silver(price.price, true)} silver
              </Link>
            ) : (
              <small className="muted">
                {loading ? 'Fetching…' : price.price === undefined ? 'No quote' : silver(price.price, true) + ' silver'}
              </small>
            ))}
        </div>
        <div className="gear-utility-pickers">
          <Select
            aria-label={title}
            options={[
              { value: '', label: 'Unequipped' },
              ...utilityListings[group].map(([id, name]) => ({ value: String(id), label: name })),
            ]}
            value={part ? String(part.id) : ''}
            onChange={(v) => onPick(v ? { id: Number(v), level: 0 } : undefined)}
          />
          <StagePicker
            disabled={!part || offered?.length === 1}
            label={title + ' enhancement'}
            value={part?.level ?? 0}
            levels={offered}
            onChange={(level) => part && onPick({ id: part.id, level })}
          />
        </div>
        {part && <EnhancementLinks source={{ ...part, name: label ?? '' }} context={{ slot: group }} />}
      </div>
    </div>
  )
}
