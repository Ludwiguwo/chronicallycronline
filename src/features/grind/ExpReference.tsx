import { useState, type ReactNode } from 'react'
import { ArrowUpRight, Check, ExternalLink, RotateCcw } from 'lucide-react'
import { Button, Modal, Tabs } from '@/components/ui'
import { silver } from '@/lib/format'
import { Field, Reference, percent } from './common'
import { killCaps, timeLabel, type Sample } from './insights'
import {
  levelInfo,
  levelRequirements,
  monsterPace,
  partyRates,
  remaining,
  samplePace,
  type LevelInfo,
  type LevelInput,
} from './experience'
import { expSources } from './experienceData'

export function ExpLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="gr-reference" href={href} target="_blank" rel="noreferrer">
      {children}
      <ExternalLink size={12} />
    </a>
  )
}

export const pct = (n: number | null, digits = 5) =>
  n === null || !Number.isFinite(n)
    ? '—'
    : n > 0 && n < 10 ** -digits
      ? '<' + percent(10 ** -digits, digits)
      : percent(n, digits)

export function AmountExp({ value, compact = false }: { value: number | null; compact?: boolean }) {
  if (value === null || !Number.isFinite(value)) return <>—</>
  const full = value > 0 && value < 0.0001 ? '<0.0001' : value.toLocaleString('en-US', { maximumFractionDigits: 4 })
  return <span title={full + ' EXP'}>{compact && value >= 1e6 ? silver(value, true) : full}</span>
}

export function CapText({ info }: { info: LevelInfo }) {
  if (!info.valid) return <>—</>
  return (
    <>
      {!info.exact && '≈'}
      {info.rawCap ? <AmountExp value={info.rawCap} /> : pct(info.limit)}
    </>
  )
}

