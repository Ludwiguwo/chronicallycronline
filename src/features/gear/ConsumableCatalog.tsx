import { useState } from 'react'
import { Check, ChevronDown, ChevronUp, LayoutGrid, List, X } from 'lucide-react'
import { Collapsible } from 'radix-ui'
import clsx from 'clsx'
import { Button, Empty, Select, Switch, Tabs } from '@/components/ui'
import { silver } from '@/lib/format'
import {
  buffById,
  buffConflicts,
  buffCategory,
  buffFamilies,
  buffLabel,
  buffs,
  durationLabel,
  foodPresets,
  selectBuff,
  shopping,
  type Buff,
  type PriceMap,
} from './consumables'
import { describe, matches } from './stats'
import { usePrices } from './usePrices'
import { Numeric, PriceNote, SearchBox, Tip, usePlanner } from './shared'
import { LoadoutPanel, LoadoutStats, PresetCost } from './LoadoutPanel'
import { BuffIcon } from './LoadoutIcons'

const buyIds = buffs
  .filter((i) => i.id > 0)
  .map((i) => i.id)
  .sort((a, b) => a - b)
  .join(',')
export const useBuffPrices = () => usePrices({ basic: buyIds, variants: '' })
const details = new Map(buffs.map((item) => [item.id, [describe(item.stats), item.detail].filter(Boolean).join(' · ')]))
const sections = [...new Set(buffs.map((item) => item.section ?? item.group))]
const take = 8

function BuffTip({
  item,
  price,
  duration,
  replace,
}: {
  item: Buff
  price?: number
  duration: number
  replace?: string
}) {
  return (
    <span className={'gl-tip gl-rarity-' + (item.rarity ?? 1)}>
      <strong>{buffLabel(item)}</strong>
      <span>
        {durationLabel(duration)} ·{' '}
        {price === undefined ? 'No quote' : !duration ? price ? silver(price, true)+' silver each' : 'No hourly cost' : silver((price * 60) / duration, true) + ' silver / hr'}
      </span>
      <span>{details.get(item.id)}</span>
      {replace && <span className="gl-warning">Replaces {replace}</span>}
    </span>
  )
}

export function BuffCatalog({ quotes, compact = false }: { quotes: PriceMap; compact?: boolean }) {
  const { b, change } = usePlanner()
  const plan = b.session
  const [query, search] = useState('')
  const [group, filter] = useState('')
  const [mode, setMode] = useState('list')
  const [sort, setSort] = useState('')
  const [expanded, setExpanded] = useState<string[]>([])
  const selected = plan.ids.map((id) => buffById.get(id)!)
  const duration = (item: Buff) => plan.durations[item.id] ?? item.minutes
  const price = (item: Buff) => plan.prices[item.id] ?? item.fixed ?? quotes[item.id]
  const hourly = (item: Buff) => duration(item) ? ((price(item) ?? Infinity) * 60) / duration(item) : 0
  const visible = buffs.filter(
    (item) =>
      (!group || buffCategory(item) === group) &&
      matches(query, buffLabel(item), item.section, item.group, details.get(item.id)),
  )
  if (sort === 'name') visible.sort((a, b) => a.name.localeCompare(b.name))
  if (sort === 'duration') visible.sort((a, b) => duration(b) - duration(a))
  if (sort === 'cost') visible.sort((a, b) => hourly(a) - hourly(b))
  if (sort === 'grade') visible.sort((a, b) => (b.rarity ?? 0) - (a.rarity ?? 0))
  const grid = mode === 'grid'
  function choice(item: Buff) {
    const active = plan.ids.includes(item.id)
    const replaced = active ? [] : selected.filter((prev) => buffConflicts(prev, item))
    const replace = replaced.length > 3 ? replaced.length+' selected items' : replaced.map(buffLabel).join(', ')
    return (
      <Tip key={item.id} text={<BuffTip item={item} price={price(item)} duration={duration(item)} replace={replace} />}>
        <Button
          className={clsx('gl-buff-choice', 'gl-rarity-' + (item.rarity ?? 1), replace && 'is-replacement')}
          variant="ghost"
          aria-pressed={active}
          aria-label={buffLabel(item) + (replace ? ', replaces ' + replace : '')}
          onClick={() => change({ session: { ...plan, ids: selectBuff(plan.ids, item.id) } })}
        >
          <BuffIcon item={item} size={grid ? 40 : 28} />
          {!grid && (
            <>
              <span className="gl-choice-title">
                <strong>{buffLabel(item)}</strong>
                {replace && <small className={compact?'gl-sr-only':undefined}>Replaces {replace}</small>}
                {!compact && <small>{details.get(item.id)}</small>}
              </span>
              <span className="gl-duration">{compact?(duration(item)>=1?duration(item)+' min':Math.round(duration(item)*60)+' sec'):durationLabel(duration(item))}</span>
            </>
          )}
          {active && <Check size={16} aria-hidden />}
        </Button>
      </Tip>
    )
  }
  return (
    <div className={clsx('gl-buffs', compact && 'is-compact')}>
      <div className="gl-buff-controls">
        <SearchBox
          placeholder="Search (Name & Stats)"
          value={query}
          onChange={(v) => {
            search(v)
            setExpanded([])
          }}
        />
        <Select
          aria-label="Buff group"
          value={group}
          onChange={filter}
          options={[{ value: '', label: 'All groups' }, ...buffFamilies.map((g) => ({ label: g, value: g }))]}
        />
        <Select
          aria-label="Sort consumables"
          value={sort}
          onChange={setSort}
          options={[
            { value: '', label: 'Popularity' },
            { value: 'name', label: 'Name' },
            { value: 'duration', label: 'Duration' },
            { value: 'cost', label: 'Cost / hr' },
            { value: 'grade', label: 'Grade' },
          ]}
        />
        <Tabs
          value={mode}
          onChange={setMode}
          aria-label="Catalog layout"
          options={[
            { value: 'list', label: <List aria-label="List view" size={16} /> },
            { value: 'grid', label: <LayoutGrid aria-label="Grid view" size={16} /> },
          ]}
        />
      </div>
      <div className="gl-buff-results" key={query + group + sort}>
        {sections.map((section) => {
          const items = visible.filter((item) => (item.section ?? item.group) === section)
          if (!items.length) return null
          const all = expanded.includes(section)
          return (
            <section className="gl-box" key={section}>
              <div className="gl-bar">
                <span>{section}</span>
                <span className="gl-counter">{items.filter(item=>plan.ids.includes(item.id)).length} / {items.length}</span>
              </div>
              <div className={grid ? 'gl-buff-grid' : 'gl-buff-list'}>
                {(all ? items : items.slice(0, take)).map(choice)}
              </div>
              {items.length > take && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="gl-expand"
                  aria-expanded={all}
                  onClick={() => setExpanded(all ? expanded.filter((s) => s !== section) : [...expanded, section])}
                >
                  {all ? (
                    <>
                      <ChevronUp size={14} />
                      Show less
                    </>
                  ) : (
                    <>
                      <ChevronDown size={14} />
                      Show all ({items.length})
                    </>
                  )}
                </Button>
              )}
            </section>
          )
        })}
        {!visible.length && (
          <Empty title="No matching buffs">
            <Button
              size="sm"
              onClick={() => {
                search('')
                filter('')
              }}
            >
              Reset filters
            </Button>
          </Empty>
        )}
      </div>
    </div>
  )
}

