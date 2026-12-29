import {useState} from 'react'
import {Link} from 'react-router-dom'
import {ChevronRight,Plus,X} from 'lucide-react'
import clsx from 'clsx'
import {Button,Input,ItemIcon,Modal,Select} from '@/components/ui'
import {silver} from '@/lib/format'
import {withPiece} from './build'
import {huntingStats,isHunting,listingById,listingStage,pieceByKey,pieceIcon,pieceLabel,enhanceMark,slotNames,validListing,type Piece,type Slot} from './equipment'
import {huntingIndex,huntingOverview} from './hunting'
import {amount,statNames,statKeys,type Stat,type Stats} from './stats'
import {usePrices} from './usePrices'
import {Numeric,PriceInput,PriceNote,TitleRow,usePlanner} from './shared'
export function PieceIcon({ piece, cls, size = 42 }: { piece?: Piece; cls: string; size?: number }) {
  const g = pieceByKey.get(piece?.key ?? '')
  const badge=enhanceMark(piece)
  return (
    <span className={clsx('gear-piece-icon', g && 'gear-grade-' + g.family.split(' ')[0].toLowerCase())}>
      {piece ? (
        <ItemIcon id={pieceIcon(piece, cls) ?? 0} name={pieceLabel(piece, cls)} size={size} />
      ) : (
        <Plus size={19} />
      )}
      {badge && <b>{badge}</b>}
      {piece?.caphras ? <small>C{piece.caphras}</small> : null}
    </span>
  )
}
export function StatEditor({
  value,
  onChange,
  max = 12,
  allowed = statKeys,
  scope = '',
}: {
  value: Stats
  onChange: (s: Stats) => void
  max?: number
  allowed?: readonly Stat[]
  scope?: string
}) {
  const keys = Object.keys(value) as Stat[]
  const [next, setNext] = useState<Stat>('sheet')
  const unused = allowed.filter((k) => !keys.includes(k))
  const nextKey = unused.includes(next) ? next : unused[0]
  return (
    <div className="gear-stat-editor">
      {keys.map((k) => (
        <div key={k} className="gear-stat-edit">
          <span>{statNames[k]}</span>
          <Numeric
            aria={scope + statNames[k]}
            value={value[k] ?? 0}
            step={0.1}
            min={-100000}
            onChange={(v) => onChange({ ...value, [k]: v })}
          />
          <Button
            variant="ghost"
            size="icon"
            aria-label={'Remove ' + statNames[k]}
            onClick={() => {
              const s = { ...value }
              delete s[k]
              onChange(s)
            }}
          >
            <X size={15} />
          </Button>
        </div>
      ))}
      {unused.length > 0 && keys.length < max && (
        <div className="gear-pair">
          <Select
            aria-label={scope + 'Bonus to add'}
            value={nextKey}
            onChange={(k) => setNext(k as Stat)}
            options={unused.map((k) => ({ value: k, label: statNames[k] }))}
          />
          <Button onClick={() => onChange({ ...value, [nextKey]: 0 })}>
            <Plus size={15} />
            Add stat
          </Button>
        </div>
      )}
    </div>
  )
}
function defaultStats(slot: Slot): Stats {
  const stat =
    slot === 'main' || slot === 'awake' ? slot : ['helmet', 'chest', 'gloves', 'shoes'].includes(slot) ? 'dp' : 'sheet'
  return { [stat]: 0 }
}
function ListingEditor({ piece, slot, onChange }: { piece: Piece; slot: Slot; onChange: (piece: Piece) => void }) {
  const { b } = usePlanner()
  const id = piece.listing!
  const hunting = isHunting(id)
  const prices = usePrices({ basic: String(id), variants: slot === 'alchemy' ? '' : String(id) })
  const levels = Array.from({ length: 21 }, (_, i) => i).filter(
    (level) =>
      !level ||
      level === piece.level ||
      (prices.book.variants[id + ':' + level] && validListing({ ...piece, level }, slot, b.cls)),
  )
  const options = levels.map((level) => {
    const price = level ? prices.book.variants[id + ':' + level] : prices.book.prices[id]
    return {
      value: String(level),
      label: listingStage(id, level) + (price ? ' · ' + silver(price, true) + ' silver' : ''),
    }
  })
  return (
    <div className="gear-tight">
      <div className="gear-item-line">
        <PieceIcon piece={piece} cls={b.cls} />
        <div>
          <strong>{listingById.get(id)?.name}</strong>
          <small className="muted">
            Market #{id} · {hunting ? 'Hunting weapon' : 'Manual stats'}
          </small>
        </div>
      </div>
      <Select
        label="Market enhancement"
        value={String(piece.level)}
        onChange={(v) =>
          onChange({ key: 'custom', listing: id, level: Number(v), custom: hunting ? {} : defaultStats(slot) })
        }
        options={options}
        disabled={options.length === 1}
      />
      <PriceNote prices={prices} />
      <small className="muted">
        {slot !== 'alchemy' && 'Extra levels appear when quoted. Changing level resets stats and price. '}
        {hunting
          ? 'Optional values below come from your in-game tooltip.'
          : 'Enter at least one bonus from the in-game tooltip.'}
      </small>
    </div>
  )
}
export function Customize({
  slot,
  existing,
  close,
  newItem,
  listing,
}: {
  slot: Slot
  existing?: Piece
  close: () => void
  newItem: boolean
  listing?: number
}) {
  const { b, change } = usePlanner()
  const custom = newItem || existing?.key === 'custom'
  const start: Piece =
    newItem || !existing
      ? {
          key: 'custom',
          level: 0,
          ...(listing ? { listing } : { name: '' }),
          custom: isHunting(listing) ? {} : defaultStats(slot),
        }
      : existing
  const [item, setItem] = useState(start)
  const hunting = isHunting(item.listing)
  return (
    <Modal
      open
      onOpenChange={(v) => !v && close()}
      title={(item.listing ? 'Market ' : custom ? 'Custom ' : 'Adjust ') + slotNames[slot].toLowerCase()}
      description={
        hunting
          ? 'This occupies your main slot. Hunting damage is tracked separately from combat AP.'
          : custom
            ? 'Enter displayed weapon AP or common AP & AAP, then any additional bonuses.'
            : 'Enter only the differences from the catalog. These adjustments stay with this item.'
      }
    >
      <div className="stack">
        {item.listing && <ListingEditor piece={item} slot={slot} onChange={setItem} />}
        {custom && !item.listing && (
          <Input
            label="Item name"
            placeholder="Item or upgrade name"
            value={item.name ?? ''}
            maxLength={60}
            onChange={(e) => setItem({ ...item, name: e.target.value })}
          />
        )}
        {hunting ? (
          <div className="gear-fields">
            {huntingStats(item.listing).map((key) => (
              <Numeric
                key={key}
                label={statNames[key] + (key === 'huntingExp' || key === 'reload' ? ' (%)' : '')}
                value={item.custom?.[key] ?? 0}
                step={0.1}
                onChange={(v) => setItem({ ...item, custom: { ...item.custom, [key]: v } })}
              />
            ))}
          </div>
        ) : (
          <StatEditor value={item.custom ?? {}} onChange={(custom) => setItem({ ...item, custom })} />
        )}
        <div className="ui-field">
          <span>Silver value override · this piece only</span>
          <PriceInput
            label="Silver value override"
            value={item.price}
            onChange={(price) => setItem({ ...item, price })}
            placeholder="Use shared or market value"
          />
          <small className="muted">Only this build changes. Clear to restore automatic pricing.</small>
        </div>
        <div className="gear-actions">
          <Button onClick={close}>Cancel</Button>
          <Button
            disabled={
              item.listing ? !hunting && !Object.values(item.custom ?? {}).some(Boolean) : custom && !item.name?.trim()
            }
            variant="primary"
            onClick={() => {
              if (change(withPiece(b, slot, item))) close()
            }}
          >
            Save item
          </Button>
        </div>
      </div>
    </Modal>
  )
}
export function HuntingSummary() {
  const { b, summary, change } = usePlanner()
  const hunt = huntingOverview(b, summary)
  return (
    <section className="panel gear-block">
      <TitleRow
        right={
          <Link to="/mastery-brackets/hunting" className="gear-source">
            Brackets
            <ChevronRight size={14} />
          </Link>
        }
      >
        Hunting weapon
      </TitleRow>
      <div className="gear-fields">
        <Numeric
          label="Base mastery"
          value={hunt.base}
          max={5000}
          onChange={(value) => change({ life: b.life.toSpliced(huntingIndex, 1, value) })}
        />
        <div className="gear-hunting-total">
          <small className="muted">With gear & buffs</small>
          <strong>{hunt.mastery.toLocaleString('en-US')}</strong>
        </div>
      </div>
      <div className="gear-stat-rows">
        <div>
          <span>Extra items from butchering</span>
          <strong>+{hunt.items}%</strong>
        </div>
        <div>
          <span>Hunting EXP</span>
          <strong>{amount('huntingExp', hunt.exp)}</strong>
        </div>
        {hunt.matchlock && (
          <div>
            <span>Matchlock reload speed</span>
            <strong>{amount('reload', hunt.reload ?? 0)}</strong>
          </div>
        )}
        <div>
          <span>Weapon damage</span>
          <strong>{hunt.damage || 'Enter on item'}</strong>
        </div>
      </div>
      <small className="muted">
        {hunt.next
          ? amount('huntingMastery', hunt.next.gap) + ' mastery for +' + hunt.next.items + '% extra items.'
          : 'Highest listed mastery bracket.'}{' '}
        Some creatures are excluded. Combat AP remains separate.
      </small>
    </section>
  )
}
