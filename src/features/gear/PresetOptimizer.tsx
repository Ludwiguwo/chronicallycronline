import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check as Done, ChevronDown, Copy, Download, ShoppingBag, WandSparkles } from 'lucide-react'
import { Collapsible } from 'radix-ui'
import { Button, Check, Empty, Select, Switch } from '@/components/ui'
import { silver } from '@/lib/format'
import { partPaths, maxBuilds, uniqueId, socketedStones, type Build } from './build'
import type { Target } from './combat'
import { shopping } from './consumables'
import { isHunting } from './equipment'
import { huntingOverview } from './hunting'
import { fileName } from './imageCard'
import { downloadJSON } from './LibraryDialogs'
import { findBuilderSet } from './builderLightstones'
import { canTestSets, objectives } from './optimizer'
import {
  categories,
  eligibleSlots,
  loadoutProjection,
  searchLoadout,
  type Category,
  type SearchOptions,
  type SearchProgress,
  type SearchResult,
} from './optimizeLoadout'
import { presetPurchases, priceRequests } from './pricing'
import { ChangeNumber, Hint, PriceNote, TitleRow, usePlanner } from './shared'
import { usePrices } from './usePrices'
import { publicDocumentFor } from './validation'
import { AnalysisIcon } from './ComparisonWorkspace'
import { equipmentRows } from './comparisonRows'
import { BuffIcon } from './LoadoutIcons'

const number = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 })
type Inputs = { t: Target; options: SearchOptions }
type ReviewProps = Inputs & { result: SearchResult }

