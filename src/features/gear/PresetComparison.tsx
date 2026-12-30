import { Fragment, useState } from 'react'
import { ArrowLeftRight } from 'lucide-react'
import { Button, Modal, Select, Switch } from '@/components/ui'
import { silver } from '@/lib/format'
import type { Build } from './build'
import { buffById, buffLabel, buffQuote, type PriceMap } from './consumables'
import { crystalById, crystalRarity } from './crystals'
import { BuffIcon, CrystalIcon } from './LoadoutIcons'
import { BuffPreview, CrystalPreview } from './LoadoutPreview'
import type { LoadoutEntry } from './loadoutPresets'
import { comparePresets, type PricedPreset, type PresetItem } from './presetDifferences'
import { formatStat } from './railModel'
import { Tip } from './shared'
import './loadouts/compare.css'

const compact = (n: number) => silver(n, true).replace(/([KMBT])$/, ' $1')
const statCount = (n: number) => (n === 0 ? 'no stats' : n === 1 ? '1 stat' : n + ' stats')
type Props = {
  kind: PricedPreset
  entries: LoadoutEntry[]
  initial: [string, string]
  current: string
  target: Build
  quotes: PriceMap
  loading?: boolean
  close: () => void
}
type Side = ReturnType<typeof comparePresets>['a']

