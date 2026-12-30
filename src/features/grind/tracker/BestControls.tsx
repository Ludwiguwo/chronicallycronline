import { useMemo, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Accordion, DropdownMenu, Popover, ToggleGroup } from 'radix-ui'
import { FaArrowLeft, FaCaretDown, FaCaretUp, FaChevronDown, FaPencil } from 'react-icons/fa6'
import { Button } from '@/components/ui'
import { useSaved } from '@/lib/state'
import { useGrind } from '../state'
import { Action, FigureInput, Sheet, Tip } from './controls'
import {
  amountIcons,
  amounts,
  benchmarkSchema,
  defaultBenchmark,
  bestPath,
  priceKey,
  tiers,
  tierLabel,
  type Benchmark,
  type BestRow,
} from './best'
import { useTrackerPrices } from './usePrices'
import { number } from './stats'
import { PreviewVideo } from './Video'
import { buffImage } from './rate'

export function useBenchmarks() {
  const { region } = useGrind()
  const prices = useTrackerPrices(region)
  const [params, set] = useSearchParams()
  const [saved, persist] = useSaved('grind.benchmarks.' + region, defaultBenchmark)
  const settings = useMemo(() => {
    const stored = benchmarkSchema.safeParse(saved).data ?? defaultBenchmark
    const tier = tiers.find((t) => t === params.get('tier')) ?? stored.tier
    return { ...stored, tier }
  }, [saved, params])
  function update(patch: Partial<Benchmark>) {
    const next = benchmarkSchema.safeParse({ ...settings, ...patch })
    if (!next.success) return
    persist(next.data)
    if (patch.tier)
      set(
        (prev) => {
          const values = new URLSearchParams(prev)
          values.set('tier', next.data.tier)
          return values
        },
        { replace: true, preventScrollReset: true },
      )
  }
  function custom(row: BestRow, n: number) {
    const personal = { ...settings.personal },
      key = priceKey(row.zone, settings.amount)
    if (n) personal[key] = n
    else delete personal[key]
    update({ personal })
  }
  return { settings, update, custom, prices, params, set }
}
export type Benchmarks = ReturnType<typeof useBenchmarks>

