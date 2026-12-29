import { useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Check, ChevronRight, CopyPlus } from 'lucide-react'
import { Button, Empty, ItemIcon, Select, Switch, Tabs } from '@/components/ui'
import { apBrackets, nextBracket } from '@/features/enhance/brackets'
import { silver } from '@/lib/format'
import { defenseMilestones } from './enhancing'
import { maxBuilds, uniqueId, type Build } from './build'
import { zones } from './combat'
import {
  equipmentName,
  enhanceMark,
  pieceByKey,
  pieceIcon,
  pieceLabel,
  slotNames,
  stages,
  type Piece,
} from './equipment'
import { possibleEnhancements } from './optimizer'
import { lookupPiece } from './pricing'
import { usePrices, type Prices } from './usePrices'
import { AttemptBreakdown, PriceButton } from './MaterialPrices'
import { upgradeMaterials } from './materialCosts'
import {
  ChangeNumber,
  Hint,
  Meter,
  Numeric,
  PriceNote,
  ScoreStrip,
  Source,
  TitleRow,
  options,
  route,
  usePlanner,
} from './shared'
import { AnalysisLoadout } from './ComparisonWorkspace'
import { ComparisonBrackets } from './ComparisonBrackets'
import {
  attackFor,
  exactAttack,
  firstGoal,
  meetsGoal,
  milestones,
  planUpgrade,
  routePriceRequests,
  stepQuote,
  unrecordedRewards,
  upgradeGap,
  type UpgradeGoal,
  type UpgradeStep,
  type WeaponMode,
} from './comparisonUpgrade'

