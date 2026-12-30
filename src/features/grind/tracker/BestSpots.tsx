import Nav from '../Nav'
import { useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { FaCirclePlay, FaCircleQuestion, FaFilter } from 'react-icons/fa6'
import { PiCalendar } from 'react-icons/pi'
import { useGrind } from '../state'
import { Action, ItemArt, Tip } from './controls'
import { number } from './stats'
import { bestById, bestItems, bestZones, detailPath, evaluateSpot, tierLabel, type BestRow } from './best'
import { groups, filterBest, readFilters, sortBest, sortOptions, type SortKey } from './bestFilter'
import { BestFilterDialog, BestSearch, ResetFilters, badge } from './BestFilters'
import {
  DropControls,
  Guide,
  PersonalTrash,
  ReturnToList,
  Sortable,
  Sources,
  TierHelp,
  TierPicker,
  introId,
  useBenchmarks,
  type Benchmarks,
} from './BestControls'
import { WatchVideo } from './Video'
import BestDetail, { UnratedDetail } from './BestDetail'
import './best.css'

const date = (day: string) =>
  new Date(day).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric', day: 'numeric' })
function calendar(row: BestRow) {
  const { start, end } = row.zone
  return (
    <Tip
      text={
        <>
          {date(start)} – {date(end)}
        </>
      }
    >
      <span tabIndex={0} className="gt-best-calendar" aria-label={'From ' + date(start) + ' to ' + date(end)}>
        <PiCalendar />
      </span>
    </Tip>
  )
}
export function ArtPair({ row }: { row: BestRow }) {
  const { spot, tags } = row.zone
  const mob = groups.MobTypes.find((opt) => opt.id === tags.MobTypes[0])
  return (
    <>
      <td>
        <Tip text={spot.drops[0].name}>
          <img className="gt-best-icon" src={spot.icon} alt="" width={36} height={36} loading="lazy" />
        </Tip>
      </td>
      <td>
        {mob && (
          <Tip text={mob.name}>
            <img src={mob.image} alt={mob.name} width={28} height={28} loading="lazy" />
          </Tip>
        )}
      </td>
    </>
  )
}
function BestLine({ model: m, row: r, from }: { model: Benchmarks; row: BestRow; from: string }) {
  const z = r.zone
  const tier = m.settings.tier
  return (
    <tr>
      <ArtPair row={r} />
      <td>
        <div className="gt-best-title">
          <Link state={{ bestFrom: from }} to={detailPath(z, tier)}>
            {z.spot.name}
          </Link>
          <div>
            {z.tags.Specials.map((id) => {
              const flag = groups.Specials.find((v) => v.id === id)
              return (
                flag && (
                  <Tip key={id} text={flag.name}>
                    <img alt={flag.name} width={24} height={24} src={flag.image} loading="lazy" />
                  </Tip>
                )
              )
            })}
          </div>
          {z.reset && (
            <Tip text={'The sample restarts on ' + date(z.start)}>
              <small>
                Reset {Math.max(0, Math.floor((Date.UTC(2026, 11, 30) - Date.parse(z.start)) / 86400000))} days ago
              </small>
            </Tip>
          )}
        </div>
      </td>
      <td>
        <div className="gt-best-cc">
          {z.cc.length
            ? z.tags.CcEffects.map((id) => {
                const effect = groups.CcEffects.find((v) => v.id === id)
                return (
                  effect && (
                    <Tip key={id} text={effect.name}>
                      <img src={effect.image} width={28} height={28} alt={effect.name} loading="lazy" />
                    </Tip>
                  )
                )
              })
            : '–'}
        </div>
      </td>
      <td>{badge(z.category)}</td>
      <td>{badge(z.marni)}</td>
      <td>
        {number(z.spot.ap)} AP <span>|</span> {number(z.spot.dr)} DP
      </td>
      <td>
        <PersonalTrash row={r} model={m} />
      </td>
      <td>
        <b data-hours={r.hours >= 5000 ? 'high' : r.hours >= 1000 ? 'good' : r.hours >= 500 ? 'med' : 'low'}>
          {number(r.hours)}
        </b>
      </td>
      <td>{number(r.total)}</td>
      {tier !== 'average' && (
        <td>
          <div className="gt-tier-delta">
            {r.delta !== 0 && (
              <b>
                {r.delta > 0 ? '+' : ''}
                {r.delta}%
              </b>
            )}
            {r.source !== tier && (
              <Tip text={'This spot has no ' + tierLabel(tier) + ' target. Showing ' + tierLabel(r.source) + '.'}>
                <small>{tierLabel(r.source)}</small>
              </Tip>
            )}
          </div>
        </td>
      )}
      <td>{calendar(r)}</td>
    </tr>
  )
}

function BestList({ model: m, list }: { model: Benchmarks; list: BestRow[] }) {
  const [dialog, open] = useState<'filters' | 'help' | ''>('')
  const [video, play] = useState('')
  const { pathname, search } = useLocation()
  const { key, asc } = sortOptions(m.params)
  const filter = readFilters(m.params)
  const rows = sortBest(filterBest(list, filter), key, asc)
  function heading(name: string, column: SortKey) {
    return (
      <Sortable
        label={name}
        active={key === column}
        ascending={asc}
        sort={() => {
          const params = new URLSearchParams(m.params)
          params.set('sortBy', column)
          params.set('sortType', column !== key || !asc ? 'asc' : 'desc')
          m.set(params, { replace: true, preventScrollReset: true })
        }}
      />
    )
  }
  return (
    <section className="gt-page gt-best">
      <header>
        <div>
          <h1>Best Grind Spots</h1>
          <Action small onClick={() => open('help')}>
            <FaCircleQuestion />
            How this works
          </Action>
          <Action small onClick={() => play(introId)}>
            <FaCirclePlay />
            Watch video
          </Action>
        </div>
        <div>
          <TierPicker model={m} />
          <DropControls model={m} />
          <Action square aria-label="Filter" tone={filter.active ? 'blue' : undefined} onClick={() => open('filters')}>
            <FaFilter />
          </Action>
        </div>
      </header>
      <Nav active="spots" />
      <BestSearch model={m} filter={filter} />
      {rows.length ? (
        <div className="gt-best-wrap">
          <table className="gt-bench gt-best-list" data-tier={m.settings.tier}>
            <thead>
              <tr>
                <th aria-label="Trash item" />
                <th aria-label="Monster type" />
                {heading('Name', 'name')}
                <th>CC Effects</th>
                {heading('Category', 'category')}
                {heading('Marni Realm', 'marniRealm')}
                {heading('Max AP', 'cap')}
                <th>Trash/hr</th>
                {heading('Hours', 'totalMinutes')}
                {heading('Silver/hr', 'silverPerHour')}
                {m.settings.tier !== 'average' && <th>Tier</th>}
                <th aria-label="Date range" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <BestLine key={row.zone.id} model={m} row={row} from={pathname + search} />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="gt-best-empty">
          <p>No grind spots match these filters</p>
          <ResetFilters model={m} />
        </div>
      )}
      <Guide play={play} />
      <Sources model={m} />
      {dialog === 'filters' && <BestFilterDialog model={m} filter={filter} close={() => open('')} />}
      {dialog === 'help' && <TierHelp close={() => open('')} />}
      {video && <WatchVideo title="Best Grind Spots" id={video} close={() => play('')} />}
    </section>
  )
}

function BestItem({ id, model: m, list }: { id: string; model: Benchmarks; list: BestRow[] }) {
  const item = bestItems.find((v) => v.id === id)?.item
  const [{ key, asc }, order] = useState({ key: 'rate', asc: false })
  if (!item) return <Missing />
  const rows = list.flatMap((r) => {
    const line = r.list.find((l) => l.item.key === item.key)
    return line ? [{ r, rate: line.rate }] : []
  })
  const rates = rows.map((e) => e.rate)
  const min = Math.min(...rates),
    max = Math.max(...rates)
  const difference = (value: number) => (max === min ? 0 : Math.round(((max - value) * 255) / (max - min)))
  function heading(label: string, column: string) {
    return (
      <Sortable
        label={label}
        active={key === column}
        ascending={asc}
        sort={() => order({ key: column, asc: column !== key || !asc })}
      />
    )
  }
  function field({ rate, r }: (typeof rows)[number]) {
    return key === 'rate' ? rate : key === 'silver' ? r.total : key === 'dp' ? r.zone.spot.dr : r.zone.spot.ap
  }
  rows.sort(
    (a, b) =>
      (asc ? 1 : -1) * (key === 'name' ? a.r.zone.itemName.localeCompare(b.r.zone.itemName) : field(a) - field(b)),
  )
  return (
    <section className="gt-page gt-best gt-best-item">
      <header>
        <div>
          <ReturnToList zone />
          <ItemArt item={item} round size={40} />
          <h1>{item.name}</h1>
        </div>
        <DropControls model={m} />
      </header>
      <Nav active="spots" />
      <div className="gt-best-wrap">
        <table className="gt-bench gt-item-rates">
          <thead>
            <tr>
              <th aria-label="Trash item" />
              <th aria-label="Species" />
              {heading('Name', 'name')}
              {heading('Max AP', 'ap')}
              {heading('Recommended DP', 'dp')}
              {heading('Drop Rate', 'rate')}
              {heading('Silver/hr', 'silver')}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ r, rate }) => {
              const shade = difference(rate)
              return (
                <tr key={r.zone.id}>
                  <ArtPair row={r} />
                  <td>
                    <Link to={detailPath(r.zone, m.settings.tier)}>{r.zone.itemName}</Link>
                  </td>
                  <td>{number(r.zone.spot.ap)}</td>
                  <td>{r.zone.spot.dr}</td>
                  <td>
                    <span style={{ background: 'rgba(' + shade + ',' + (255 - shade) + ',0,.5)' }}>
                      {number(rate, 8)}
                    </span>
                  </td>
                  <td>{number(r.total)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <Sources model={m} />
    </section>
  )
}
function Missing() {
  return (
    <div className="gt-page">
      <h1>Spot or item unavailable</h1>
      <Nav active="spots" />
      <p>This entry is outside the captured spot catalog.</p>
      <div>
        <ReturnToList />
      </div>
    </div>
  )
}

export default function BestSpots() {
  const model = useBenchmarks()
  const { regional } = useGrind()
  const { pathname } = useLocation()
  const item = pathname.match(/\/best-grind-spots\/item\/(\d+)\/?$/)?.[1]
  const id = pathname.match(/\/best-grind-spots\/(\d+)\/?$/)?.[1]
  const { settings, prices } = model
  const list = useMemo(
    () => (id ? [] : bestZones.map((z) => evaluateSpot(z, settings, prices.book))),
    [settings, prices.book, id],
  )
  if (item) return <BestItem list={list} id={item + '_' + (model.params.get('sub_key') || '0')} model={model} />
  if (id) {
    const zone = bestById.get(id)
    return zone ? (
      <BestDetail zone={zone} model={model} regional={regional} />
    ) : (
      <UnratedDetail id={id} model={model} regional={regional} fallback={<Missing />} />
    )
  }
  return <BestList model={model} list={list} />
}