export function TierPicker({ model: m }: { model: Benchmarks }) {
  return (
    <div className="gt-best-tier">
      <small>Tier</small>
      <ToggleGroup.Root
        type="single"
        aria-label="Tier"
        value={m.settings.tier}
        onValueChange={(v) => {
          const tier = tiers.find((t) => t === v)
          if (tier) m.update({ tier })
        }}
      >
        {tiers.map((t) => (
          <ToggleGroup.Item key={t} value={t}>
            {tierLabel(t)}
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
    </div>
  )
}

function AmountIcons({ index }: { index: number }) {
  return amountIcons[index].map((id) => <img key={id} src={buffImage(id)} alt="" />)
}
export function DropControls({ model: m }: { model: Benchmarks }) {
  const { rate, amount } = m.settings
  const [dialog, open] = useState(false)
  const [next, change] = useState(rate)
  return (
    <div className="gt-best-amount">
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Action aria-label={'Drop Amount ' + amount + '%'}>
            <span>{amount}%</span>
            <AmountIcons index={amounts.indexOf(amount)} />
          </Action>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            className="gt-skin gt-menu gt-amount-list"
            align="end"
            sideOffset={4}
            collisionPadding={8}
          >
            <DropdownMenu.Label>
              Drop Amount<small>Drop Amount only affects trash/junk items.</small>
            </DropdownMenu.Label>
            {amounts.map((a, i) => (
              <DropdownMenu.Item key={a} onSelect={() => m.update({ amount: a })} data-active={a === amount}>
                <span>{a}%</span>
                <AmountIcons index={i} />
              </DropdownMenu.Item>
            ))}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <Action
        aria-label={'Drop Rate ' + rate + '%'}
        onClick={() => {
          change(rate)
          open(true)
        }}
      >
        <FaPencil />
        {rate}%
      </Action>
      {dialog && (
        <Sheet title="Drop Rate" close={() => open(false)} initialFocus className="gt-best-rate">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (next <= 500) {
                m.update({ rate: next })
                open(false)
              }
            }}
          >
            <div className="gt-sheet-inner">
              <p>
                Enter the extra item drop rate from your gear and buffs. This changes non-trash drops across all spots
                that allow item collection increases.
              </p>
              <FigureInput label="Drop Rate" value={next} onChange={change} max={500} suffix="%" fraction zero />
              <small>Estimates scale from the recorded +100% rate. The maximum here is +500%.</small>
            </div>
            <div className="gt-sheet-actions">
              <Action type="button" onClick={() => change(100)}>
                Reset
              </Action>
              <Action type="button" onClick={() => open(false)}>
                Cancel
              </Action>
              <Action type="submit" tone="green" disabled={next > 500}>
                Save
              </Action>
            </div>
          </form>
        </Sheet>
      )}
    </div>
  )
}

export function PersonalTrash({ row: r, model: m }: { row: BestRow; model: Benchmarks }) {
  const [open, show] = useState(false)
  const [value, setValue] = useState(0)
  if (m.settings.tier !== 'average') return <span>{number(r.trash)}</span>
  return (
    <Popover.Root
      open={open}
      onOpenChange={(v) => {
        if (v) setValue(r.custom)
        show(v)
      }}
    >
      <Popover.Trigger asChild>
        <Button
          variant="ghost"
          className="gt-custom-trash"
          data-custom={!!r.custom}
          aria-label={'Edit trash per hour for ' + r.zone.spot.name}
        >
          <FaPencil />
          {number(r.trash)}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="gt-skin gt-trash-popover"
          align="end"
          sideOffset={4}
          collisionPadding={8}
          aria-label="Custom trash per hour"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (value <= 1e7) {
                m.custom(r, value)
                show(false)
              }
            }}
          >
            <b>Custom trash/hr</b>
            <small>
              {r.zone.spot.name} · Drop amount {m.settings.amount}%
            </small>
            <FigureInput
              label="Custom trash/hr"
              value={value}
              onChange={setValue}
              placeholder={number(r.defaultTrash)}
              max={1e7}
            />
            <small>Changes every drop and silver total on Average Tier at this drop amount.</small>
            <div>
              <Action
                small
                type="button"
                onClick={() => {
                  m.custom(r, 0)
                  show(false)
                }}
              >
                Reset
              </Action>
              <Action small type="submit" tone="green" disabled={value > 1e7}>
                Save
              </Action>
            </div>
          </form>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
export function Sortable({
  label,
  active,
  ascending,
  sort,
}: {
  label: string
  active: boolean
  ascending: boolean
  sort: () => void
}) {
  return (
    <th aria-sort={active ? (ascending ? 'ascending' : 'descending') : 'none'}>
      <Button variant="ghost" onClick={sort}>
        {label}
        {active && !ascending ? <FaCaretDown /> : <FaCaretUp />}
      </Button>
    </th>
  )
}

export function ReturnToList({ zone = false }: { zone?: boolean }) {
  const { state } = useLocation()
  const back = typeof state?.bestFrom === 'string' && state.bestFrom.startsWith(bestPath) ? state.bestFrom : bestPath
  return (
    <Action asChild square aria-label={zone ? 'Back to spot' : 'Back to Best Grind Spots'}>
      <Link to={back} state={state?.bestParent}>
        <FaArrowLeft />
      </Link>
    </Action>
  )
}

export const introId = 'uThLQw6zJug'
const answers = [
  [
    'What is the difference between Average, High and Top Tier?',
    'Average comes from community sessions at the spot. Garmoth moderators set High for experienced players around the AP cap and Top for exceptional runs. Missing targets use the next available tier.',
  ],
  [
    'Can I use my own trash per hour instead of the average?',
    'On Average Tier, select the pencil by a spot’s trash count. Enter how much you earn per hour at this drop amount. Your choice stays private and scales all drops for that spot. Reset restores the measured average.',
  ],
  [
    'How do I filter the list?',
    'Open the funnel to include a trait, select it again to exclude it and a third time to clear it. The icon groups use the first matching filter group, starting with monster types. Category and Marni filters narrow the results further. AP and DR allow a 50-point margin.',
  ],
  [
    'Can I find which spots drop a specific item?',
    'Use the search box for a spot name or select an item suggestion. Selecting more than one item returns spots that drop any of them. Remove a filter with its × button.',
  ],
  [
    'Where does the data come from?',
    'The estimates use the public EU tracker tables captured on December 30, 2026. A newer market quote for your region or an enabled custom price changes the valuation. The reported hours and loot frequencies come from the captured sample.',
  ],
  [
    'What time period does the data cover?',
    'Check the calendar at the right of each row for its dates. A reset badge marks a spot whose tracking window changed following an update. Select a spot to compare periods.',
  ],
  [
    'What do the drop rate and drop amount settings do?',
    'Drop amount changes the trash quantity. Drop rate changes the frequency of other items. These estimates leave your saved sessions intact.',
  ],
  [
    'Can I share my filtered view with someone?',
    'Copy the address bar to share the tier, search, filters and sort order. Each reader uses their own region, drop settings, custom prices and trash counts.',
  ],
]
export function TierHelp({ close }: { close: () => void }) {
  return (
    <Sheet title="Average, High and Top Tier" className="gt-tier-help" close={close}>
      <div className="gt-sheet-inner">
        <h3>Where do the Average Tier numbers come from?</h3>
        <p>
          Recorded sessions provide each spot’s hourly trash, loot and income. The sample dates appear at the end of
          each row.
        </p>
        <h3>Where do High and Top Tier come from?</h3>
        <p>
          Garmoth moderators review high-performance runs and set trash goals per spot. Spots without a target fall back
          to the next available tier.
        </p>
        <h3>High Tier</h3>
        <p>A goal for experienced players near the spot’s AP cap.</p>
        <h3>Top Tier</h3>
        <p>An exceptional run with strong gear and a class suited to the spot.</p>
        <h3>Does my own trash/hr change them?</h3>
        <p>Personal trash only changes Average Tier.</p>
        <h3>Can I use my own trash/hr?</h3>
        <p>{answers[1][1]}</p>
      </div>
    </Sheet>
  )
}
export function Guide({ play }: { play: (id: string) => void }) {
  return (
    <div className="gt-best-faq">
      <section>
        <h2>Video guide</h2>
        <p>Garmoth’s guide covers tiers, filters and custom trash per hour.</p>
        <PreviewVideo id={introId} title="Best Grind Spots guide" play={play} />
        <a target="_blank" rel="noopener noreferrer" href={'https://youtu.be/' + introId}>
          Watch on YouTube
        </a>
      </section>
      <section>
        <h2>Frequently asked questions</h2>
        <Accordion.Root type="multiple">
          {answers.map(([question, answer]) => (
            <Accordion.Item key={question} value={question}>
              <Accordion.Header>
                <Accordion.Trigger>
                  {question}
                  <FaChevronDown />
                </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Content>{answer}</Accordion.Content>
            </Accordion.Item>
          ))}
        </Accordion.Root>
      </section>
    </div>
  )
}
export function Sources({ model }: { model: Benchmarks }) {
  return (
    <footer className="gt-best-sources">
      <Tip text="The published hours and spot averages are a dated sample. Prices include your active regional and custom quotes.">
        <span tabIndex={0}>
          Garmoth sample · Dec 30, 2026 · {model.settings.archive ? 'Recorded EU' : model.prices.book.region} prices
        </span>
      </Tip>
      <Button
        variant="ghost"
        aria-pressed={!!model.settings.archive}
        onClick={() => model.update({ archive: !model.settings.archive })}
      >
        {model.settings.archive ? 'Use regional prices' : 'Use recorded EU prices'}
      </Button>
      <Link to={bestPath + '?view=zones'}>Zone tools, loot &amp; Agris</Link>
      <Link to="/grind-tracker/custom-prices">Custom prices</Link>
    </footer>
  )
}