export function ConsumableEditor() {
  const { b, change } = usePlanner()
  const plan = b.session
  const prices = useBuffPrices()
  const { rows, hourly, missing, total } = shopping(plan, prices.book.prices)
  const ids = (ids: number[]) => change({ session: { ...plan, ids } })
  const cost = (n: number) => (rows.length && missing === rows.length ? '—' : silver(n, true) + (missing ? '*' : ''))
  return (
    <div className="gl-split">
      <div className="gl-stack gl-buff-main">
        <section className="gl-box gl-active-buffs">
          <div className="gl-bar">
            <span>Selected</span>
            <span className="gl-counter">{rows.length} {rows.length===1?'item':'items'}</span>
            <span className="gl-price">{cost(hourly)} / hr</span>
            <Button size="sm" variant="ghost" onClick={() => ids([])} disabled={!rows.length}>
              Clear all
            </Button>
          </div>
          <div className="gl-selected-buffs">
            {rows.map((r) => (
              <Tip key={r.item.id} text={<BuffTip item={r.item} price={r.price} duration={r.duration} />}>
                <Button
                  variant="ghost"
                  aria-label={'Remove ' + buffLabel(r.item)}
                  onClick={() => ids(selectBuff(plan.ids, r.item.id))}
                >
                  <BuffIcon item={r.item} size={44} />
                  <X size={14} />
                </Button>
              </Tip>
            ))}
            {!rows.length && <span className="gl-preview-empty">Choose buffs below to add them to your preset.</span>}
          </div>
        </section>
        <BuffCatalog quotes={prices.book.prices} compact />
      </div>
      <LoadoutStats kind="consumables">
        <PresetCost label="Hourly cost" value={cost(hourly)} missing={missing} count={rows.length}>
          <div className="gl-between">
            <span>Session cost</span>
            <b>{cost(total)}</b>
          </div>
          <div className="gl-cost-items">
            {rows.map(r=><div key={r.item.id}>
              <BuffIcon item={r.item} size={24}/>
              <span>{buffLabel(r.item)}</span><b>{r.hourly===undefined?'—':silver(r.hourly,true)+'/hr'}</b>
            </div>)}
          </div>
          <small className="muted">Totals include every selection. Check stacking limits in game.</small>
          <PriceNote prices={prices} />
        </PresetCost>
        <Collapsible.Root className="gl-session-options">
          <Collapsible.Trigger asChild><Button size="sm" variant="ghost">{b.buffsOn?'Session settings':'Buffs disabled'}<ChevronDown size={14}/></Button></Collapsible.Trigger>
          <Collapsible.Content>
        <Switch label="Apply buffs" checked={b.buffsOn} onChange={(buffsOn) => change({ buffsOn })} />
        <Numeric
          label="Session minutes"
          value={plan.minutes}
          onChange={(minutes) => change({ session: { ...plan, minutes } })}
          min={1}
          max={1440}
        />
        <Select
          aria-label="Quick preset"
          value=""
          placeholder="Quick preset"
          options={foodPresets.map((o, i) => ({ label: o.name, value: String(i) }))}
          onChange={(v) => ids(foodPresets[+v].ids)}
        />
          </Collapsible.Content>
        </Collapsible.Root>
      </LoadoutStats>
    </div>
  )
}
export function ConsumablePresets({ toolbar = false }: { toolbar?: boolean }) {
  return <LoadoutPanel kind="consumables" editor={ConsumableEditor} toolbar={toolbar} />
}
