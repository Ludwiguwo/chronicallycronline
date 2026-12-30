import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Coins, RotateCcw, Search, Settings2 } from 'lucide-react'
import { Button, Empty, Modal, Select, Switch, Tabs } from '@/components/ui'
import { PriceInput, PriceStatus, type PriceBook, usePrices as useSharedPrices } from '@/features/enhance/market'
import { materialIcon, materials } from '@/features/enhance/prices'
import { silver } from '@/lib/format'
import { matches } from './stats'
import { attemptMaterials, relevantMaterials, type MaterialStage } from './materialCosts'
import { Hint, PriceNote, SearchBox, TitleRow, usePlanner } from './shared'
import type { Prices } from './usePrices'
import { pieceByKey, stageLabel } from './equipment'

const keys = Object.keys(materials)
export function PriceButton({ short = false }: { short?: boolean }) {
  const { open } = usePlanner()
  return (
    <Button size="sm" onClick={() => open('prices')}>
      <Settings2 size={15} />
      {short ? 'Edit shared prices' : 'Material prices'}
    </Button>
  )
}

const groups = [
  [
    {
      title: 'Enhancement',
      fields: [
        ['cron', 'Cron stone'],
        ['valksCry', "Valks' cry"],
        ['black', 'Black Stone'],
        ['despair', 'Despair'],
        ['primordial', 'Primordial blackstone'],
        ['memory', 'Memory fragment'],
        ['blackstarCrystal', 'Blackstar crystal'],
      ],
    },
    {
      title: 'Other',
      fields: [
        ['caphras', 'Caphras Stone'],
        ['magical', 'Magical Shard'],
        ['dawn', 'Essence of Dawn'],
      ],
    },
  ],
  [
    {
      title: 'Origins',
      fields: [
        ['origin', 'Origin of Dark Hunger'],
        ['faint', 'Faint Origin'],
        ['dim', 'Dim Origin'],
        ['refined', 'Refined Origin'],
        ['resplendent', 'Resplendent Origin'],
      ],
    },
    {
      title: 'Fragment Stone of Causality',
      fields: [
        ['twilight0', 'Twilight of the End - Necklace'],
        ['twilight1', 'Twilight of the End - Earring'],
        ['twilight2', 'Twilight of the End - Ring'],
        ['twilight3', 'Twilight of the End - Belt'],
      ],
    },
  ],
] as const
const plannerKeys = groups.flat().flatMap((g) => g.fields.map(([id]) => id))
function priceCount(count: number) {
  return count === 1 ? '1 custom price' : (count || 'No') + ' custom prices'
}

function PlannerPrices({ book }: { book: PriceBook }) {
  return (
    <div className="gear-price-groups">
      {groups.map((column) => (
        <div key={column[0].title}>
          {column.map(({ title, fields }) => {
            const count = fields.filter(([id]) => book.get(id).source === 'Manual').length
            return (
              <section key={title} aria-label={title}>
                <div className="gear-price-heading">
                  <h3>{title}</h3>
                  {count > 0 && <span>{priceCount(count)}</span>}
                </div>
                {fields.map(([id, label]) => (
                  <PriceInput key={id} book={book} id={id} plannerLabel={label} />
                ))}
              </section>
            )
          })}
        </div>
      ))}
    </div>
  )
}

function AllMaterials({ book }: { book: PriceBook }) {
  const { b } = usePlanner()
  const relevant = relevantMaterials(b)
  const [scope, setScope] = useState('all')
  const [search, setSearch] = useState('')
  const saved = keys.filter((k) => book.get(k).source === 'Manual')
  const rows = (scope === 'used' ? relevant : scope === 'edited' ? saved : keys).filter((k) =>
    matches(search, materials[k].name, k, materialIcon(materials[k]).toString()),
  )
  return (
    <div className="gear-price-expanded stack">
      <Tabs
        value={scope}
        onChange={setScope}
        aria-label="Material price filter"
        options={[
          { value: 'all', label: 'All · ' + keys.length },
          { value: 'used', label: 'This build · ' + relevant.length },
          { value: 'edited', label: 'Edited · ' + saved.length },
        ]}
      />
      <SearchBox placeholder="Find material or item ID" value={search} onChange={setSearch} />
      <div className="gear-material-list">
        {rows.map((k) => {
          const price = book.get(k)
          return (
            <div key={k}>
              <PriceInput book={book} id={k} />
              {price.source === 'Crafting' && price.missing.length > 0 && (
                <small className="gear-highlight">
                  Missing {price.missing.map((key) => materials[key].name).join(', ')}
                </small>
              )}
            </div>
          )
        })}
        {!rows.length && (
          <Empty
            title={
              search ? 'No matching materials' : scope === 'edited' ? 'No saved prices' : 'No materials for this setup'
            }
          >
            <Button
              size="sm"
              onClick={() => {
                setScope('all')
                setSearch('')
              }}
            >
              Show all materials
            </Button>
          </Empty>
        )}
      </div>
      <Hint>
        These regional values also apply in Enhancement. A piece’s own price takes priority. Valks’ Cry and Clear
        Blackstar Crystal are reference values. The stack calculator can use Dim Origin separately.
      </Hint>
      <PriceStatus book={book} />
    </div>
  )
}

