import { useState } from 'react'
import { Archive, CalendarClock, Clock3, Copy, FlaskConical, ShoppingBag, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Empty, Input, Modal, Select, Switch, Tabs } from '@/components/ui'
import { silver } from '@/lib/format'
import {
  buffLabel,
  buffUses,
  buffValuationNote,
  doseTimes,
  durationLabel,
  elapsedLabel,
  foodPresets,
  foodStacking,
  pendingBuffPrices,
  selectBuff,
  shopping,
  type Buff,
  type PriceMap,
  type SessionPlan,
} from './consumables'
import { BuffIcon } from './LoadoutIcons'
import { LoadoutTotals } from './LoadoutPanel'
import { BuffCatalog, ConsumableEditor, ConsumablePresets, useBuffPrices } from './ConsumableCatalog'
import { Hint, Numeric, PriceInput, PriceNote, Source, TitleRow, usePlanner } from './shared'
export { ConsumableEditor }
export function ConsumablePanel() {
  return <ConsumablePresets />
}
const display = (n?: number) => (n === undefined ? '—' : silver(n, true))
export default function ConsumablesPage() {
  const { b, library, change, open } = usePlanner()
  const { session: plan } = b
  const [tab, setTab] = useState('catalog')
  const [scheduleLimit, setScheduleLimit] = useState(100)
  const [confirm, setConfirm] = useState(false)
  const prices = useBuffPrices()
  const { rows, hourly, total, buy, missing } = shopping(plan, prices.book.prices)
  const pending = pendingBuffPrices(rows, prices.loading)
  const knownBuy = rows.length && rows.every((r) => r.buy === undefined) ? undefined : buy
  const schedule = new Map<number, Buff[]>()
  if (tab === 'timing')
    for (const row of rows)
      for (const minute of doseTimes(plan.minutes, row.duration))
        schedule.set(minute, [...(schedule.get(minute) ?? []), row.item])
  const update = (patch: Partial<SessionPlan>) => change({ session: { ...plan, ...patch } })
  const override = (key: 'inventory' | 'prices' | 'durations', id: number, value?: number) => {
    const next: PriceMap = { ...plan[key] }
    if (value === undefined) delete next[id]
    else next[id] = value
    update({ [key]: next })
  }
  const toggle = (id: number) => update({ ids: selectBuff(plan.ids, id) })
  const copy = async () => {
    try {
      const lines = rows.map(
        (r) =>
          r.need +
          ' × ' +
          buffLabel(r.item) +
          (r.buy !== undefined ? ' · ' + silver(r.buy) + ' silver' : ' · unpriced'),
      )
      await navigator.clipboard.writeText(
        [
          b.name + ' · ' + plan.minutes + ' min · ' + prices.region,
          ...lines,
          knownBuy === undefined ? 'Cost unavailable' : 'Known cost · ' + silver(knownBuy) + ' silver',
        ].join('\n'),
      )
      toast.success('Shopping list copied')
    } catch {
      toast.error('Copy is unavailable in this browser.')
    }
  }
  const selectedPrice = rows.length && missing === rows.length ? undefined : total
  return (
    <div className="gear-layout gear-layout-food">
      <aside className="stack">
        <section className="panel gear-block">
          <TitleRow
            right={<Switch label="Apply buffs" checked={b.buffsOn} onChange={(buffsOn) => change({ buffsOn })} />}
          >
            Session
          </TitleRow>
          <ConsumablePresets toolbar />
          <div className="gear-fields">
            <Numeric
              label="Minutes"
              value={plan.minutes}
              onChange={(minutes) => update({ minutes })}
              min={1}
              max={1440}
            />
            <Select
              label="Quick preset"
              value=""
              placeholder="Choose preset"
              options={foodPresets.map((o, i) => ({ label: o.name, value: String(i) }))}
              onChange={(v) => update({ ids: foodPresets[+v].ids })}
            />
          </div>
          <div className="gear-combat-totals">
            <div>
              <span>Session cost</span>
              <strong aria-busy={pending}>{pending ? '…' : display(selectedPrice)}</strong>
            </div>
            <div>
              <span>Silver / hour</span>
              <strong aria-busy={pending}>
                {pending ? '…' : display(selectedPrice === undefined ? undefined : hourly)}
              </strong>
            </div>
          </div>
          <div className="gear-between">
            <small className="muted">To buy after inventory</small>
            <b aria-busy={pending}>{pending ? '…' : display(knownBuy)} silver</b>
          </div>
          {!pending && missing > 0 && (
            <Hint>
              {missing} of {rows.length} items lack prices. Set a value in the shopping list or leave them out of
              totals.
            </Hint>
          )}
          {rows.filter((r) => r.item.section === 'Food').length > 1 && <Hint>{foodStacking}</Hint>}
          <PriceNote prices={prices} />
          <div className="gear-between">
            <h3>Selected · {rows.length}</h3>
            <Button size="sm" variant="ghost" disabled={!rows.length} onClick={() => setConfirm(true)}>
              Clear all
            </Button>
          </div>
          {rows.length ? (
            rows.map((r) => (
              <div className="gear-item-line" key={r.item.id}>
                <BuffIcon item={r.item} size={38} />
                <div>
                  <h4>{buffLabel(r.item)}</h4>
                  <small className="muted">
                    {r.applications} × {durationLabel(r.duration)} · {display(r.total)}
                  </small>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={'Remove ' + buffLabel(r.item)}
                  onClick={() => toggle(r.item.id)}
                >
                  <X size={15} />
                </Button>
              </div>
            ))
          ) : (
            <Hint>Choose a preset or pick buffs from the catalog.</Hint>
          )}
          {library.builds.length > 1 && (
            <Button size="sm" onClick={() => open('apply')}>
              <Archive size={15} />
              Load preset from build
            </Button>
          )}
        </section>
        {rows.length > 0 && (
          <section className="panel gear-block">
            <h3>{b.buffsOn ? 'Active bonuses' : 'Planned bonuses · off'}</h3>
            <LoadoutTotals kind="consumables" />
          </section>
        )}
      </aside>
      <section className="panel gear-block">
        <Tabs
          value={tab}
          onChange={setTab}
          aria-label="Session plan"
          options={[
            {
              value: 'catalog',
              label: (
                <>
                  <FlaskConical size={15} />
                  Buffs
                </>
              ),
            },
            {
              value: 'shopping',
              label: (
                <>
                  <ShoppingBag size={15} />
                  Shopping list
                </>
              ),
            },
            {
              value: 'timing',
              label: (
                <>
                  <CalendarClock size={15} />
                  Refresh times
                </>
              ),
            },
          ]}
        />
        {tab === 'catalog' ? (
          <>
            <small className="muted">
              A Cron Meal replaces regular food. A draught replaces elixirs. Totals include all selected effects, even
              when the game limits stacking.
            </small>
            <BuffCatalog quotes={prices.book.prices} />
          </>
        ) : !rows.length ? (
          <Empty title="No buffs selected" description="Add an item before planning your session.">
            <Button onClick={() => setTab('catalog')}>Choose buffs</Button>
          </Empty>
        ) : tab === 'shopping' ? (
          <>
            <TitleRow
              right={
                <Button size="sm" onClick={copy} disabled={pending}>
                  <Copy size={15} />
                  Copy list
                </Button>
              }
            >
              Shopping list
            </TitleRow>
            <small className="muted">
              Session cost counts purchases. Each furnishing can cover multiple uses. Enter your unit price to override
              a quote. Enter whole minutes to change the duration, or clear either field to restore its default. Items
              with no duration are counted once and have no recurring hourly cost.
            </small>
            <div className="gear-shopping">
              {rows.map((r) => (
                <div key={r.item.id} className="gear-shopping-row">
                  <div className="gear-item-line">
                    <BuffIcon item={r.item} size={38} />
                    <div>
                      <h4>{buffLabel(r.item)}</h4>
                      <small className="muted">
                        {r.count} required · {r.need} to buy · {r.source}
                        {buffUses(r.item) > 1 && ' · ' + r.applications + ' uses'}
                        {buffValuationNote(r.item) && ' · ' + buffValuationNote(r.item)}
                      </small>
                    </div>
                    <b>{display(r.buy)}</b>
                  </div>
                  <div className="gear-fields gear-fields-three">
                    <Input
                      label="Minutes per use"
                      aria-label={buffLabel(r.item) + ' minutes per use'}
                      type="number"
                      min={1}
                      max={1440}
                      step={1}
                      placeholder={durationLabel(r.item.minutes)}
                      title="Clear to restore the default duration"
                      value={plan.durations[r.item.id] ?? ''}
                      onChange={(e) =>
                        override(
                          'durations',
                          r.item.id,
                          e.target.value === ''
                            ? undefined
                            : Math.min(1440, Math.max(1, Math.round(Number(e.target.value)))),
                        )
                      }
                    />
                    <Numeric
                      label="On hand"
                      aria={buffLabel(r.item) + ' on hand'}
                      value={r.inventory}
                      onChange={(n) => override('inventory', r.item.id, n)}
                    />
                    <label className="ui-field">
                      <span>Unit silver</span>
                      <PriceInput
                        label={buffLabel(r.item) + ' price'}
                        placeholder={r.price === undefined ? 'Set price' : silver(r.price)}
                        value={plan.prices[r.item.id]}
                        max={1e11}
                        onChange={(v) => override('prices', r.item.id, v)}
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <TitleRow>Refresh schedule</TitleRow>
            <small className="muted">
              Elapsed time from session start. Buffs are refreshed immediately at expiry until the session ends.
            </small>
            <div className="gear-schedule">
              {Array.from(schedule)
                .sort(([a], [b]) => a - b)
                .slice(0, scheduleLimit)
                .map(([m, items]) => (
                  <div key={m} className="gear-schedule-row">
                    <b>
                      <Clock3 size={15} /> {elapsedLabel(m)}
                    </b>
                    <div>{items.map(buffLabel).join(' · ')}</div>
                  </div>
                ))}
              {schedule.size > scheduleLimit && (
                <Button size="sm" onClick={() => setScheduleLimit(scheduleLimit + 100)}>
                  Show more times ({schedule.size - scheduleLimit} left)
                </Button>
              )}
            </div>
          </>
        )}
        <small className="muted">
          Selected tooltip effects only. Check current bundles and stacking in game.{' '}
          <Source id={261}>Combat buffs</Source>
        </small>
      </section>
      <Modal
        open={confirm}
        onOpenChange={setConfirm}
        title="Clear selected buffs?"
        description="Your inventory and price overrides will be kept."
      >
        <div className="gear-actions">
          <Button onClick={() => setConfirm(false)}>Cancel</Button>
          <Button
            variant="danger"
            onClick={() => {
              update({ ids: [] })
              setConfirm(false)
            }}
          >
            Clear buffs
          </Button>
        </div>
      </Modal>
    </div>
  )
}
