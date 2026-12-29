import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Check, FlaskConical, Plus, Square, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Check as Checkbox, Input, Modal, Select } from '@/components/ui'
import { useSaved } from '@/lib/state'
import { countdown, silver } from '@/lib/format'
import {BuffIcon} from '@/features/gear/LoadoutIcons'
import { buffs, buffById,buffLabel, type SessionPlan } from '@/features/gear/consumables'
import type { Listing } from '@/features/market/model'
import { uptimeText, gaugeText, type Observation } from './uptime'
import { type Draft } from './loot'
import { supplyChoice, supplyTime, supplyCost, supplies, type Supply } from './supplies'
import { z } from 'zod'

const materials = z.record(z.string(), z.int().nonnegative().max(1e12))
const buildPrices = z.object({
  active: z.string(),
  builds: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      session: z.object({
        ids: z.array(z.int()),
        prices: materials,
        durations: materials,
        inventory: materials,
        minutes: z.int(),
      }),
    }),
  ),
})
const choices = buffs
  .map((b) => ({ label: buffLabel(b), value: String(b.id) }))
  .sort((a, b) => a.label.localeCompare(b.label))
type Option = { row: Supply; source: string; include: boolean }
const int = (n: string, min: number, max: number) => Math.max(min, Math.min(max, Math.floor(Number(n) || 0)))
type Props = {
  draft: Draft
  patch: (changes: Partial<Draft>) => void
  seconds: number
  manual: boolean
  prices: Map<number, Listing>
}
export function Supplies({ draft, patch, seconds, manual, prices }: Props) {
  const [library] = useSaved<unknown>('gear.builds.v1', null)
  const build = useMemo(() => {
    const value = buildPrices.safeParse(library)
    if (value.success) return value.data.builds.find((b) => b.id === value.data.active)
  }, [library])
  const plan: SessionPlan | undefined = build?.session
  const active = draft.supplies ?? []
  const space=Math.max(0,Math.min(24-active.length,80-draft.loot.length-active.length))
  const [selection, select] = useState<Option[]>([])
  const [batch, setBatch] = useState(false)
  const [reading, link] = useState<Observation>()
  const readings = draft.observations ?? []
  const make = (id: number, sample?: Observation): Option => {
    const { row, source } = supplyChoice(id, plan, prices, sample?.active ?? (manual ? seconds : 0))
    return { row, source, include: true }
  }
  const chosen = selection.filter((r) => r.include).map((r) => r.row)
  function open(preset: boolean, sample?: Observation) {
    setBatch(preset)
    link(sample)
    const items=preset ? plan!.ids.filter((id) => buffById.has(id)).map((id) => make(id)) : [make(9692, sample)]
    select(items.map((item,i)=>({...item,include:i<space})))
  }
  function edit(index: number, change: Partial<Supply>) {
    select(
      selection.map((r, i) =>
        i === index
          ? { ...r, row: { ...r.row, ...change }, source: change.price !== undefined ? 'Manual price' : r.source }
          : r,
      ),
    )
  }
  function track() {
    if (
      reading &&
      (!readings.some((r) => r.id === reading.id && r.active === reading.active) ||
        active.some((r) => r.observation === reading.id))
    ) {
      toast.warning('The reading changed. Reopen it before adding a cost.')
      select([])
      return
    }
    const updated = supplies.safeParse([
      ...active,
      ...chosen.map((r) =>
        reading
          ? { ...r, start: 0, used: reading.active, observation: reading.id }
          : { ...r, start: manual ? 0 : seconds },
      ),
    ])
    if (!updated.success || updated.data.length + draft.loot.length > 80 || supplyCost(updated.data) > 1e14) {
      toast.warning('Use up to 24 buff entries and 80 item lines in total. Check the duration and costs.')
      return
    }
    patch({ supplies: updated.data })
    select([])
    toast.success(chosen.length === 1 ? 'Buff recorded' : chosen.length + ' buffs recorded')
  }
  return (
    <section className="cr-supplies panel">
      <header className="cr-block-head">
        <h2>
          <FlaskConical size={18} />
          Consumables {active.length > 0 && <span>{silver(supplyCost(active))} silver</span>}
        </h2>
        <div className="row">
          {plan?.ids.length ? (
            <Button onClick={() => open(true)} title={build?.name}>
              Use planned buffs
            </Button>
          ) : (
            <Link to="/consumable-planner/user" className="cc-more-link">
              Planner
              <ArrowUpRight size={14} />
            </Link>
          )}
          <Button onClick={() => open(false)}>
            <Plus size={16} />
            Track buff
          </Button>
        </div>
      </header>
      {readings.map((row) => {
        const linked = active.some((s) => s.observation === row.id)
        return (
          <div key={row.id} className="cr-use cr-observed">
            <div>
              <strong>{row.name}</strong>
              <small>Estimated · {uptimeText(row)}</small>
              {row.kind === 'gauge' && <small>{gaugeText(row)}</small>}
            </div>
            {row.kind === 'buff' && !linked && (
              <Button size="sm" onClick={() => open(false, row)}>
                Track cost
              </Button>
            )}
            {linked && <small>Cost recorded</small>}
            <Button
              size="icon"
              variant="ghost"
              aria-label={'Remove reading for ' + row.name}
              title={linked ? 'Remove the linked cost first' : 'Remove reading'}
              disabled={linked}
              onClick={() => patch({ observations: readings.filter((r) => r.id !== row.id) })}
            >
              <Trash2 size={15} />
            </Button>
          </div>
        )
      })}
      {active.map((row, i) => {
        const item = buffById.get(row.id)!
        const time = supplyTime(row, seconds)
        return (
          <div key={i} className="cr-use">
            <BuffIcon item={item} size={31}/>
            <div>
              <strong>{buffLabel(item)}</strong>
              <small>
                {row.quantity} × {silver(row.price)} silver
              </small>
            </div>
            <span>
              {!row.minutes?'Untimed':row.observation
                ? 'Recorded'
                : time.remaining
                  ? countdown(time.remaining * 1000, false)
                  : time.stopped
                    ? 'Stopped'
                    : 'Expired'}
              {!!row.minutes&&<small>{countdown(time.used * 1000, false)} used</small>}
            </span>
            <b>{silver(row.quantity * row.price)}</b>
            <Button
              size="icon"
              aria-label={'Stop ' + buffLabel(item)}
              title="Stop counting buff time"
              disabled={!time.remaining}
              onClick={() =>
                patch({ supplies: active.map((r, index) => (index === i ? { ...r, used: time.used } : r)) })
              }
            >
              <Square size={13} />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label={'Remove ' + buffLabel(item)}
              title="Remove this cost"
              onClick={() => patch({ supplies: active.filter((_, index) => index !== i) })}
            >
              <Trash2 size={15} />
            </Button>
          </div>
        )
      })}
      <Modal
        open={!!selection.length}
        onOpenChange={(v) => {
          if (!v) select([])
        }}
        className="cr-supply-modal"
        title={reading ? 'Record a buff cost' : batch ? 'Track planned buffs' : 'Track a buff'}
        description={
          batch
            ? 'Review the consumables from “' + build?.name + '”. Include only doses used this session.'
            : 'Record doses used and the price per dose. The journal deducts these purchases from your earnings.'
        }
      >
        <div className="stack">
          {reading && (
            <p className="cc-note">
              Matched {reading.name} for {countdown(reading.active * 1000, false)}. Choose the consumed item, even if
              several share its icon. Verify doses and price. The reading itself has no cost.
            </p>
          )}
          {!batch && selection[0] && (
            <Select
              label="Consumable"
              value={String(selection[0].row.id)}
              onChange={(value) => select([make(Number(value), reading)])}
              options={choices}
            />
          )}
          {selection.length>space&&<div className="row">
            <small className="muted">{chosen.length} of {space} available session entries selected.</small>
            <Button size="sm" onClick={()=>select(selection.map(item=>({...item,include:false})))}>Clear selection</Button>
          </div>}
          {selection.map(({ row, source, include }, i) => {
            const item = buffById.get(row.id)!
            return (
              <div key={i} className="cr-use-choice">
                <div className="row">
                  {batch && (
                    <Checkbox
                      aria-label={'Include ' + buffLabel(item)}
                      checked={include}
                      onChange={() =>
                        select(selection.map((r, index) => (index === i ? { ...r, include: !include } : r)))
                      }
                    />
                  )}
                  <BuffIcon item={item} size={30}/>
                  <strong>{buffLabel(item)}</strong>
                  <small className="muted">{source}</small>
                </div>
                <div>
                  <Input
                    label={item.minutes%1?'Seconds per dose':'Minutes per dose'}
                    value={item.minutes%1?Math.round(row.minutes*60):row.minutes}
                    onChange={(e)=>edit(i,{minutes:item.minutes%1?int(e.target.value,1,86400)/60:int(e.target.value,item.minutes?1:0,Math.max(item.minutes,1440))})}
                    type="number"
                    min={item.minutes?1:0}
                    max={item.minutes%1?86400:Math.max(item.minutes,1440)}
                    disabled={!include}
                  />
                  <Input
                    label="Doses"
                    value={row.quantity}
                    onChange={(e) => edit(i, { quantity: int(e.target.value, 1, 1000) })}
                    type="number"
                    min={1}
                    max={1000}
                    disabled={!include}
                  />
                  <Input
                    label="Silver per dose"
                    placeholder="0"
                    value={row.price || ''}
                    onChange={(e) => edit(i, { price: int(e.target.value, 0, 1e12) })}
                    type="number"
                    min={0}
                    max={1e12}
                    disabled={!include}
                  />
                </div>
              </div>
            )
          })}
          <p className="cc-note">
            {reading
              ? 'The suggested dose count uses the observed active time. The used duration is capped at the purchased duration.'
              : manual
                ? 'Doses count from the start of the manual session.'
                : 'The buff starts at the current timer reading.'}{' '}
            Doses run consecutively in game time played. Any unused time still counts towards the cost. Check for
            duplicate entries.
          </p>
          {reading && active.some((s) => s.id === chosen[0]?.id) && (
            <p className="cc-warning">This item is already in Consumables. Only add an additional purchase.</p>
          )}
          <div className="cc-form-row">
            <strong>{silver(supplyCost(chosen))} silver</strong>
            <Button variant="primary" disabled={!chosen.length||chosen.length>space} onClick={track}>
              <Check size={16} />
              Add to session
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  )
}
