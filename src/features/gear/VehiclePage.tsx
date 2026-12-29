import { useState } from 'react'
import { Collapsible } from 'radix-ui'
import { ChevronDown, X } from 'lucide-react'
import { Button, Select } from '@/components/ui'
import { silver } from '@/lib/format'
import { vehicleLabels, vehicleBonus, vehicleUnit, type VehicleBonus, type VehicleStat } from './vehicleStats'
import {
  emptyHorse,
  emptyLayout,
  emptyShip,
  equipmentTotals,
  equipSet,
  groupFor,
  horseSets,
  horseSlots,
  horseStats,
  hullName,
  hulls,
  shipSlots,
  shipStats,
  tackNames,
  vehicleKeys,
  type Hull,
  type VehiclePart,
} from './vehicles'
import { Hint, Numeric, PriceNote, Source, TitleRow, usePlanner } from './shared'
import { usePrices } from './usePrices'
import { StagePicker, UtilityLinks, UtilityPicker, utilityPrice, utilityQuotes } from './UtilityControls'

type Slot = keyof typeof tackNames
type Layout = { parts: Partial<Record<Slot, VehiclePart>>; base: VehicleBonus }
const amount = (stat: VehicleStat, n: number, sign = false) =>
  (sign && n > 0 ? '+' : '') + n.toLocaleString('en-US', { maximumFractionDigits: 2 }) + vehicleUnit(stat)
function describe(bonus: VehicleBonus) {
  return vehicleKeys
    .flatMap((k) => (bonus[k] === undefined ? [] : [vehicleLabels[k] + ' ' + amount(k, bonus[k]!, true)]))
    .join(' · ')
}
function BonusEditor({
  name,
  fields,
  values,
  change,
  source,
  base = false,
}: {
  name: string
  fields: VehicleStat[]
  values: VehicleBonus
  change: (values: VehicleBonus) => void
  source?: VehicleBonus
  base?: boolean
}) {
  const remaining = fields.filter((k) => values[k] === undefined)
  return (
    <Collapsible.Root className="gear-tight gear-vehicle-editor">
      <Collapsible.Trigger asChild>
        <Button size="sm" variant="ghost">
          {name} · {Object.keys(values).length} entries <ChevronDown size={14} />
        </Button>
      </Collapsible.Trigger>
      <Collapsible.Content className="gear-tight">
        {fields
          .filter((k) => values[k] !== undefined)
          .map((k) => (
            <div key={k} className="gear-pair">
              <Numeric
                label={vehicleLabels[k] + (vehicleUnit(k) ? ' (' + vehicleUnit(k).trim() + ')' : '')}
                aria={name + ' ' + vehicleLabels[k]}
                value={values[k]!}
                min={base ? 0 : -1e7}
                max={1e7}
                step={0.01}
                onChange={(v) => change({ ...values, [k]: v })}
              />
              <Button
                size="icon"
                aria-label={'Remove ' + name + ' ' + vehicleLabels[k]}
                variant="ghost"
                onClick={() => {
                  const copy = { ...values }
                  delete copy[k]
                  change(copy)
                }}
              >
                <X size={15} />
              </Button>
            </div>
          ))}
        {remaining.length > 0 && (
          <Select
            aria-label={'Add stat to ' + name}
            value=""
            placeholder="Add a stat"
            options={remaining.map((k) => ({ value: k, label: vehicleLabels[k] }))}
            onChange={(v) => change({ ...values, [v]: source?.[v as VehicleStat] ?? 0 })}
          />
        )}
        {Object.keys(values).length > 0 && (
          <Button size="sm" onClick={() => change({})}>
            Clear entries
          </Button>
        )}
      </Collapsible.Content>
    </Collapsible.Root>
  )
}
function StatRows({ values, additions }: { values: VehicleBonus; additions?: VehicleBonus }) {
  return (
    <div className="gear-stat-rows">
      {vehicleKeys.map((k) =>
        values[k] === undefined ? null : (
          <div key={k}>
            <span>
              {vehicleLabels[k]}{' '}
              {additions?.[k] !== undefined && <small className="gear-positive">{amount(k, additions[k], true)}</small>}
            </span>
            <strong>{amount(k, values[k])}</strong>
          </div>
        ),
      )}
    </div>
  )
}
function Presets({ hull, apply }: { hull?: Hull; apply: (parts: Layout['parts']) => void }) {
  const [name, choose] = useState(hull ? "Falasi's" : 'Earth')
  const [stage, enhance] = useState(10)
  const sets = hull ? ["Falasi's", "Chiro's"] : horseSets
  return (
    <div className="gear-tight">
      <h3>Equip a full set</h3>
      <div className="gear-utility-pickers">
        <Select
          aria-label="Equipment set"
          value={name}
          onChange={choose}
          options={sets.map((n) => ({
            value: n,
            label: ['Earth', 'Sea', 'Wind'].includes(n) ? 'Krogdalo · ' + n : n,
          }))}
        />
        <StagePicker label="Set enhancement" value={stage} onChange={enhance} />
      </div>
      <Button size="sm" variant="primary" onClick={() => apply(equipSet(name, stage, hull))}>
        Equip all {hull ? 'four' : 'five'} parts
      </Button>
    </div>
  )
}