function ShoppingList({ proposed }: { proposed: Build }) {
  const { b } = usePlanner()
  const prices = usePrices(priceRequests([proposed]))
  const items = presetPurchases(b, proposed, prices.book)
  const buffs = shopping(proposed.session, prices.book.prices,prices.region)
  const art = new Map(equipmentRows(proposed).map((r) => [r.key, r]))
  const missing = buffs.rows.filter((r) => r.buy === undefined).length
  return (
    <div className="gear-tight">
      <div className="gear-stat-rows">
        {items.groups.map(({ row, count }) => (
          <div key={row.key}>
            <span className="ga-item-label">
              <AnalysisIcon item={art.get(row.key) ?? { id: row.id, name: row.name }} />
              {count} ×{' '}
              {row.marketUrl ? (
                <Link className="gear-source" to={row.marketUrl}>
                  {row.name}
                </Link>
              ) : (
                row.name
              )}
            </span>
            <b>{row.price === undefined ? 'Unpriced' : silver(row.price * count, true)}</b>
          </div>
        ))}
        <div>
          <span>
            New stones · {items.count - items.missing} of {items.count} priced
          </span>
          <b>{items.count && items.missing === items.count ? '—' : silver(items.value, true)}</b>
        </div>
        {proposed.buffsOn &&
          buffs.rows
            .filter((r) => r.need > 0)
            .map((r) => (
              <div key={r.item.id}>
                <span className="ga-item-label" title={r.source}>
                  <BuffIcon item={r.item} size={28} />
                  {r.need} × {r.item.name}
                </span>
                <b>{r.buy === undefined ? 'Unpriced' : silver(r.buy, true)}</b>
              </div>
            ))}
        {proposed.buffsOn && !!buffs.rows.length && (
          <div>
            <span>
              All buffs · {proposed.session.minutes} min · {buffs.rows.length - missing} of {buffs.rows.length} priced
            </span>
            <b>{missing === buffs.rows.length ? '—' : silver(buffs.buy, true)}</b>
          </div>
        )}
      </div>
      <small className="muted">
        Silver for added stones assumes you reuse matching pieces. Extraction costs are excluded. Session purchases
        reflect this build’s inventory and price overrides.
      </small>
      <PriceNote prices={prices} />
    </div>
  )
}
function Projection({ t, options, result }: ReviewProps) {
  const { b, summary } = usePlanner()
  const { build, summary: after, base, gain } = result
  const p = loadoutProjection(b, t, summary, options),
    q = loadoutProjection(build, t, after, options)
  const a = huntingOverview(b, summary),
    z = huntingOverview(build, after)
  const hunting = options.objective.startsWith('hunting') || isHunting(b.gear.main?.listing)
  const stats: [string, number, number, string?][] = [
    [objectives[options.objective], base, base + gain, options.objective === 'huntingExp' ? '%' : ''],
  ]
  if (hunting) {
    if (options.objective !== 'hunting') stats.push(['Hunting mastery', a.mastery, z.mastery])
    if (options.objective !== 'huntingExp') stats.push(['Hunting EXP', a.exp, z.exp, '%'])
    stats.push(['Extra items', a.items, z.items, '%'])
    if (a.matchlock) stats.push(['Matchlock reload', a.reload ?? 0, z.reload ?? 0, '%'])
  }
  if (options.objective === 'mastery' || hunting) {
    stats.push(['Life EXP', summary.stats.lifeExp, after.stats.lifeExp, '%'])
  } else {
    stats.push(['AP before cap', p.raw, q.raw])
    if (options.objective !== 'power') stats.push(['Effective AP', p.effective, q.effective])
    if (options.objective !== 'output') stats.push(['Attack index', p.index, q.index])
  }
  for (const [label, x, y] of [
    ['Active sheet AP', summary.sheet, after.sheet],
    ['Total AP', summary.common, after.common],
    ['DP', summary.dp, after.dp],
    ['Max HP', summary.stats.hp, after.stats.hp],
    [
      'Damage reduction',
      summary.dr + (t.pvp ? 0 : summary.stats.monsterDr),
      after.dr + (t.pvp ? 0 : after.stats.monsterDr),
    ],
    ['Accuracy', summary.stats.accuracy, after.stats.accuracy],
  ] as const) {
    if (x !== y && label !== stats[0][0]) stats.push([label, x, y])
  }
  return (
    <div className="table-scroll">
      <table className="data-table gear-preset-stats">
        <thead>
          <tr>
            <th>Stat</th>
            <th>Current</th>
            <th>Proposed</th>
            <th>Change</th>
          </tr>
        </thead>
        <tbody>
          {stats.map(([label, x, y, unit = '']) => (
            <tr key={label}>
              <td>{label}</td>
              <td>
                {number(x)}
                {unit}
              </td>
              <td>
                {number(y)}
                {unit}
              </td>
              <td>
                <ChangeNumber value={y - x} digits={2} unit={unit} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
export function LoadoutReview({ result, t, options }: ReviewProps) {
  const { b, change, library, insert } = usePlanner()
  const [filter, choose] = useState('')
  const { changes, build } = result
  const name = b.name.slice(0, 50) + ' · optimized'
  const set = findBuilderSet(socketedStones(build))
  const rows = changes.filter((row) => !filter || row.category === filter)
  const visible = categories.filter((cat) => changes.some((row) => row.category === cat))
  if (!changes.length)
    return (
      <Empty
        title="No improvement found"
        description={
          'Tested ' + number(result.tested) + ' options. Try another goal, or allow occupied slots to change.'
        }
      />
    )
  return (
    <>
      <hr />
      <TitleRow right={<small className="muted">{number(result.tested)} options tested</small>}>
        Review {changes.length} changes
      </TitleRow>
      <Projection result={result} options={options} t={t} />
      <div className="gear-between">
        <div className="row">
          <Button
            size="sm"
            variant="primary"
            disabled={library.builds.length >= maxBuilds}
            onClick={() => insert({ ...build, name, id: uniqueId() })}
          >
            <Copy size={15} /> Save as copy
          </Button>
          <Button size="sm" onClick={() => change(build, 'Optimized preset applied')}>
            <Done size={15} /> Apply preset
          </Button>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() =>
            downloadJSON(publicDocumentFor({ ...build, name }, 'loadout'), fileName(name) + '-preset.json')
          }
        >
          <Download size={15} /> Export preset
        </Button>
      </div>
      <small className="muted">
        The export includes artifacts, lightstones, crystals, consumables and slotted reforges. Prices and inventory
        stay private.
      </small>
      <Collapsible.Root className="gear-fold">
        <Collapsible.Trigger asChild>
          <Button variant="ghost" className="gear-fold-trigger">
            <ShoppingBag size={15} /> Estimate purchases <ChevronDown size={16} />
          </Button>
        </Collapsible.Trigger>
        <Collapsible.Content>
          <ShoppingList proposed={build} />
        </Collapsible.Content>
      </Collapsible.Root>
      <div className="gear-between">
        <h3>Slot changes</h3>
        <Select
          aria-label="Filter slot changes"
          value={filter}
          onChange={choose}
          options={[
            { value: '', label: 'All changes' },
            ...visible.map((cat) => ({
              value: cat,
              label: cat + ' · ' + changes.filter((row) => row.category === cat).length,
            })),
          ]}
        />
      </div>
      {set && visible.includes('Lightstones') && (!filter || filter === 'Lightstones') && (
        <small className="gear-highlight">Proposed lightstone set · {set.name}</small>
      )}
      <div className="gear-preset-edits">
        {rows.map((row) => (
          <div key={row.category + row.slot}>
            <small>
              {row.category} · {row.slot}
            </small>
            <span className="ga-item-label">
              <AnalysisIcon item={row.previous} />
              {row.from}
            </span>
            <b className="ga-item-label">
              <AnalysisIcon item={row.proposed} />
              {row.to}
            </b>
          </div>
        ))}
      </div>
    </>
  )
}

// This subtree remounts when the build, selected target or settings change.
// A stale calculation can neither finish on nor apply to a different build.
function RunSearch({ t, options }: Inputs) {
  const { b } = usePlanner()
  const [progress, setProgress] = useState<SearchProgress>()
  const [result, setResult] = useState<SearchResult>()
  const frame = useRef<number>(0)
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  const start = () => {
    setResult(undefined)
    setProgress({ category: options.categories[0], pass: 1, tested: 0 })
    const plans = searchLoadout(b, t, options)
    const advance = () => {
      const until = performance.now() + 9
      let step = plans.next()
      while (!step.done && performance.now() < until) step = plans.next()
      if (step.done) {
        setResult(step.value)
        setProgress(undefined)
      } else {
        setProgress(step.value)
        frame.current = requestAnimationFrame(advance)
      }
    }
    frame.current = requestAnimationFrame(advance)
  }
  return (
    <>
      <div className="gear-between">
        {progress ? (
          <>
            <span role="status" className="muted">
              {progress.category} · Pass {progress.pass} · {number(progress.tested)} tested
            </span>
            <Button
              size="sm"
              onClick={() => {
                cancelAnimationFrame(frame.current)
                setProgress(undefined)
              }}
            >
              Cancel
            </Button>
          </>
        ) : (
          <>
            <Button variant="primary" onClick={start} disabled={!options.categories.length}>
              <WandSparkles size={16} /> Optimize preset
            </Button>
            <small className="muted">
              {result
                ? 'Review before applying'
                : !options.categories.length
                  ? 'Select at least one available category.'
                  : 'Your build stays unchanged'}
            </small>
          </>
        )}
      </div>
      {result && <LoadoutReview t={t} options={options} result={result} />}
    </>
  )
}
export function PresetOptimizer({ t, options: base }: Inputs) {
  const { b, summary } = usePlanner()
  const [keepHuntingBracket, setKeepHuntingBracket] = useState(false)
  const hunt = huntingOverview(b, summary)
  const [selected, select] = useState<readonly Category[]>(categories)
  const [fillOnly, fill] = useState(false)
  const [buffLimit, setBuffLimit] = useState(1)
  const slots = eligibleSlots(b, fillOnly, buffLimit)
  const counts: Record<Category, number> = {
    Crystals: slots.sockets.length,
    Consumables: slots.groups.length,
    Lightstones: slots.stones.length,
    'Reforge stones': slots.weapons.length,
  }
  const enabled = selected.filter((cat) => counts[cat] > 0)
  const options = { ...base, categories: enabled, fillOnly, keepHuntingBracket, buffLimit }
  const life = options.objective === 'mastery' || options.objective.startsWith('hunting')
  return (
    <>
      <div className="gear-between">
        <h3>Include in search</h3>
        <Switch checked={fillOnly} onChange={fill} label="Fill empty slots only" />
      </div>
      {options.objective === 'huntingExp' && hunt.bracket > 0 && (
        <Switch
          label={
            'Keep Hunting bracket · ' + number(hunt.bracket) + ' mastery (+' + number(hunt.items) + '% extra items)'
          }
          checked={keepHuntingBracket}
          onChange={setKeepHuntingBracket}
        />
      )}
      <div className="gear-options-grid">
        {categories.map((cat) => {
          const count = counts[cat]
          const noun = cat === 'Consumables' ? 'group' : cat === 'Reforge stones' ? 'weapon' : 'slot'
          return (
            <div key={cat}>
              <Check
                checked={!!count && selected.includes(cat)}
                disabled={!count}
                label={cat}
                onChange={(on) => select(on ? [...selected, cat] : selected.filter((s) => s !== cat))}
              />
              <small className="muted">{count + ' ' + noun + (count === 1 ? '' : 's')}</small>
            </div>
          )
        })}
      </div>
      {b.buffsOn && selected.includes('Consumables') && <div className="gear-between">
        <Select label="Buffs per category" value={String(buffLimit)}
          onChange={v=>setBuffLimit(Number(v))}
          options={[1,2,3,4,5,6,7,8].map(n=>({label:String(n),value:String(n)}))} />
        <small className="muted">Larger existing stacks stay equipped.</small>
      </div>}
      {(!b.buffsOn || !canTestSets(b) || !slots.weapons.length) && (
        <Hint>
          {!Object.keys(b.gear).length && (
            <>You can optimize a blank build now. Select gear on the wheel to test more options. </>
          )}
          {!b.buffsOn && (
            <>
              <Link className="gear-source" to={partPaths.consumables}>
                Enable buffs
              </Link>{' '}
              to include consumables.{' '}
            </>
          )}
          {!canTestSets(b) && (
            <>
              Equip two active{' '}
              <Link className="gear-source" to={partPaths.artifacts}>
                artifacts
              </Link>{' '}
              to test lightstone sets.{' '}
            </>
          )}
          {!slots.weapons.length && (
            <>
              Reforges need a free slot on a{' '}
              <Link className="gear-source" to={partPaths.build}>
                Sovereign weapon or Primordial Sol
              </Link>
              .
            </>
          )}
        </Hint>
      )}
      <div className="gear-zone-brief">
        <b>
          {life
            ? objectives[options.objective]
            : t.pvp
              ? t.defender + ' · PvP'
              : (t.zone || 'Custom monster') +
                ' · ' +
                (t.cap ? number(t.cap) + ' AP cap · ' + number(t.carry) + '% excess' : 'Uncapped')}
        </b>
        <small className="muted">
          Two passes compare legal swaps and set bonuses.{' '}
          {life ? 'Combat targets do not affect life-skill goals. ' : ''}The search keeps your equipment and skips
          locked slots. It ignores cost and ownership and may miss better combinations.
        </small>
      </div>
      <RunSearch key={JSON.stringify([b, t, options])} t={t} options={options} />
    </>
  )
}
