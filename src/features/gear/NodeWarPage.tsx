import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, RotateCcw } from 'lucide-react'
import { Button, Empty, Input, Tabs } from '@/components/ui'
import { emptyNode, nodeProjection, type NodePlan, type NodeStat } from './nodeWar'
import { Hint, ScoreStrip, Source, TitleRow, route, usePlanner } from './shared'
const number = (n?: number, unit = '') => (n === undefined ? '—' : Number(n.toFixed(2)).toLocaleString('en-US') + unit)

function Field({
  label,
  value,
  defaultValue,
  onChange,
}: {
  label: string
  value?: number
  defaultValue?: number
  onChange: (n?: number) => void
}) {
  const [draft, setDraft] = useState<string>()
  const parsed = (v: string) => Math.min(1e6, Math.max(0, Number(Number(v).toFixed(2))))
  return (
    <Input
      aria-label={label}
      type="number"
      step={0.01}
      min={0}
      max={1e6}
      placeholder={defaultValue === undefined ? 'Enter' : String(Number(defaultValue.toFixed(2)))}
      value={draft ?? value ?? ''}
      onChange={(event) => {
        const v = event.target.value
        setDraft(v)
        if (!v) onChange(undefined)
        else if (Number.isFinite(Number(v))) onChange(parsed(v))
      }}
      onBlur={() => setDraft(undefined)}
    />
  )
}
const filters = [
  { value: '', label: 'All stats' },
  { value: 'excess', label: 'Over cap' },
  { value: 'room', label: 'Below cap' },
  { value: 'manual', label: 'Manual totals' },
]
export default function NodeWarPage() {
  const { b, summary, change } = usePlanner()
  const plan = b.nodeWar ?? emptyNode
  const [filter, setFilter] = useState('')
  const rows = nodeProjection(b)
  const over = rows.filter((r) => r.remaining !== undefined && r.remaining < 0).length
  const manual = rows.filter((r) => r.observed !== undefined).length
  const changed = Object.keys(plan.limits).length
  const shown = rows.filter(
    (r) =>
      !filter ||
      (filter === 'manual'
        ? r.observed !== undefined
        : filter === 'room'
          ? (r.remaining ?? 0) > 0
          : (r.remaining ?? 0) < 0),
  )
  function update(group: keyof NodePlan, key: NodeStat, value?: number) {
    const patch: Partial<Record<NodeStat, number>> = { ...plan[group] }
    if (value === undefined) delete patch[key]
    else patch[key] = value
    change({ nodeWar: { ...plan, [group]: patch } })
  }
  return (
    <div className="gear-layout gear-node-layout" key={b.id}>
      <aside className="stack">
        <section className="panel gear-block">
          <TitleRow>Tier 1 · PC NA/EU</TitleRow>
          <ScoreStrip compact s={summary} />
          <div className="gear-zone-brief">
            <b>{changed ? 'Custom limits' : 'Balenos & Serendia'}</b>
            <small className="muted">Preset effective September 3, 2026</small>
            <div className="row">
              <Source id={10550}>Patch notes</Source>
              <Source id={56}>Node War rules</Source>
            </div>
          </div>
          <div className="gear-stat-rows">
            <div>
              <span>Above limit</span>
              <strong>
                {over} / {rows.length}
              </strong>
            </div>
            <div>
              <span>Entered totals</span>
              <strong>{manual}</strong>
            </div>
            <div>
              <span>Edited limits</span>
              <strong>{changed}</strong>
            </div>
          </div>
          <Button
            size="sm"
            disabled={!changed}
            onClick={() => change({ nodeWar: { ...plan, limits: {} } }, 'Tier 1 limits restored')}
          >
            <RotateCcw size={14} /> Restore published caps
          </Button>
          <Button
            size="sm"
            disabled={!b.nodeWar}
            onClick={() => change({ nodeWar: undefined }, 'Node War entries cleared')}
          >
            Clear all entries
          </Button>
          <Button size="sm" asChild>
            <Link to={route('compare/pvp-damage')}>
              Compare PvP stats <ArrowRight size={14} />
            </Link>
          </Button>
        </section>
        <section className="panel gear-block">
          <h3>Skill exceptions</h3>
          <small className="muted">
            Enter qualifying class skill increases separately. They count after the limit. Leave them out of the totals
            in the table.
          </small>
          <div className="gear-fields">
            {rows
              .filter((r) => r.exempt)
              .map((row) => (
                <label key={row.key} className="ui-field">
                  <span>
                    {row.name}
                    {row.unit ? ' (%)' : ''}
                  </span>
                  <Field
                    label={row.name + ' after cap'}
                    value={plan.skills[row.exempt!]}
                    defaultValue={0}
                    onChange={(v) => update('skills', row.key, v)}
                  />
                </label>
              ))}
          </div>
          <Hint>
            Rage Transfer can reach 500%. This separate mechanic is excluded. Tier 1 restricts Blessing of Asadal, Fury
            of Asadal and Blessing of Taebaek.
          </Hint>
        </section>
      </aside>
      <section className="panel gear-block">
        <TitleRow>Stat limits</TitleRow>
        <small className="muted">
          The build column estimates pre-cap stats without skill add-ons. Character base stats may be missing. Enter
          complete pre-cap totals from My Stats to replace estimates. A blank field falls back to the value shown. Zero
          is a real cap.
        </small>
        <Tabs value={filter} onChange={setFilter} options={filters} aria-label="Filter node war stats" />
        <div className="table-scroll">
          <table className="data-table gear-node-table">
            <thead>
              <tr>
                <th>Stat</th>
                <th>Build</th>
                <th>Your total</th>
                <th>Cap</th>
                <th>Applied</th>
                <th>To cap</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.key}>
                  <td>
                    {r.name}
                    {r.unit ? ' (' + r.unit + ')' : ''}
                  </td>
                  <td>{number(r.base)}</td>
                  <td>
                    <Field
                      label={r.name + ' total'}
                      value={r.observed}
                      defaultValue={r.base}
                      onChange={(v) => update('totals', r.key, v)}
                    />
                  </td>
                  <td>
                    <Field
                      label={r.name + ' cap'}
                      value={plan.limits[r.key]}
                      defaultValue={r.published}
                      onChange={(v) => update('limits', r.key, v)}
                    />
                  </td>
                  <td>
                    <strong>{number(r.applied)}</strong>
                    {r.skill > 0 && r.applied !== undefined && <small>incl. +{number(r.skill)}</small>}
                  </td>
                  <td>
                    {r.remaining === undefined ? (
                      '—'
                    ) : r.remaining < 0 ? (
                      <span className="gear-highlight">{number(-r.remaining)} over</span>
                    ) : r.remaining === 0 ? (
                      <span className="gear-positive">At cap</span>
                    ) : (
                      number(r.remaining)
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!shown.length && (
          <Empty title="No stats match this filter">
            <Button size="sm" onClick={() => setFilter('')}>
              All stats
            </Button>
          </Empty>
        )}
        <Hint>
          AP uses the active PvP estimate. Damage reduction includes the flat DP bracket. HP recovery and rage per
          second need manual totals. HP per hit and unverified recovery units are excluded.
        </Hint>
        <small className="muted">
          These limits only affect this worksheet. Verify the current season and battlefield in game. The preset retains
          its published date when you adjust individual limits.
        </small>
      </section>
    </div>
  )
}