export function PresetComparison({ kind, entries, initial, current, target, quotes, loading = false, close }: Props) {
  const [[first, second], select] = useState(initial)
  const [differences, filter] = useState(true)
  const left = entries.find((e) => e.id === first) ?? entries[0]
  const right = entries.find((e) => e.id === second && e !== left) ?? entries.find((e) => e !== left)
  if (!left || !right) return null
  const result = comparePresets(kind, left.build, right.build, target, quotes)
  const { a, b, cost, higher, lower, equal, shared } = result
  const costLabel = kind === 'crystals' ? 'Silver cost' : 'Hourly cost'
  const missing = a.missing + b.missing
  const pending = loading && missing > 0
  const allItems = [...a.items, ...b.items]
  const planned = allItems.some((row) => row.inactive)
  const reference = kind === 'crystals' && allItems.some((row) => row.id < 0 && quotes[row.id] !== undefined)
  const groupRows = result.groups
    .map((group) => ({ ...group, rows: group.rows.filter((row) => !differences || row.diff) }))
    .filter((g) => g.rows.length)
  const changeItems = result.first.length + result.second.length
  const costText = (s: Side) =>
    pending && s.missing ? '…' : s.missing && !s.cost ? '—' : compact(s.cost) + (s.missing ? '*' : '')
  function itemIcon(row: PresetItem, side: Side, build: Build, size: number, named = false) {
    const { id, count, inactive } = row
    const gem = kind === 'crystals' ? crystalById.get(id) : undefined
    const buff = kind === 'consumables' ? buffById.get(id) : undefined
    const name = gem?.name ?? (buff ? buffLabel(buff) : '')
    const grade = gem ? crystalRarity(id) : (buff?.rarity ?? 1)
    const card = gem ? (
      <CrystalPreview
        item={gem}
        active={side.ids}
        reason={inactive ? 'Planned in a locked socket' : undefined}
        price={quotes[id]}
      />
    ) : buff ? (
      <BuffPreview
        item={buff}
        duration={build.session.durations[id] ?? buff.minutes}
        {...buffQuote(buff, quotes, target.session.prices)}
      />
    ) : (
      name
    )
    return (
      <Tip key={id + (inactive ? '-locked' : '')} item text={card}>
        <span
          className={'gl-cmp-icon gl-rarity-' + grade}
          data-inactive={!!inactive}
          data-named={named}
          tabIndex={0}
          aria-label={name + ' ×' + count + (inactive ? ' · Inactive' : '')}
        >
          {gem ? <CrystalIcon item={gem} size={size} /> : buff ? <BuffIcon item={buff} size={size} /> : null}
          {named ? (
            <>
              <span>{name}</span>
              <small>×{count}</small>
            </>
          ) : (
            count > 1 && <b>{count}</b>
          )}
        </span>
      </Tip>
    )
  }
  function card(entry: LoadoutEntry, other: LoadoutEntry, side: Side, isLeft: boolean) {
    const label = isLeft ? (entry.id === current ? 'Current' : 'Preset') : 'Compare with'
    return (
      <div className="gl-cmp-card">
        <div className="gl-between">
          <span className="gl-cmp-label">{label}</span>
          <b title={pending && side.missing ? 'Loading market prices' : silver(side.cost) + ' silver'}>
            {costText(side)}
          </b>
        </div>
        <Select
          aria-label={isLeft ? 'Left preset' : 'Right preset'}
          value={entry.id}
          options={entries.filter((e) => e.id !== other.id).map((e) => ({ label: e.build.name, value: e.id }))}
          onChange={(v) => select(isLeft ? [v, other.id] : [other.id, v])}
        />
        <div className="gl-cmp-icons">
          {side.items.length ? (
            side.items.map((row) => itemIcon(row, side, entry.build, 32))
          ) : (
            <small>No {kind === 'crystals' ? 'Crystals' : 'Consumables'}</small>
          )}
        </div>
      </div>
    )
  }
  const advantage = (entry: LoadoutEntry, count: number) => (
    <div title="Number of higher numeric values. Lower times can be preferable.">
      <span>{entry.build.name} is better in</span>
      <strong>{statCount(count)}</strong>
    </div>
  )
  const only = (entry: LoadoutEntry, side: Side, rows: PresetItem[]) => (
    <div>
      <h4 className="gl-cmp-label" title={entry.build.name}>
        Only in {entry.build.name}
      </h4>
      {rows.length ? rows.map((row) => itemIcon(row, side, entry.build, 22, true)) : <small>—</small>}
    </div>
  )
  const money = (n: number) => (n === 0 ? '' : n > 0 ? 'negative' : 'positive')
  return (
    <Modal open onOpenChange={(v) => !v && close()} title="Compare Presets" className="gl-compare">
      <div className="gl-cmp-body">
        <div className="gl-cmp-choice">
          {card(left, right, a, true)}
          <Button size="icon" aria-label="Swap" onClick={() => select([right.id, left.id])}>
            <ArrowLeftRight size={16} />
          </Button>
          {card(right, left, b, false)}
        </div>
        <div className="gl-cmp-totals">
          <div>
            <span>{costLabel}</span>
            <strong data-tone={pending ? '' : money(cost)} aria-busy={pending}>
              {pending
                ? '…'
                : cost
                  ? compact(Math.abs(cost)) + (cost < 0 ? ' cheaper' : ' more expensive') + (missing ? '*' : '')
                  : '—'}
            </strong>
          </div>
          {advantage(left, higher)}
          {advantage(right, lower)}
        </div>
        {(planned || reference || missing > 0) && (
          <small className="gl-cmp-note">
            {planned && 'Totals include dimmed crystals in locked slots. '}
            {reference && 'Includes EU reference prices from December 2026. '}
            {pending ? 'Loading market prices…' : missing > 0 && '* Only known prices are included.'}
          </small>
        )}
        <div className="gl-between gl-cmp-tools">
          <Switch label="Differences only" checked={differences} onChange={filter} />
          <small aria-live="polite">
            {differences && equal
              ? equal + ' equal ' + (equal > 1 ? 'stats' : 'stat') + ' hidden'
              : statCount(higher + lower + equal)}
          </small>
        </div>
        <div className="gl-cmp-table" tabIndex={0}>
          <table aria-label="Preset stats">
            <thead>
              <tr>
                <th>Stats</th>
                <th title={left.build.name}>{left.build.name}</th>
                <th aria-label="Difference">±</th>
                <th title={right.build.name}>{right.build.name}</th>
              </tr>
            </thead>
            <tbody>
              <tr className="gl-cmp-cost">
                <th scope="row">{costLabel}</th>
                <td data-best={!pending && cost <= 0}>{costText(a)}</td>
                <td>
                  <span data-tone={pending ? '' : money(cost)}>
                    {pending ? '…' : !cost ? '=' : (cost > 0 ? '+' : '') + compact(cost)}
                  </span>
                </td>
                <td data-best={!pending && cost >= 0}>{costText(b)}</td>
              </tr>
              {groupRows.map(({ name, rows }) => (
                <Fragment key={name}>
                  <tr className="gl-cmp-group">
                    <th colSpan={4}>{name}</th>
                  </tr>
                  {rows.map(({ key, label, value, prior, unit, diff }) => (
                    <tr key={key}>
                      <th scope="row" title={label}>
                        {label}
                      </th>
                      <td data-best={diff >= 0}>{formatStat(value, unit)}</td>
                      <td>
                        <span data-tone={diff > 0 ? 'positive' : diff < 0 ? 'negative' : ''}>
                          {!diff ? '=' : (diff > 0 ? '+' : '') + formatStat(diff, unit)}
                        </span>
                      </td>
                      <td data-best={diff <= 0}>{formatStat(prior, unit)}</td>
                    </tr>
                  ))}
                </Fragment>
              ))}
              {!groupRows.length && (
                <tr>
                  <td className="gl-cmp-nothing" colSpan={4}>
                    {equal ? 'No differences' : 'No stats'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <section className="gl-cmp-changes">
          <div className="gl-between">
            <h3>Changes</h3>
            <span>{changeItems}</span>
          </div>
          <div className="gl-cmp-exclusive">
            {only(left, a, result.first)}
            {only(right, b, result.second)}
          </div>
          {shared.length > 0 && (
            <div className="gl-cmp-common">In both {shared.map((row) => itemIcon(row, a, left.build, 22))}</div>
          )}
        </section>
      </div>
    </Modal>
  )
}