export function ExpLimits({ close }: { close: () => void }) {
  return (
    <Modal
      open
      onOpenChange={(open) => !open && close()}
      title="Combat EXP limits"
      className="gr-dialog gr-exp-reference"
      description="Approximate maximum percentage of a level from a single monster, including bonuses."
    >
      <div className="stack">
        <div className="table-scroll">
          <table className="data-table gr-table">
            <thead>
              <tr>
                <th>Level</th>
                <th>Maximum per kill</th>
                <th>Kills for 100% at cap</th>
              </tr>
            </thead>
            <tbody>
              {killCaps.map(([upper, limit], i) => (
                <tr key={upper}>
                  <td>
                    {i ? killCaps[i - 1][0] + 1 : 1} – {upper}
                  </td>
                  <td>{percent(limit, 2)}</td>
                  <td>{silver(Math.ceil(100 / limit))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="gr-caption">
          Combat EXP ends at level 75. Check the EXP icon in My Information (P) for your exact cap. Enter it under EXP
          per level to override the estimate. <Reference citation={10678} /> ·{' '}
          <ExpLink href={expSources.monsters}>My Information</ExpLink>
        </p>
      </div>
    </Modal>
  )
}

export function PartyExp({
  info,
  base,
  bonus,
  party,
  select,
  close,
}: {
  info: LevelInfo
  base: number
  bonus: number
  party: number
  select: (size: number) => void
  close: () => void
}) {
  return (
    <Modal
      open
      onOpenChange={(open) => !open && close()}
      title="Party EXP"
      className="gr-dialog gr-exp-reference"
      description="Compare the EXP from one monster when all party members are within sharing range."
    >
      <div className="stack">
        <div className="table-scroll">
          <table className="data-table gr-table">
            <thead>
              <tr>
                <th>Party size</th>
                <th>Party total</th>
                <th>Per player</th>
                <th>{base > 0 ? 'Your base / kill' : 'Kills for solo pace'}</th>
                {base > 0 && <th>After buffs & cap</th>}
                <th>
                  <span className="sr-only">Choose party</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {partyRates.map((p) => {
                const rate = monsterPace(info, base, 0, bonus, p.size)
                return (
                  <tr key={p.size} className={p.size === party ? 'gr-exp-selected' : undefined}>
                    <td>{p.size === 1 ? 'Solo' : p.size + ' players'}</td>
                    <td>{percent(p.total)}</td>
                    <td className="gr-gold">{percent(p.share)}</td>
                    <td>
                      {base > 0 ? (
                        <AmountExp value={rate?.share ?? null} />
                      ) : (
                        (100 / p.share).toLocaleString('en-US', { maximumFractionDigits: 2 }) + '×'
                      )}
                    </td>
                    {base > 0 && (
                      <td>
                        <AmountExp value={rate?.perKill ?? null} />
                        {rate?.capped && <small>At cap</small>}
                      </td>
                    )}
                    <td>
                      <Button
                        size="sm"
                        aria-pressed={p.size === party}
                        aria-label={'Use party size ' + p.size}
                        onClick={() => select(p.size)}
                      >
                        {p.size === party ? (
                          <>
                            <Check size={14} />
                            Selected
                          </>
                        ) : (
                          'Use'
                        )}
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="gr-caption">
          {base > 0 ? (
            <>
              Solo base <AmountExp value={base} /> EXP · bonus {pct(bonus)} · limit per kill <CapText info={info} />
              .{' '}
            </>
          ) : (
            'The speed comparison assumes identical monsters and no per-kill cap. '
          )}
          Use the group’s shared kill rate. Party size changes monster calculations only. Timed runs already include
          your share.
        </p>
        <div className="gr-caption">
          <ExpLink href={expSources.party}>Pearl Abyss · Party guide</ExpLink> · Check the distance indicator in your
          party window.
        </div>
      </div>
    </Modal>
  )
}

const groups = [
  [1, 20],
  [21, 40],
  [41, 55],
  [56, 65],
  [66, 75],
] as const
export function LevelReference({
  level,
  levels,
  personal,
  change,
  choose,
  close,
}: {
  level: number
  levels: Record<number, LevelInput>
  personal: Sample[]
  change: (level: number, patch: LevelInput) => void
  choose: (level: number) => void
  close: () => void
}) {
  const [range, setRange] = useState(
    String(
      Math.max(
        0,
        groups.findIndex(([a, b]) => a <= level && level <= b),
      ),
    ),
  )
  const [start, end] = groups[Number(range)]
  return (
    <Modal
      open
      onOpenChange={(open) => !open && close()}
      title="EXP per level"
      className="gr-dialog gr-exp-levels"
      description="Enter the full EXP requirement and optional exact per-kill limit from My Information (P). Values stay here until you reset or leave this page."
    >
      <div className="stack">
        <Tabs
          aria-label="Level range"
          value={range}
          onChange={setRange}
          options={groups.map(([a, b], i) => ({ value: String(i), label: a + '–' + b }))}
        />
        <div className="table-scroll gr-exp-level-table">
          <table className="data-table gr-table">
            <thead>
              <tr>
                <th>Level</th>
                <th>Full level EXP</th>
                <th>Max EXP / kill</th>
                <th>Limit / kill</th>
                <th>Kills at cap</th>
                <th>My % / hr</th>
                <th>
                  <span className="sr-only">Choose level</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: end - start + 1 }, (_, i) => {
                const n = start + i
                if (n === 75)
                  return (
                    <tr key={n}>
                      <td>75</td>
                      <td colSpan={6}>Maximum level</td>
                    </tr>
                  )
                const info = levelInfo(n, levels[n])
                const runs = samplePace(
                  info,
                  personal.filter((s) => s.mode === 'pve' && s.level === n),
                  null,
                )
                const fullBar = remaining(info, 0, runs.percent ?? 0)
                return (
                  <tr key={n} className={level === n ? 'gr-exp-selected' : undefined}>
                    <td>
                      {n} → {n + 1}
                      {info.published ? <small>Pearl Abyss</small> : !!info.total && <small>Your entry</small>}
                    </td>
                    <td>
                      <Field
                        aria={'EXP needed from level ' + n}
                        placeholder="Enter EXP"
                        value={info.total}
                        max={Number.MAX_SAFE_INTEGER}
                        onChange={(total) => change(n, { ...levels[n], total })}
                      />
                    </td>
                    <td>
                      <Field
                        aria={'Max EXP per kill at level ' + n}
                        placeholder={!info.exact && info.rawCap ? '≈' + silver(info.rawCap) : 'Optional'}
                        value={info.exact}
                        max={info.total || Number.MAX_SAFE_INTEGER}
                        onChange={(exact) => change(n, { ...levels[n], exact })}
                      />
                    </td>
                    <td>
                      {info.valid ? (
                        <>
                          {(!info.exact || !info.total) && '≈'}
                          {pct(info.limit, 7)}
                        </>
                      ) : (
                        <span className="gr-loss">Check values</span>
                      )}
                    </td>
                    <td>{fullBar ? silver(fullBar.minimumKills) : '—'}</td>
                    <td>
                      {pct(runs.percent)}
                      {runs.count > 0 && (
                        <small>
                          {runs.count} {runs.count === 1 ? 'run' : 'runs'}
                          {fullBar?.seconds != null && ' · ' + timeLabel(fullBar.seconds) + ' for 100%'}
                        </small>
                      )}
                    </td>
                    <td>
                      <Button size="sm" aria-label={'Use level ' + n} disabled={!info.valid} onClick={() => choose(n)}>
                        Use <ArrowUpRight size={14} />
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="gr-between">
          <p className="gr-caption">
            <ExpLink href={expSources.level}>Pearl Abyss · 8 Oct 2026</ExpLink> shows{' '}
            {silver(levelRequirements.get(64)!)} EXP for 64 → 65. Other totals need your input.
          </p>
          {levels[64]?.total !== undefined && (
            <Button variant="ghost" size="sm" onClick={() => change(64, { exact: levels[64].exact })}>
              <RotateCcw size={14} />
              Restore level 64
            </Button>
          )}
        </div>
        <p className="gr-caption">
          Kills at cap assumes a full level of identical kills at the limit. Your hourly rates use only your recorded
          EXP gains at that level. Approximate percentages apply until both exact amounts are entered.
        </p>
      </div>
    </Modal>
  )
}
