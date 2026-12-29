import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Coins, Settings2 } from 'lucide-react'
import { Button, Empty, Modal, Select, Switch, Tabs } from '@/components/ui'
import { PriceInput, PriceStatus, usePrices as useSharedPrices } from '@/features/enhance/market'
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

export function MaterialPrices({ close }: { close: () => void }) {
  const { b } = usePlanner()
  const book = useSharedPrices(keys)
  const relevant = relevantMaterials(b)
  const [scope, setScope] = useState('all')
  const [search, setSearch] = useState('')
  const saved = keys.filter((k) => book.get(k).source === 'Manual')
  const rows = (scope === 'used' ? relevant : scope === 'edited' ? saved : keys).filter((k) =>
    matches(search, materials[k].name, k, materialIcon(materials[k]).toString()),
  )
  return (
    <Modal
      open
      onOpenChange={(v) => !v && close()}
      className="gear-material-modal"
      title={'Material prices · ' + book.region}
      description="Changes save immediately for this region in Gear Planner and Enhancement. Clearing a value restores its default. Zero counts as owned."
    >
      <div className="stack">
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
                search
                  ? 'No matching materials'
                  : scope === 'edited'
                    ? 'No saved prices'
                    : 'No materials for this setup'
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
          These values stay out of build files and public links. A piece’s own value overrides its shared base price.
          Enhanced items use the quote for their stage.
        </Hint>
        <div className="gear-between">
          <PriceStatus book={book} />
          <Button variant="primary" onClick={close}>
            Done
          </Button>
        </div>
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