function NextUpgrades({ next, prices }: { next: ReturnType<typeof possibleEnhancements>; prices: Prices }) {
  const { b, summary: s, change } = usePlanner()
  return (
    <section className="panel ga-panel">
      <TitleRow>Next level by slot</TitleRow>
      {next.length ? (
        <>
          <div className="table-scroll">
            <table className="ga-route-table">
              <thead>
                <tr>
                  <th>Next upgrade</th>
                  <th>Active AP</th>
                  <th>DP</th>
                  <th>Monster AP</th>
                  <th>Item price</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {next.map((row) => {
                  const { price } = lookupPiece(row.to, b.cls, prices.book)
                  const icon = pieceIcon(row.to, b.cls)
                  return (
                    <tr key={row.slot}>
                      <td>
                        <div className="ga-upgrade-item">
                          {icon && <ItemIcon id={icon} name={row.name} size={34} />}
                          <span>
                            <b>{slotNames[row.slot]}</b>
                            <small>{row.name}</small>
                          </span>
                        </div>
                      </td>
                      <td>
                        <ChangeNumber value={row.summary.sheet - s.sheet} />
                      </td>
                      <td>
                        <ChangeNumber value={row.summary.dp - s.dp} />
                      </td>
                      <td>
                        <ChangeNumber value={row.summary.pve - s.pve} />
                      </td>
                      <td>{price !== undefined ? silver(price, true) : '—'}</td>
                      <td>
                        <Button size="sm" onClick={() => change(row.build, 'Enhancement applied')}>
                          Apply
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <small className="muted">
            Item prices are outright purchases. Manual prices and Caphras reset when enhancement changes.
          </small>
        </>
      ) : (
        <Empty
          title="No listed upgrades"
          description="Equip a piece below its highest listed stage or start with the suggested gear above."
        />
      )}
    </section>
  )
}

const level = (p: Piece) => (p.level < 0 ? enhanceMark(p) : (stages[p.level] ?? enhanceMark(p)))
function RouteTable({
  steps,
  prices,
  mode,
  method,
  protect,
}: {
  steps: UpgradeStep[]
  prices: Prices
  mode: WeaponMode
  method: 'attempt' | 'purchase'
  protect: boolean
}) {
  const { b, change } = usePlanner()
  const both = mode === 'Both'
  return (
    <div className="table-scroll ga-steps">
      <table className="ga-route-table ga-upgrades">
        <thead>
          <tr>
            <th>#</th>
            <th>Item</th>
            <th>Level</th>
            <th>{mode === 'Awakening' ? 'AAP' : 'AP'}</th>
            {both && <th>AAP</th>}
            <th>DP</th>
            <th>After</th>
            <th>Silver</th>
            <th>Per point</th>
            <th aria-label="Apply" />
          </tr>
        </thead>
        <tbody>
          {steps.map((row, i) => {
            const item = pieceByKey.get(row.to.key)!
            const name = equipmentName(item, b.cls)
            const art = pieceIcon(row.to, b.cls)
            const cost = stepQuote(row, mode, prices.book, method, protect)
            const quote = cost.cost === undefined ? '—' : silver(cost.cost, true)
            const after = row.summary
            const ap =
              mode === 'Both'
                ? exactAttack(after, 'Succession') + '/' + exactAttack(after, 'Awakening')
                : exactAttack(after, mode)
            const stage =
              row.kind === 'enhancement' && row.from ? level(row.from) + ' → ' + level(row.to) : level(row.to)
            const delta = mode === 'Awakening' ? row.delta.aap : row.delta.ap
            return (
              <tr key={row.slot + '-' + i} data-kind={row.kind}>
                <td>{i + 1}</td>
                <td>
                  <div className="ga-upgrade-item">
                    {art && <ItemIcon id={art} name={name} size={35} />}
                    <span>
                      <b>{name}</b>
                      {row.kind === 'starter' ? (
                        <small>Hyperboost · {slotNames[row.slot]}</small>
                      ) : row.kind === 'replacement' ? (
                        <small>{row.from ? 'Replaces ' + pieceLabel(row.from, b.cls) : slotNames[row.slot]}</small>
                      ) : (
                        <small>{slotNames[row.slot]}</small>
                      )}
                    </span>
                  </div>
                </td>
                <td>
                  {stage}
                  {row.stage && <small>Base {Number(row.stage.step.base.toFixed(5))}%</small>}
                </td>
                <td>{delta ? <ChangeNumber value={delta} /> : '—'}</td>
                {both && <td>{row.delta.aap ? <ChangeNumber value={row.delta.aap} /> : '—'}</td>}
                <td>{row.delta.dp ? <ChangeNumber value={row.delta.dp} /> : '—'}</td>
                <td>
                  {ap} · {after.dp}
                </td>
                <td
                  title={
                    cost.source + (cost.cost !== undefined ? ' · ' + silver(cost.cost) + ' silver' : ' · No quote')
                  }
                >
                  {cost.url ? (
                    <Link className="gear-source" to={cost.url}>
                      {quote}
                    </Link>
                  ) : (
                    quote
                  )}
                  {cost.cost !== undefined && <small>{cost.source === 'One attempt' ? '1 roll' : 'Buy'}</small>}
                </td>
                <td>{cost.perPoint !== undefined ? silver(cost.perPoint, true) : '—'}</td>
                <td>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={i ? 'Apply through ' + (i + 1) : 'Apply step'}
                    title={'Apply through step ' + (i + 1)}
                    onClick={() => change(row.build, 'Applied through step ' + (i + 1))}
                  >
                    <Check size={15} />
                  </Button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function UpgradePath() {
  const { b, summary: s, library, insert } = usePlanner()
  const [selectedMode, setMode] = useState<WeaponMode>()
  const mode = selectedMode ?? b.spec
  const [custom, setCustom] = useState<UpgradeGoal>()
  const [zone, setZone] = useState('')
  const [fill, setFill] = useState(true)
  const [replace, setReplace] = useState(false)
  const [method, setMethod] = useState<'attempt' | 'purchase'>('attempt')
  const [protect, setProtect] = useState(false)
  const goal = custom ?? firstGoal(s, mode)
  const { ap, dp } = goal
  const gap = upgradeGap(s, goal, mode)
  const plan = useMemo(() => planUpgrade(b, { ap, dp, mode, fill, replace }), [b, ap, dp, mode, fill, replace])
  const next = useMemo(() => possibleEnhancements(b), [b])
  const prices = usePrices(routePriceRequests(b, plan.steps, next))
  const steps = plan.steps
  const currentAP = attackFor(s, mode)
  const apLabel = mode === 'Both' ? 'AP & AAP' : mode === 'Awakening' ? 'AAP' : 'AP'
  function target(goal: UpgradeGoal, name = '') {
    setCustom(goal)
    setZone(name)
  }
  function copy(build: Build) {
    insert({ ...build, name: b.name.slice(0, 51) + ' · upgraded', id: uniqueId() })
  }
  const hasStarter = steps.some((o) => o.kind === 'starter')
  const hasChanges = steps.some((o) => o.kind === 'replacement' && o.from)
  const rewards = unrecordedRewards(b)
  const checkLogs = (plan.gap.ap > 0 && rewards.ap > 0) || (plan.gap.dp > 0 && rewards.dp > 0)
  return (
    <div className="ga-analysis">
      <div className="ga-planner">
        <aside className="ga-stack">
          <AnalysisLoadout
            heading={
              <Tabs
                value={mode}
                aria-label="Upgrade weapons"
                onChange={(v) => setMode(v as WeaponMode)}
                options={options(['Both', 'Awakening', 'Succession'])}
              />
            }
          />
          <section className="panel ga-panel">
            <TitleRow>Target stats</TitleRow>
            <Select
              label="Use a monster zone"
              value={zone}
              onChange={(v) => {
                const z = zones.find((z) => z.name === v)
                target(z ? { ap: z.ap, dp: z.dp ?? s.dp } : goal, v)
              }}
              options={[
                { value: '', label: 'Custom target' },
                ...zones.filter((z) => z.dp !== undefined).map((z) => ({ value: z.name, label: z.name })),
              ]}
            />
            <div className="gear-fields">
              <Numeric label={'Target ' + apLabel} max={1000} value={ap} onChange={(n) => target({ ap: n, dp })} />
              <Numeric label="Target DP" max={1000} value={dp} onChange={(n) => target({ ap, dp: n })} />
            </div>
            <small className="muted">
              {gap.ap} {apLabel} and {gap.dp} DP needed
            </small>
            <div className="gear-between">
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  target({
                    ap: nextBracket(apBrackets, currentAP)?.[0] ?? currentAP,
                    dp: nextBracket(defenseMilestones, s.dp)?.[0] ?? s.dp,
                  })
                }
              >
                Use next brackets
              </Button>
              <Button size="sm" asChild>
                <Link to={route('brackets')}>
                  Brackets <ChevronRight size={14} />
                </Link>
              </Button>
            </div>
            <Switch checked={fill} onChange={setFill} label="Fill empty slots with starter gear" />
            <Switch checked={replace} onChange={setReplace} label="Allow equipment replacements" />
            {mode === 'Both' && (
              <small className="muted">Both weapons must reach the AP goal. Progress uses the lower AP value.</small>
            )}
          </section>
          <AttemptBreakdown stages={upgradeMaterials(b)} prices={prices} />
        </aside>
        <div className="ga-stack">
          <section className="panel ga-panel">
            <header className="ga-page-heading">
              <h2>Upgrade Path</h2>
              <div className="ga-controls-row">
                <PriceButton />
                <Source id={262}>Gear progression</Source>
              </div>
            </header>
            <div className="ga-milestones" role="group" aria-label="Upgrade goals">
              {milestones.map((g) => {
                const done = meetsGoal(s, g, mode)
                return (
                  <Button
                    key={g.name}
                    size="sm"
                    variant="ghost"
                    aria-pressed={ap === g.ap && dp === g.dp}
                    data-reached={done}
                    onClick={() => target(g)}
                  >
                    <span>
                      {g.name}
                      {done && <Check size={12} />}
                    </span>
                    <Meter
                      label={g.name + ' progress'}
                      value={Math.min(g.ap, currentAP) + Math.min(g.dp, s.dp)}
                      max={g.ap + g.dp}
                    />
                    <small>
                      <span>{g.ap} AP</span>
                      <span>{g.dp} DP</span>
                    </small>
                  </Button>
                )
              })}
            </div>
            {hasStarter && (
              <Hint>
                The first steps fill empty slots with the Hyperboost reference gear. Check reward eligibility before
                counting on it. No reward or free price is assumed.
              </Hint>
            )}
            {hasChanges && (
              <Hint>
                Replacement steps change gear families and can change set bonuses. Review the projected build before
                applying.
              </Hint>
            )}
            <div className="gear-between">
              <h3>Enhancement route</h3>
              <Tabs
                aria-label="Route prices"
                value={method}
                onChange={(v) => setMethod(v as typeof method)}
                options={[
                  { value: 'attempt', label: 'One attempt' },
                  { value: 'purchase', label: 'Purchase price' },
                ]}
              />
              {method === 'attempt' && <Switch label="Protected attempts" checked={protect} onChange={setProtect} />}
            </div>
            {steps.length > 0 && (
              <>
                <RouteTable steps={steps} prices={prices} mode={mode} method={method} protect={protect} />
                <PriceNote prices={prices} />
                <small className="muted">
                  {method === 'attempt'
                    ? 'One roll uses simulator materials for supported stages, before any failures or repairs. Other rows use a purchase quote.'
                    : 'Each quote buys that item outright. Rows are alternatives to enhancing.'}{' '}
                  Unpriced steps show a dash. Per point uses{' '}
                  {mode === 'Both' ? 'average AP and AAP' : 'the selected AP'} plus DP.
                </small>
                <div className="gear-between">
                  <h3>Projected build · {steps.length} steps</h3>
                  <Button size="sm" disabled={library.builds.length >= maxBuilds} onClick={() => copy(plan.build)}>
                    <CopyPlus size={14} />
                    Save projected build
                  </Button>
                </div>
                <ScoreStrip compact s={plan.summary} />
              </>
            )}
            {plan.reached ? (
              <div className="row gear-positive">
                <Check size={15} />
                {steps.length ? 'Target reached by this route.' : 'You already meet this target.'}
              </div>
            ) : (
              <Hint>
                The listed stages leave {plan.gap.ap} {apLabel} and {plan.gap.dp} DP to reach the goal.{' '}
                {!fill && !Object.keys(b.gear).length ? (
                  <Button size="sm" variant="ghost" onClick={() => setFill(true)}>
                    Preview starter gear
                  </Button>
                ) : !replace ? (
                  <Button size="sm" variant="ghost" onClick={() => setReplace(true)}>
                    Include equipment changes
                  </Button>
                ) : (
                  <>
                    Try different{' '}
                    <Link className="gear-source" to="/character/default">
                      equipment
                    </Link>
                    .
                  </>
                )}
                {checkLogs && (
                  <span>
                    {' '}
                    Unchecked{' '}
                    <Link className="gear-source" to={route('journals')}>
                      family rewards
                    </Link>{' '}
                    list up to {rewards.ap} AP and {rewards.dp} DP. Verify completion before counting them.
                  </span>
                )}
              </Hint>
            )}
            <small className="muted">
              The route minimizes the remaining AP and DP gap, then the number of stages per weapon plan. Higher base
              chances appear first when the order permits. Prices exclude failed attempts. Applying an enhancement
              clears its manual price and Caphras level.
            </small>
          </section>
          <NextUpgrades next={next} prices={prices} />
        </div>
      </div>
    </div>
  )
}

export default function UpgradePage() {
  const { pathname } = useLocation()
  return pathname.replace(/\/+$/, '').endsWith('/brackets') ? <ComparisonBrackets /> : <UpgradePath />
}