export default function VehiclePage({ ship }: { ship: boolean }) {
  const { b, change } = usePlanner()
  const fleet = b.ship ?? emptyShip
  const hull = ship ? fleet.hull : undefined
  const layout: Layout = hull ? (fleet.layouts[hull] ?? emptyLayout) : (b.horse ?? emptyHorse)
  const save = (edit: Partial<Layout>, message?: string) => {
    const next = { ...layout, ...edit }
    if (hull) change({ ship: { ...fleet, layouts: { ...fleet.layouts, [hull]: next } } }, message)
    else change({ horse: next }, message)
  }
  const update = (slot: Slot, part?: VehiclePart) => {
    const parts = { ...layout.parts }
    if (part) parts[slot] = part
    else delete parts[slot]
    save({ parts })
  }
  const slots = ship ? shipSlots : horseSlots
  const fields = ship ? shipStats : horseStats
  const pieces = Object.values(layout.parts)
  const summary = equipmentTotals(layout, hull)
  const prices = usePrices(utilityQuotes(pieces))
  const quotes = pieces
    .map((p) => utilityPrice(p, prices.book))
    .flatMap((p) => (p.price === undefined ? [] : [p.price]))
  const total = quotes.reduce((sum, n) => sum + n, 0)
  const carrack = ship && hull !== 'Sailboat' && hull !== 'Frigate'
  const hasBase = Object.keys(layout.base).length > 0
  return (
    <div className="stack">
      <UtilityLinks active={ship ? 'ship' : 'horse'} />
      <div className="gear-layout">
        <aside className="stack">
          <section className="panel gear-block">
            <TitleRow
              right={
                <small className="muted">
                  {summary.count} / {slots.length} equipped
                </small>
              }
            >
              {ship ? 'Ship loadout' : 'Horse loadout'}
            </TitleRow>
            {hull && (
              <>
                <Select
                  label="Hull"
                  value={hull}
                  onChange={(h) => change({ ship: { ...fleet, hull: h as Hull } })}
                  options={hulls.map((h) => ({ value: h, label: hullName(h) }))}
                />
                <small className="muted">Each hull keeps its own fittings and base stats in this build.</small>
              </>
            )}
            {(!ship || carrack) && <Presets hull={hull} apply={(parts) => save({ parts }, 'Set equipped')} />}
            <small className="muted">
              Changing a part or stage replaces its manual entries. Undo restores the previous loadout.
            </small>
            <Button size="sm" disabled={!summary.count} onClick={() => save({ parts: {} }, 'Equipment cleared')}>
              Unequip all parts
            </Button>
            <hr />
            <div className="gear-stat-rows">
              <div>
                <span>Regional quotes</span>
                <strong>
                  {quotes.length} / {summary.count}
                </strong>
              </div>
              <div>
                <span>{quotes.length === summary.count ? 'Market value' : 'Priced parts only'}</span>
                <strong>{quotes.length ? silver(total) : '—'}</strong>
              </div>
            </div>
            <PriceNote prices={prices} />
          </section>
          <section className="panel gear-block">
            <TitleRow>{hasBase ? 'Base plus bonuses' : 'Equipment bonuses'}</TitleRow>
            {Object.keys(summary.combined).length ? (
              <StatRows values={summary.combined} additions={hasBase ? summary.bonuses : undefined} />
            ) : (
              <small className="muted">Equip a part with known bonuses or enter the values from its tooltip.</small>
            )}
            {(summary.missing > 0 || summary.manual > 0) && (
              <small className="muted">
                {summary.missing} without published or entered values · {summary.manual} with manual entries
              </small>
            )}
            <BonusEditor
              base
              name={ship ? 'Base ship stats' : 'Base horse stats'}
              fields={fields}
              values={layout.base}
              change={(base) => save({ base })}
            />
            <small className="muted">
              Enter unequipped stats to add them to the bonuses. These figures stay separate from character AP and DP.
            </small>
          </section>
          {summary.complete && (
            <section className="panel gear-block">
              <TitleRow>Full +10 Falasi reference</TitleRow>
              <small className="muted">
                Pearl Abyss also lists the entire +10 set. This reference includes other effects. It is separate from
                the individual specialization bonuses above and ignores manual entries.
              </small>
              <StatRows values={summary.complete} />
              <Source id={265}>Complete +10 table</Source>
            </section>
          )}
        </aside>
        <section className="panel gear-block">
          <TitleRow right={<Source id={ship ? 265 : 72}>{ship ? 'Ship Upgrading' : 'Training'}</Source>}>
            {hull ? hullName(hull) : 'Horse equipment'}
          </TitleRow>
          <small className="muted">
            {ship
              ? 'Falasi parts include the published specialization values at every stage. For other gear, enter the item tooltip bonuses.'
              : 'Published values cover selected base and +10 parts only. Intermediate stages and unlisted sets use manual bonuses.'}{' '}
            Manual values replace the matching stat for that part.
          </small>
          {slots.map((slot) => {
            const p = layout.parts[slot]
            const known = p && vehicleBonus(p.id, p.level)
            const bonuses = { ...known, ...p?.manual }
            const label = tackNames[slot]
            return (
              <div className="gear-utility-row" key={slot}>
                <UtilityPicker
                  title={label}
                  group={groupFor(slot, hull)}
                  part={p}
                  book={prices.book}
                  loading={prices.loading}
                  onPick={(part) => update(slot, part)}
                />
                {p && (
                  <>
                    <div className="gear-vehicle-effect">
                      {describe(bonuses) || 'Enter tooltip values for this stage.'}
                    </div>
                    <BonusEditor
                      key={p.id + ':' + p.level}
                      name={label + ' bonuses'}
                      fields={fields}
                      source={known}
                      values={p.manual ?? {}}
                      change={(manual) => update(slot, { ...p, manual })}
                    />
                  </>
                )}
              </div>
            )
          })}
          {ship ? (
            <Hint>
              {carrack
                ? 'Chiro’s blue gear uses Tidal Black Stones. Falasi’s yellow gear uses Sunset Tidal Black Stones.'
                : 'The guide covers different equipment paths for Sailboats and Frigates. Confirm the item and upgrade material on your vessel.'}
            </Hint>
          ) : (
            <>
              <h3>Krogdalo set skills</h3>
              {summary.effects.length > 0 ? (
                summary.effects.map((e) => (
                  <div key={e.tier} className="gear-vehicle-effect">
                    <b className="gear-highlight">{e.tier} parts</b> · {e.description}
                  </div>
                ))
              ) : (
                <small className="muted">
                  Equip three, four or five matching Earth, Wind or Sea pieces to see the conditional skill effects.
                </small>
              )}
              <Hint>
                Stirrups enable mounted combat. Sprint requires a saddle and Charge requires a champron. Check the
                horse’s learned skills in game. <Source id={41}>Mounts</Source>
              </Hint>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