export function MaterialPrices({ close }: { close: () => void }) {
  const book = useSharedPrices(keys)
  const [expanded, showAll] = useState(false)
  const [previous, setPrevious] = useState<{ region: string; values: Record<string, number> }>()
  const saved = (expanded ? keys : plannerKeys).filter((key) => book.get(key).source === 'Manual')
  function reset() {
    setPrevious({ region: book.region, values: Object.fromEntries(saved.map((id) => [id, book.manual[id]])) })
    book.editPrices(Object.fromEntries(saved.map((id) => [id, undefined])))
  }
  function undo() {
    if (!previous || previous.region !== book.region) return
    const entries = Object.entries(previous.values).filter(([id]) => book.manual[id] === undefined)
    book.editPrices(Object.fromEntries(entries))
    setPrevious(undefined)
  }
  return (
    <Modal
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
      className="gear-material-modal"
      title="Material prices"
      description={
        <>
          <span className="gear-price-emblem">
            <Coins size={18} />
          </span>
          <span>{book.region} · Empty fields use the default price.</span>
          <Button variant="ghost" size="sm" className="gear-price-browse" onClick={() => showAll((v) => !v)}>
            {expanded ? <ArrowLeft size={14} /> : <Search size={14} />}
            {expanded ? 'Planner prices' : 'All materials'}
          </Button>
        </>
      }
    >
      {expanded ? <AllMaterials book={book} /> : <PlannerPrices book={book} />}
      <div className="gear-price-footer">
        <span role="status" data-active={saved.length > 0 || undefined}>
          {priceCount(saved.length)}
        </span>
        {previous?.region === book.region &&
        Object.keys(previous.values).some((key) => book.manual[key] === undefined) ? (
          <Button variant="ghost" size="sm" onClick={undo}>
            Undo reset
          </Button>
        ) : null}
        <Button
          size="sm"
          disabled={!saved.length}
          onClick={reset}
          title={expanded ? 'Reset all shared material prices' : 'Reset these 19 planner prices'}
        >
          <RotateCcw size={14} />
          Reset to market prices
        </Button>
        <Button size="sm" variant="ghost" onClick={close} aria-label="Close material prices">
          Close
        </Button>
      </div>
    </Modal>
  )
}

type Line = ReturnType<typeof attemptMaterials>['onRoll'][number]
const cost = (v?: number) => (v === undefined ? 'Unpriced' : silver(v) + ' silver')
function LinePrice({ line }: { line: Line }) {
  return (
    <div className="gear-material-line">
      <div>
        <strong>
          {line.count.toLocaleString('en-US')} × {line.name}
        </strong>
        <small>
          {line.source}
          {line.unit !== undefined ? ' · ' + silver(line.unit) + ' each' : ''}
        </small>
        {line.missing.length > 0 && (
          <small className="gear-highlight">Missing {line.missing.map((k) => materials[k].name).join(', ')}</small>
        )}
      </div>
      <b>{cost(line.total)}</b>
    </div>
  )
}

export function AttemptBreakdown({ stages, prices }: { stages: MaterialStage[]; prices: Prices }) {
  const { b } = usePlanner()
  const [slot, setSlot] = useState('')
  const [protect, setProtect] = useState(true)
  const [artisan, setArtisan] = useState(false)
  const row = stages.find((r) => r.slot === slot) ?? stages[0]
  if (!row) return null
  const lines = attemptMaterials(row, prices.book, protect, artisan)
  return (
    <section className="panel gear-block">
      <TitleRow right={<PriceButton short />}>One enhancement attempt</TitleRow>
      <Select
        aria-label="Item to price"
        value={row.slot}
        onChange={setSlot}
        options={stages.map((r) => {
          const g = pieceByKey.get(b.gear[r.slot]!.key)!
          return { value: r.slot, label: r.label + ' · ' + g.name + ' → ' + stageLabel(g, r.nextLevel) }
        })}
      />
      <div className="row">
        <Switch
          checked={protect}
          onChange={setProtect}
          label="Use Cron Stones"
          disabled={!row.step.cron && !row.step.manualCron}
        />
        <Switch checked={artisan} onChange={setArtisan} label="Artisan’s Memory" disabled={!row.step.durability} />
      </div>
      <div className="gear-tight">
        {lines.onRoll.map((line) => (
          <LinePrice key={line.key} line={line} />
        ))}
        <div className="gear-between">
          <b>
            <Coins size={15} /> Attempt cost
          </b>
          <strong className="gear-highlight">{cost(lines.cost)}</strong>
        </div>
      </div>
      {lines.unknownProtection && <Hint>Enter the missing Cron count in the simulator for a protected attempt.</Hint>}
      {lines.onFailure && (
        <>
          <hr />
          <small className="muted">Additional repair on failure · {row.step.durability} durability</small>
          <LinePrice line={lines.onFailure} />
        </>
      )}
      <PriceNote prices={prices} />
      <small className="muted">
        Uses the simulator’s material and repair rules for one attempt before the Ancient Anvil. Excludes the starting
        item, failstack, Artisan’s Memory cost and any recovery after a downgrade.
      </small>
      <div className="row">
        <Button asChild size="sm">
          <Link to={row.url}>Open in simulator</Link>
        </Button>
      </div>
    </section>
  )
}
