import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronRight, CopyPlus, TrendingUp } from 'lucide-react'
import { Button, Empty, Modal } from '@/components/ui'
import { silver } from '@/lib/format'
import { maxBuilds, uniqueId, type Build } from './build'
import { spotPower, type GrindArea } from './combat'
import { compareEquipment, statChanges } from './comparisonRows'
import { AnalysisIcon, formatValue } from './ComparisonWorkspace'
import { swapEffects } from './silverEfficiency'
import { ChangeNumber, Hint, route, usePlanner } from './shared'
import { cheapestThreshold, type PowerOption, type PowerReadout, type RankedOption } from './powerRanking'

export const powerNumber = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 4 })
export const costLabel = (n?: number) => (n == null ? '—' : !n ? 'Free' : silver(n, true))

function ChangedIcon({ b, option }: { b: Build; option: PowerOption }) {
  const first = useMemo(() => {
    const changes = compareEquipment(b, option.build).filter((r) => r.changed && r.right.name !== 'Empty')
    return changes.find((r) => r.key === option.slot)?.right ?? changes[0]?.right
  }, [b, option.build, option.slot])
  return first ? <AnalysisIcon item={first} size={34} /> : <TrendingUp size={22} />
}

function Review({
  row,
  before,
  area,
  close,
}: {
  row: RankedOption
  before: PowerReadout
  area?: GrindArea
  close: () => void
}) {
  const { b, change, insert, library } = usePlanner()
  const { option, gain, ratio } = row
  const { after, build, cost, lines, range, slot } = option
  const swaps = compareEquipment(b, build).filter((r) => r.changed)
  const stats = statChanges(b, build).filter((r) => r.left !== r.right)
  const effects = swapEffects(b, build)
  const path =
    range && slot
      ? route('upgrade-path') +
        '?' +
        new URLSearchParams({
          item: range.item.id,
          from: range.choice.stages[range.from],
          to: range.choice.stages[range.to],
          slot,
          class: b.cls,
        })
      : undefined
  return (
    <Modal
      title={option.title}
      description={option.detail}
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
      className="go-preview"
    >
      <div className="stack">
        <div className="go-review-stats">
          <div>
            <small>{option.section === 'Consumable' ? '1 hour' : 'Cost'}</small>
            <b>{cost == null ? 'Unpriced' : silver(cost)}</b>
          </div>
          <div>
            <small>{area ? 'Effective AP' : 'AP gained'}</small>
            <b className="gear-positive">+{powerNumber(gain)}</b>
          </div>
          <div>
            <small>Silver / AP</small>
            <b>{ratio == null ? '—' : silver(ratio)}</b>
          </div>
        </div>
        {area && (
          <div className="gear-tight">
            <b>
              {area.label} · {formatValue(area.cap)} softcap
            </b>
            <div className="gear-between">
              <span>AP against {area.label}</span>
              <b>
                {powerNumber(before.zones[area.species])} → {powerNumber(after.zones[area.species])}
              </b>
            </div>
            <div className="gear-between">
              <span>Effective AP</span>
              <b>
                {powerNumber(spotPower(before.zones[area.species], area))} →{' '}
                {powerNumber(spotPower(after.zones[area.species], area))}
              </b>
            </div>
          </div>
        )}
        <div className="gear-tight">
          <b>{option.source}</b>
          {lines?.map((line, i) => (
            <div className="gear-between" key={i}>
              <span>
                {line.count} ×{' '}
                {line.url ? (
                  <Link className="gear-source" to={line.url}>
                    {line.name}
                  </Link>
                ) : (
                  line.name
                )}
              </span>
              <b>{line.price == null ? '—' : silver(line.price)}</b>
            </div>
          ))}
          {!!option.missing?.length && <small className="muted">Missing prices · {option.missing.join(', ')}</small>}
          {range && (
            <small className="muted">
              {range.choice.stages[range.from]} → {range.choice.stages[range.to]} ·{' '}
              {formatValue(range.selected.reduce((s, r) => s + r.planned, 0))} planned tries ·{' '}
              {silver(Math.ceil(range.cost.items.cron ?? 0))} Crons
            </small>
          )}
          {path && (
            <Button asChild size="sm">
              <Link to={path}>
                Review in Upgrade Path <ArrowRight size={14} />
              </Link>
            </Button>
          )}
        </div>
        {!!effects.lost.length && <Hint>Lost bonuses and sockets · {effects.lost.join(', ')}</Hint>}
        {!option.safe && <Hint>This change lowers sheet AP, total AP or DP. Review the changes before applying.</Hint>}
        <div className="go-swaps">
          {swaps.map(({ key, label, left, right }) => (
            <div key={key}>
              <small>{label}</small>
              <span>
                <AnalysisIcon item={left} />
                {left.name}
              </span>
              <ArrowRight size={14} />
              <span>
                <AnalysisIcon item={right} />
                {right.name}
              </span>
            </div>
          ))}
        </div>
        <div className="gear-stat-rows">
          {stats.map((s, i) => (
            <div key={i}>
              <span>{s.name}</span>
              <span>
                {formatValue(s.left, s.suffix)} → {formatValue(s.right, s.suffix)}{' '}
                <ChangeNumber value={s.right - s.left} lower={s.lower} />
              </span>
            </div>
          ))}
        </div>
        <div className="row go-actions">
          <Button
            size="sm"
            disabled={library.builds.length >= maxBuilds}
            onClick={() => {
              close()
              insert({ ...build, id: uniqueId(), name: b.name.slice(0, 50) + ' · optimized' })
            }}
          >
            <CopyPlus size={14} />
            Save as copy
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              close()
              change(build, option.title + ' applied')
            }}
          >
            Apply change
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export function PowerList({
  ranked,
  before,
  area,
  reset,
}: {
  ranked: RankedOption[]
  before: PowerReadout
  area?: GrindArea
  reset: () => void
}) {
  const { b } = usePlanner()
  const [limit, setLimit] = useState(12)
  const [selection, select] = useState<number>()
  const [unpriced, toggle] = useState(false)
  const picked = ranked.find((r) => r.option.key === selection)
  const known = ranked.filter((r) => r.ratio != null).length
  const unknown = ranked.length - known
  const showUnknown = !!unknown && (!known || unpriced)
  const rows = showUnknown ? ranked.slice(known) : ranked.slice(0, known)
  const threshold = area && !showUnknown ? cheapestThreshold(before, ranked, area) : undefined
  if (!ranked.length)
    return (
      <Empty
        title="No upgrades match"
        description="Try a different upgrade type, clear the budget or allow stat losses."
      >
        <Button size="sm" onClick={reset}>
          Clear filters
        </Button>
      </Empty>
    )
  return (
    <>
      {!!unknown && (
        <div className="gear-between go-quote-status">
          <small className="muted">
            {showUnknown ? 'No complete price for ' + unknown + ' upgrades.' : 'Only complete prices are ranked.'}
          </small>
          {!!known && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                toggle(!showUnknown)
                setLimit(12)
              }}
            >
              {showUnknown ? 'Back to priced upgrades' : 'View ' + unknown + ' unpriced'}
            </Button>
          )}
        </div>
      )}
      {threshold && (
        <Button size="sm" variant="ghost" className="go-threshold" onClick={() => select(threshold.best.option.key)}>
          <span>
            Cheapest to reach {threshold.label} · {formatValue(threshold.target)}
          </span>
          <b>{threshold.best.option.title}</b>
          <strong>{costLabel(threshold.best.option.cost)}</strong>
          <ChevronRight size={14} />
        </Button>
      )}
      <div className="go-list" role="list" aria-label={showUnknown ? 'Unpriced upgrades' : 'Ranked upgrades'}>
        <div className="go-columns" aria-hidden>
          <span>Upgrade</span>
          <span>{area ? 'Effective AP' : 'AP gain'}</span>
          <span>Cost</span>
          <span>Silver / AP</span>
        </div>
        {rows.slice(0, limit).map((row, i) => {
          const { option, gain, rawGain, ratio } = row
          return (
            <div key={option.key} role="listitem">
              <Button
                className="go-option"
                variant="ghost"
                data-best={!i && ratio != null}
                data-kind={option.section}
                aria-label={'Review ' + option.title + ' · ' + option.detail}
                onClick={() => select(option.key)}
              >
                <span className="go-item">
                  <ChangedIcon b={b} option={option} />
                  <span>
                    <b title={option.title}>{option.title}</b>
                    <small title={option.detail}>
                      {option.section === 'Consumable' ? 'Consumable · 1 hour' : option.section} · {option.detail}
                    </small>
                  </span>
                </span>
                <span className="go-gain" data-label={area ? 'Effective AP' : 'AP gain'}>
                  <b>+{powerNumber(gain)}</b>
                  {area && gain !== rawGain && <small>+{powerNumber(rawGain)} raw</small>}
                  {!option.safe && <small className="gear-negative">Stat loss</small>}
                </span>
                <span
                  className="go-cost"
                  title={option.cost == null ? 'No complete price' : silver(option.cost) + ' silver'}
                >
                  {costLabel(option.cost)}
                </span>
                <b className="go-ratio" title={ratio == null ? 'Unpriced' : silver(ratio) + ' silver per AP'}>
                  {costLabel(ratio)}
                </b>
                <ChevronRight size={14} />
              </Button>
            </div>
          )
        })}
      </div>
      {limit < rows.length && (
        <Button size="sm" onClick={() => setLimit((n) => n + 20)}>
          Show more · {rows.length - limit} remaining
        </Button>
      )}
      {picked && <Review row={picked} area={area} before={before} close={() => select(undefined)} />}
    </>
  )
}
