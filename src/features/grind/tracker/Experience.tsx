import Nav from '../Nav'
import { Fragment, useState } from 'react'
import { Link } from 'react-router-dom'
import { FaCaretUp, FaCaretDown, FaChevronRight, FaListOl, FaRotateLeft, FaUsers, FaXmark } from 'react-icons/fa6'
import { Button, Input } from '@/components/ui'
import { partyRates } from '../experience'
import { Action, Choice, FigureInput, Sheet, Tip } from './controls'
import { number } from './stats'
import { levelFigures } from './journey'
import { trackerRoot } from './locations'
import {
  combatTable,
  expLeft,
  expShort,
  expTime,
  defaultExp,
  type ExpRow,
  type ExpColumn,
  type ExpSort,
} from './combat'
import './experience.css'

const levels = Array.from({ length: 75 }, (_, i) => ({ label: 'Lv. ' + (75 - i), value: String(75 - i) }))
const headings: [ExpColumn, string][] = [
  ['spot', 'Grind spot'],
  ['ap', 'AP'],
  ['kills', 'Kills / hr'],
  ['hourly', 'EXP / hr'],
  ['pct', '% / hr'],
  ['minutes', 'Hours to level'],
]

function Reference({ level, party, close }: { level: number; party: boolean; close: () => void }) {
  return (
    <Sheet
      title={party ? 'Party EXP' : 'EXP per level'}
      className={'gt-exp-help ' + (party ? 'is-party' : '')}
      close={close}
      description={
        party
          ? 'In a party, monsters give more EXP, and each member gets a share of it. The hourly estimates here are for solo grinding.'
          : 'The in-game My Information (P) window shows the EXP required to advance and the cap for a single kill. We only list levels with confirmed values.'
      }
    >
      <div className="gt-xp-limits">
        {party ? (
          <table>
            <thead>
              <tr>
                <th>Party members</th>
                <th>Monster EXP</th>
                <th>EXP per person</th>
              </tr>
            </thead>
            <tbody>
              {partyRates.map((p) => (
                <tr key={p.size}>
                  <td>{p.size}</td>
                  <td>{p.total}%</td>
                  <td>{p.share}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Level</th>
                <th>EXP required</th>
                <th>Max % / kill</th>
                <th>Max EXP / kill</th>
              </tr>
            </thead>
            <tbody>
              {[...levelFigures].reverse().map(([n, fig]) => (
                <tr key={n}>
                  <td>
                    {n}
                    {n === level && <span>YOU</span>}
                  </td>
                  <td>{number(fig.required)}</td>
                  <td>{fig.cap}%</td>
                  <td>{number(fig.maximum)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Sheet>
  )
}

function Details({ row: r }: { row: ExpRow }) {
  return (
    <div className="gt-xp-details">
      <div className="gt-xp-kpis">
        <div>
          <small>Most players (10th to 90th percentile)</small>
          {number(r.low)} - {number(r.high)}
        </div>
        <div>
          <small>EXP / kill</small>
          {number(r.average)}
        </div>
        {r.maxBuff !== undefined && (
          <div>
            <small>Max EXP buff %</small>
            <Tip text={'At your level, a kill of ' + r.largest.name + ' reaches the EXP cap above this buff.'}>
              <span tabIndex={0}>{number(r.maxBuff)}%</span>
            </Tip>
          </div>
        )}
        <div>
          <small>Sessions</small>
          {number(r.sessions)}
        </div>
      </div>
      <div className="gt-xp-mobs">
        {r.monsters.map((m, i) => (
          <div key={i}>
            <img src={m.image || r.spot.icon} alt="" loading="lazy" />
            <Tip text={m.name + (m.rank === 1 ? ' · Elite' : m.rank === 2 ? ' · Boss' : '')}>
              <span data-rank={m.rank}>{m.name}</span>
            </Tip>
            <small>Lv. {m.level}</small>
            <Tip
              text={
                r.cap !== undefined && r.reward(m.base) === r.cap
                  ? 'Capped at ' + number(r.cap) + ' EXP per kill'
                  : 'Base EXP ' + number(m.base)
              }
            >
              <b>{number(r.reward(m.base))}</b>
            </Tip>
          </div>
        ))}
      </div>
    </div>
  )
}

function KillRate({ row: r, commit }: { row: ExpRow; commit: (n: number) => void }) {
  const [edit, input] = useState<string>()
  const value = edit ?? (r.custom ? number(r.kills) : '')
  const label = 'Your kills / hr'
  return (
    <div className="gt-xp-kills" onClick={(e) => e.stopPropagation()}>
      <Input
        inputMode="numeric"
        aria-label={label}
        aria-description={r.spot.name}
        value={value}
        placeholder={number(r.median)}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '')
          input(digits ? number(Math.min(+digits, 1e8)) : '')
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') {
            input(undefined)
            e.preventDefault()
          }
        }}
        onBlur={() => {
          if (edit !== undefined) {
            commit(+edit.replace(/,/g, ''))
            input(undefined)
          }
        }}
      />
      {value && (
        <Button
          variant="ghost"
          aria-label={'Reset kills for ' + r.spot.name}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            input(undefined)
            commit(0)
          }}
        >
          <FaXmark />
        </Button>
      )}
    </div>
  )
}

function ZoneRow({
  row: r,
  peak,
  index,
  commit,
}: {
  row: ExpRow
  peak: number
  index: number
  commit: (n: number) => void
}) {
  const [open, expand] = useState(false)
  const name = r.spot.name
  const known = r.cap !== undefined
  return (
    <Fragment>
      <tr className="gt-xp-row" onClick={() => expand(!open)}>
        <td>
          <Button variant="ghost" aria-expanded={open} aria-label={'Monsters in ' + name}>
            <FaChevronRight />
          </Button>
        </td>
        <td>{index + 1}</td>
        <td>
          <div className="gt-xp-name">
            <img src={r.spot.icon} alt="" width={36} height={36} loading="lazy" />
            <div>
              <Link to={trackerRoot + '/best-grind-spots/' + r.id} onClick={(e) => e.stopPropagation()}>
                {name}
              </Link>
              <small>Lv. {r.level}</small>
            </div>
          </div>
        </td>
        <td>{number(r.ap)}</td>
        <td>
          <KillRate row={r} commit={commit} />
        </td>
        <td>
          <Tip text={number(r.hourly)}>
            <strong tabIndex={0}>{expShort(r.hourly)}</strong>
          </Tip>
          {!r.custom && (
            <small>
              {expShort(r.average * r.low)} - {expShort(r.average * r.high)}
            </small>
          )}
        </td>
        {known && (
          <>
            <td>
              {r.pct.toFixed(2)}%
              <div className="gt-xp-bar">
                <div style={{ width: (r.hourly / peak) * 100 + '%' }} />
              </div>
            </td>
            <td>{expTime(r.minutes)}</td>
          </>
        )}
      </tr>
      {open && (
        <tr>
          <td className="gt-xp-expansion" colSpan={known ? 8 : 6}>
            <Details row={r} />
          </td>
        </tr>
      )}
    </Fragment>
  )
}
export default function Experience() {
  const [settings, change] = useState(defaultExp)
  const [sort, order] = useState<ExpSort>({ key: 'hourly', ascending: false })
  const [info, help] = useState<'party' | 'levels'>()
  const remaining = expLeft(settings)
  const rows = combatTable(settings, sort)
  const peak = Math.max(1, ...rows.map((r) => r.hourly))
  const controls = [
    ['progress', 'Progress'],
    ['bonus', 'EXP buff'],
    ['ap', 'Max AP'],
    ['dp', 'Max DP'],
  ] as const
  return (
    <section className="gt-page gt-xp">
      <header>
        <div>
          <h1>Combat EXP</h1>
          <p>
            Compare hourly Combat EXP across grind spots using kills from real sessions. Set your level, progress and
            EXP buff to estimate the time to your next level.
          </p>
        </div>
        <div>
          <Action small onClick={() => help('party')}>
            <FaUsers />
            Party EXP
          </Action>
          <Action small onClick={() => help('levels')}>
            <FaListOl />
            EXP per level
          </Action>
        </div>
      </header>
      <Nav active="exp" />
      <div className="gt-exp-fields">
        <div>
          <Choice
            label="Your level"
            options={levels}
            value={String(settings.level)}
            onChange={(v) => change((s) => ({ ...s, level: +v }))}
          />
        </div>
        {controls.map(([key, label]) => {
          const percent = key === 'progress' || key === 'bonus'
          return (
            <Fragment key={key}>
              {['bonus', 'ap'].includes(key) && <i />}
              <label data-field={key}>
                <small>{label}</small>
                <FigureInput
                  label={label}
                  fraction={key === 'progress'}
                  value={settings[key]}
                  placeholder={percent ? '0' : 'Any'}
                  max={key === 'progress' ? 100 : 1e8}
                  onChange={(value) =>
                    change((s) => ({ ...s, [key]: Math.min(key === 'progress' ? 100 : 1e8, value) }))
                  }
                />
                {percent && <small>%</small>}
              </label>
            </Fragment>
          )
        })}
        <Action small onClick={() => change(defaultExp)}>
          <FaRotateLeft />
          Clear All
        </Action>
        {remaining !== undefined && (
          <small>
            {expShort(remaining)} EXP to Lv. {settings.level + 1}
          </small>
        )}
      </div>
      {rows.length ? (
        <div className="gt-xp-wrap">
          <table className="gt-xp-table">
            <thead>
              <tr>
                <th aria-label="Monsters" />
                <th>#</th>
                {headings.slice(0, remaining === undefined ? 4 : 6).map(([key, title]) => (
                  <th key={key} aria-sort={sort.key !== key ? 'none' : sort.ascending ? 'ascending' : 'descending'}>
                    <Button
                      variant="ghost"
                      onClick={() => order((s) => ({ key, ascending: s.key !== key || !s.ascending }))}
                    >
                      {title}
                      {sort.key === key && !sort.ascending ? <FaCaretDown /> : <FaCaretUp />}
                    </Button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <ZoneRow
                  key={row.id}
                  index={i}
                  row={row}
                  peak={peak}
                  commit={(n) => change((s) => ({ ...s, kills: { ...s.kills, [row.id]: n } }))}
                />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="gt-exp-zero">No grind spots match your filters.</p>
      )}
      <small>
        Estimates use the 10th to 90th percentile of kills per hour from two months of Garmoth sessions, captured in
        December 2026. Totals use normal monsters and exclude party and tag EXP.{' '}
        <Link to="?view=planner">Plan with your sessions or custom EXP</Link>
      </small>
      {info && <Reference party={info === 'party'} level={settings.level} close={() => help(undefined)} />}
    </section>
  )
}
