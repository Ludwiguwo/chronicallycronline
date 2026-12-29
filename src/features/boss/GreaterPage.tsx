import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarClock, CircleHelp, Plus, Swords } from 'lucide-react'
import clsx from 'clsx'
import { Button, Empty, Modal, PageTitle, Select, Tabs } from '@/components/ui'
import { useBoard } from './board'
import { ReportingAlerts } from './AlarmControls'
import { bossSpawns, day, minute } from './schedule'
import { isEligible, tallySpawns, variantNames, variantRate, variants, type SightingGroup } from './reports'
import {
  age,
  BoardStatusLine,
  BossFace,
  compactDuration,
  ReportActions,
  SignIn,
  Source,
  useClock,
  useNow,
  wiki,
} from './ui'

const formText = { normal: 'Normal', greater: 'Greater', unknown: 'Unreported', split: 'Split vote' }
const groupId = (slot: SightingGroup) => slot.spawn + '-' + slot.boss
const world = variantNames.slice(0, 4)
const morning = variantNames.slice(4)

export default function GreaterPage() {
  const now = useNow()
  const clock = useClock()
  const feed = useBoard('greater-bosses')
  const [roster, setRoster] = useState('world')
  const [boss, setBoss] = useState('all')
  const [period, setPeriod] = useState('30')
  const [filter, setFilter] = useState('all')
  const [limit, setLimit] = useState(12)
  const [selected, setSelected] = useState<string | null>(null)
  const [details, setDetails] = useState<string | null>(null)
  const [showInfo, info] = useState(false)
  const { region, entries } = feed
  const block = Math.floor(now / minute)
  const { groups, next } = useMemo(() => {
    const at = block * minute
    const spawns = bossSpawns(region, at - 30 * day, at + 1)
    return {
      groups: tallySpawns(spawns, entries),
      next: bossSpawns(region, at + 1, at + 2 * day).filter((s) => isEligible(s.name)),
    }
  }, [region, entries, block])
  const names = roster === 'world' ? world : morning
  const recent = groups.filter((g) => names.includes(g.boss) && g.spawn > now - day)
  const reported = groups.filter(
    (g) => names.includes(g.boss) && g.spawn > now - Number(period) * day && g.result !== 'unknown',
  )
  const history = reported.filter(
    (g) => (boss === 'all' || boss === g.boss) && (filter === 'all' || filter === g.result),
  )
  const upcoming = next.find((s) => isEligible(s.name) && names.includes(s.name) && (boss === 'all' || boss === s.name))
  const selection = recent.find((s) => groupId(s) === selected)
  const detail = groups.find((g) => groupId(g) === details)
  const eligible = recent.filter((s) => boss === 'all' || boss === s.boss)
  const mine = selection?.votes.find((v) => v.mine)
  const greaterLabel = roster === 'world' ? 'Greater' : 'Dark Bonghwang'
  const result = (group: SightingGroup) => (group.result === 'greater' ? greaterLabel : formText[group.result])
  function begin() {
    const initial = eligible[0] ?? recent[0]
    if (initial) setSelected(groupId(initial))
  }
  async function report(form: 'normal' | 'greater') {
    if (!selection || mine || feed.busy) return
    if (await feed.add({ form, boss: selection.boss, spawn: selection.spawn })) setSelected(null)
  }
  function changeRoster(value: string) {
    setRoster(value)
    setBoss('all')
    setFilter('all')
    setLimit(12)
  }
  return (
    <>
      <PageTitle
        title="Greater World Bosses"
        description={'PC ' + region + ' · Compare normal and rare appearances reported by players.'}
        actions={
          <>
            <ReportingAlerts kind="greater" />
            <Button variant="primary" onClick={begin} disabled={!recent.length}>
              <Plus size={16} />
              Report spawn
            </Button>
          </>
        }
      />
      <div className="stack">
        <div className="bo-between">
          <Tabs
            className="bo-segment"
            value={roster}
            onChange={changeRoster}
            aria-label="Boss group"
            options={[
              { value: 'world', label: 'World bosses' },
              { value: 'morning', label: 'Morning Light' },
            ]}
          />
          <Select
            value={period}
            aria-label="Report period"
            onChange={(v) => {
              setPeriod(v)
              setLimit(12)
            }}
            options={[
              { value: '1', label: 'Last 24 hours' },
              { value: '7', label: 'Last 7 days' },
              { value: '30', label: 'Last 30 days' },
            ]}
          />
        </div>
        <section aria-label="Reported appearance rates" className="bo-rate-grid">
          {names.map((name) => {
            const stat = variantRate(reported, name)
            return (
              <Button
                key={name}
                className={clsx('bo-rate', name === boss && 'bo-selected')}
                variant="ghost"
                aria-pressed={name === boss}
                aria-label={'Filter ' + name + ' reports'}
                onClick={() => {
                  setBoss(name === boss ? 'all' : name)
                  setLimit(12)
                }}
              >
                <BossFace name={name} size={48} />
                <span className="bo-grow">
                  <strong>{name}</strong>
                  <span className="bo-rate-value">{stat.rate === null ? '—' : stat.rate.toFixed(1) + '%'}</span>
                  <small>{stat.total ? stat.greater + ' of ' + stat.total + ' spawns' : 'No settled reports'}</small>
                </span>
              </Button>
            )
          })}
        </section>
        <div className="bo-between bo-muted-note">
          <span>
            {roster === 'world' ? 'Greater forms' : 'Dark Bonghwang substitutions'} as a share of reported spawns. Split
            votes are excluded.
          </span>
          <Button variant="ghost" size="sm" onClick={() => info(true)}>
            <CircleHelp size={15} />
            How votes work
          </Button>
        </div>
        <div className="bo-reports-layout">
          <section className="panel bo-block">
            <div className="bo-between">
              <h2>Recent sightings</h2>
              <div className="row bo-filters">
                <Select
                  value={boss}
                  aria-label="Boss"
                  onChange={(v) => {
                    setBoss(v)
                    setLimit(12)
                  }}
                  options={[
                    { value: 'all', label: 'All bosses' },
                    ...names.map((name) => ({ label: name, value: name })),
                  ]}
                />
                <Select
                  value={filter}
                  aria-label="Appearance"
                  onChange={(v) => {
                    setFilter(v)
                    setLimit(12)
                  }}
                  options={[
                    { value: 'all', label: 'All forms' },
                    { value: 'greater', label: greaterLabel },
                    { value: 'normal', label: 'Normal' },
                    { value: 'split', label: 'Split vote' },
                  ]}
                />
              </div>
            </div>
            <BoardStatusLine now={now} feed={feed} />
            {!history.length ? (
              <Empty
                title={
                  feed.loading && !feed.checked
                    ? 'Loading sightings…'
                    : feed.error && !feed.checked
                      ? 'Could not load sightings'
                      : !reported.length
                        ? 'No sightings reported'
                        : 'No matching sightings'
                }
                description={
                  reported.length
                    ? 'Try another boss or appearance.'
                    : 'Reports from ' +
                      region +
                      ' players will appear here. Scheduled times alone do not tell us which form spawned.'
                }
              >
                {reported.length ? (
                  <Button
                    onClick={() => {
                      setBoss('all')
                      setFilter('all')
                    }}
                  >
                    Clear filters
                  </Button>
                ) : feed.signedIn && recent.length ? (
                  <Button onClick={begin}>Report a sighting</Button>
                ) : !feed.signedIn ? (
                  <SignIn action="report a spawn" />
                ) : null}
              </Empty>
            ) : (
              <>
                <div className="bo-report-list">
                  {history.slice(0, limit).map((group) => (
                    <Button
                      variant="ghost"
                      className="bo-observation"
                      key={groupId(group)}
                      onClick={() => setDetails(groupId(group))}
                    >
                      <BossFace name={group.boss} size={40} />
                      <span className="bo-grow">
                        <strong>{group.result === 'greater' ? variants[group.boss] : group.boss}</strong>
                        <small>
                          {clock.stamp(group.spawn)} · {age(group.spawn, now)}
                        </small>
                      </span>
                      <span className="bo-align-end">
                        <strong
                          className={clsx(
                            group.result === 'greater'
                              ? 'bo-positive'
                              : group.result === 'split'
                                ? 'bo-accent'
                                : 'muted',
                          )}
                        >
                          {result(group)}
                        </strong>
                        <small>
                          {group.votes.length} {group.votes.length === 1 ? 'vote' : 'votes'}
                        </small>
                      </span>
                    </Button>
                  ))}
                </div>
                {history.length > limit && (
                  <Button className="bo-load" onClick={() => setLimit((n) => n + 12)}>
                    Show more sightings
                  </Button>
                )}
              </>
            )}
          </section>
          <aside className="panel bo-block bo-report-rail">
            <h2 className="bo-line">
              <CalendarClock size={18} />
              Spawn windows
            </h2>
            {upcoming && (
              <div className="bo-next-inline">
                <BossFace name={upcoming.name} size={42} />
                <div className="bo-grow">
                  <small>Next in {compactDuration(upcoming.at - now)}</small>
                  <strong>{upcoming.name}</strong>
                  <small>{clock.when(upcoming.at, now)}</small>
                </div>
              </div>
            )}
            <div className="bo-muted-note">Report what you saw in the last 24 hours.</div>
            {eligible.length ? (
              eligible.map((group) => (
                <Button
                  className="bo-rail-row"
                  variant="ghost"
                  key={groupId(group)}
                  onClick={() => setSelected(groupId(group))}
                >
                  <BossFace name={group.boss} size={32} />
                  <span className="bo-grow">
                    <strong>{group.boss}</strong>
                    <small>{clock.when(group.spawn, now)}</small>
                  </span>
                  <span className={group.result === 'greater' ? 'bo-positive' : 'muted'}>{result(group)}</span>
                </Button>
              ))
            ) : (
              <small>No matching spawns in the past 24 hours.</small>
            )}
            <Button asChild size="sm">
              <Link to="/boss-timer">Full boss schedule</Link>
            </Button>
          </aside>
        </div>
        <div className="bo-between bo-muted-note">
          <span>Times in {clock.zone.replaceAll('_', ' ')} · Community reports are unverified.</span>
          <Source url={wiki(83)}>Pearl Abyss boss guide</Source>
        </div>
      </div>

      <Modal
        title="Report a spawn"
        description={
          'Choose a scheduled ' + region + ' appearance from the last 24 hours. Your account name will be public.'
        }
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) setSelected(null)
        }}
      >
        <div className="stack">
          {recent.length > 0 && (
            <Select
              label="Scheduled boss"
              value={selected ?? ''}
              onChange={setSelected}
              options={recent.map((slot) => ({
                value: groupId(slot),
                label: slot.boss + ' · ' + clock.when(slot.spawn, now),
              }))}
            />
          )}
          {!selection ? (
            <p className="muted">That reporting window has ended.</p>
          ) : !feed.signedIn ? (
            <SignIn action="vote on this spawn" />
          ) : mine ? (
            <div className="bo-between">
              <span>
                You reported <strong>{mine.data.form === 'greater' ? variants[selection.boss] : selection.boss}</strong>
                .
              </span>
              <ReportActions row={mine} feed={feed} allowConfirm={false} />
            </div>
          ) : (
            <>
              <p>Which form appeared?</p>
              <Button disabled={feed.busy} onClick={() => report('normal')}>
                {selection.boss}
              </Button>
              <Button variant="primary" disabled={feed.busy} onClick={() => report('greater')}>
                <Swords size={16} />
                {variants[selection.boss]}
              </Button>
            </>
          )}
        </div>
      </Modal>
      <Modal
        title={detail?.boss ?? 'Sighting'}
        description={
          detail &&
          clock.stamp(detail.spawn) + ' · ' + detail.greater + ' ' + greaterLabel + ' / ' + detail.normal + ' normal'
        }
        open={!!detail}
        onOpenChange={(open) => {
          if (!open) setDetails(null)
        }}
      >
        <div className="bo-report-list">
          {detail?.votes.map((row) => (
            <div key={row.id} className="bo-log">
              <div className="bo-grow">
                <strong>{row.author}</strong>
                <small>
                  {row.data.form === 'greater' ? variants[row.data.boss] : row.data.boss} · {age(row.createdAt, now)}
                </small>
              </div>
              <ReportActions feed={feed} row={row} allowConfirm={false} />
            </div>
          ))}
        </div>
      </Modal>
      <Modal open={showInfo} onOpenChange={info} title="How votes work">
        <div className="stack bo-explainer">
          <p>
            Each scheduled boss gets one vote per account. The form with more votes wins. An equal number leaves the
            spawn undecided.
          </p>
          <p>
            Each decided spawn counts once, regardless of how many players reported it. Rates use up to the latest 500
            reports in this region and the period you selected.
          </p>
          <p>
            Dark Bonghwang can replace a Morning Light boss. The four other bosses each have their own greater form.
            These rates describe player observations and cannot predict the next form.
          </p>
        </div>
      </Modal>
    </>
  )
}
