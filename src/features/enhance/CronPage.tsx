import { simulationPaths } from './lab/bridge'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowUpRight, Coins, Gem, Search, Shirt } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Empty, Input, PageTitle, Select, Tabs } from '@/components/ui'
import { useSaved } from '@/lib/state'
import { silver } from '@/lib/format'
import { gear, lines, ranks, stageLabel, type Gear, type Step } from './gear'
import { equipment, getEquipment, linkedEquipment } from './equipment'
import { GearIcon } from './items'
import { PriceInput, usePrices } from './market'
import { cronBudget, outfitBudget, VENDOR_CRON } from './prices'
import { Figure, guide, Metric, More, Notes, NumberField, patch, Source } from './shared'
import { useTooltipCrons } from './tooltipCrons'
import { stagePreset } from './planning'
import { AddToPlan } from './PlanTransfer'

const groups = ['All gear', 'Weapon', 'Armor', 'Accessory', 'Life skill'].map((value) => ({ value, label: value }))
const rows = equipment.map((piece) => ({ value: piece.id, label: piece.name }))
const targets = ranks.slice(2)
const protectable = (step: Step) => step.cron > 0 || step.manualCron
const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')
const outfitParts = [
  { label: 'Premium set', count: 993 },
  { label: 'Helmet', count: 108 },
  { label: 'Armor', count: 261 },
  { label: 'Gloves or shoes', count: 87 },
  { label: 'Main weapon', count: 162 },
  { label: 'Sub-weapon', count: 96 },
  { label: 'Awakening weapon', count: 192 },
]

export function CronPage() {
  const [search, updateSearch] = useSearchParams()
  const linked = linkedEquipment(search)
  const preview = linked && protectable(linked.step) ? linked : undefined
  const [stored, save] = useSaved('enhance.cron', { id: 'blackstar-0', rank: 5, owned: 0, attempts: 1 })
  const values = preview ? { ...stored, id: preview.piece.id, rank: preview.step.target } : stored
  function set(changes: Partial<typeof stored>) {
    save({ ...values, ...changes })
    if (preview) updateSearch({}, { replace: true })
  }
  const [outfit, setOutfit] = useSaved('enhance.outfit', { cost: 0, count: 993 })
  const [filter, setFilter] = useState('All gear')
  const [query, setQuery] = useState('')
  const [display, setDisplay] = useState('stones')
  const { owned, attempts } = values
  const piece = getEquipment(values.id)
  const tooltip = useTooltipCrons()
  const options = piece.steps.filter(protectable)
  const step = options.find((s) => s.target === values.rank) ?? options[0]
  const crons = tooltip.get(piece, step)
  const book = usePrices(['cron'])
  const unit = book.get('cron').value ?? VENDOR_CRON
  const total = cronBudget(crons, attempts, owned, unit)
  const covered = crons ? Math.floor(owned / crons) : 0
  const purchase = outfitBudget(total.purchase, outfit.count, outfit.cost)
  const planned = stagePreset(piece, step, crons)
  planned.settings.limit = attempts
  // Keep the familiar cost table compact. Searches and deep links also
  // include exact weapon models sharing these profiles.
  const table = normalize(query) ? equipment : gear.includes(piece) ? gear : [piece, ...gear]
  const matching = table.filter(
    (p) =>
      (filter === 'All gear' || p.group === filter) && normalize(p.name + p.title + p.group).includes(normalize(query)),
  )
  const perCron = Math.round(outfit.cost / Math.max(1, outfit.count))
  const choose = (p: Gear, rank: number) => {
    const target = p.steps.find((s) => s.target === rank && protectable(s)) ?? p.steps.find(protectable)!
    set({ id: p.id, rank: target.target })
  }
  const quote = simulationPaths(
    piece.id,
    step.target,
    search.get('item'),
    '/cron-stones-cost?gear=' + piece.id + '&target=' + step.target,
  )
  const link = '/enhancing-simulator?gear=' + piece.id + '&target=' + step.target
  return (
    <>
      <PageTitle
        title="Cron Stone Cost"
        description="Budget protection for a target tier and compare equipment."
        actions={
          <>
            {quote && (
              <Button asChild>
                <Link to={quote.cost}>
                  Enhancement costs
                  <ArrowUpRight size={16} />
                </Link>
              </Button>
            )}
            <AddToPlan upgrade={planned} disabled={!crons} />
            <Button asChild>
              <Link to={link}>
                Simulate this attempt
                <ArrowUpRight size={16} />
              </Link>
            </Button>
          </>
        }
      />
      {preview && (
        <div className="enh-preview">
          <p>Previewing a linked upgrade. Change the plan to keep it.</p>
          <Button size="sm" variant="ghost" onClick={() => updateSearch({}, { replace: true })}>
            Return to saved plan
          </Button>
        </div>
      )}
      <div className="enh-two">
        <section className="panel enh-section">
          <h2>
            <Gem size={18} />
            Protection plan
          </h2>
          <div className="enh-cron-piece">
            <GearIcon piece={piece} size={42} />
            <Select
              label="Item"
              value={piece.id}
              options={rows}
              onChange={(id) => choose(getEquipment(id), step.target)}
            />
            <Select
              label="Upgrade"
              value={String(step.target)}
              options={options.map((s) => ({ value: String(s.target), label: stageLabel(piece, s) }))}
              onChange={(v) => choose(piece, Number(v))}
            />
          </div>
          {step.manualCron && (
            <div className="enh-form-grid">
              <NumberField
                label="Cron count from tooltip"
                value={crons}
                max={99999}
                onChange={(n) => {
                  tooltip.set(piece, step, n)
                  if (preview) set({})
                }}
              />
              <p className="enh-hint">
                Saved for this item and tier in both calculators. Enter zero to clear the count.
              </p>
            </div>
          )}
          <div className="enh-form-grid">
            <NumberField
              label="Attempts to budget"
              value={attempts}
              min={1}
              max={1000}
              buttons
              onChange={(n) => set({ ...values, attempts: n })}
            />
            <NumberField
              label="Owned Cron Stones"
              value={owned}
              max={99999999}
              onChange={(n) => set({ ...values, owned: n })}
            />
          </div>
          {!!crons && (
            <div className="row">
              <Button
                size="sm"
                disabled={!covered || attempts === Math.min(covered, 1000)}
                onClick={() => set({ attempts: Math.min(covered, 1000) })}
              >
                Use owned · {silver(Math.min(covered, 1000))} {covered === 1 ? 'attempt' : 'attempts'}
              </Button>
              <Button size="sm" disabled={attempts === step.pity} onClick={() => set({ attempts: step.pity })}>
                Budget to Anvil · {silver(step.pity)}
              </Button>
            </div>
          )}
          <PriceInput book={book} id="cron" />
          <More title="Price Crons from outfits">
            <p className="enh-hint">
              Use the current outfit tooltip. Presets below use the September 2023 extraction quantities.
            </p>
            <div className="row">
              {outfitParts.map((part) => (
                <Button size="sm" key={part.label} onClick={() => setOutfit({ ...outfit, count: part.count })}>
                  {part.label} · {part.count}
                </Button>
              ))}
            </div>
            <div className="enh-form-grid">
              <NumberField
                label="Outfit price"
                max={99999999999}
                value={outfit.cost}
                onChange={(cost) => setOutfit({ ...outfit, cost })}
              />
              <NumberField
                label="Crons extracted"
                min={1}
                max={99999}
                value={outfit.count}
                onChange={(count) => setOutfit({ ...outfit, count })}
              />
            </div>
            <div className="row">
              <Button
                disabled={!perCron || perCron > 100000000}
                onClick={() => {
                  book.setPrice('cron', perCron)
                  toast.success('Outfit price applied to Cron Stones')
                }}
              >
                <Shirt size={15} />
                Use {silver(perCron)} per Cron
              </Button>
              <Source href={patch(5932)}>Outfit yields</Source>
            </div>
          </More>
        </section>
        <section className="panel enh-section enh-result">
          <h2>
            <Coins size={18} />
            {piece.name}
          </h2>
          {!crons ? (
            <Empty
              title="Enter a Cron count"
              description="The Tuvala guide does not list this upgrade cost. Use the count in your enhancement window to price the plan."
            />
          ) : (
            <>
              <div className="enh-inline-stats">
                <Metric name="Cron Stones needed" accent detail={silver(crons) + ' per attempt'}>
                  {silver(total.total)}
                </Metric>
                <Metric name="Silver to spend" detail={silver(total.purchase) + ' stones to buy'}>
                  <Figure n={total.spent} />
                </Metric>
              </div>
              <dl className="enh-list">
                <div>
                  <dt>Protection per attempt</dt>
                  <dd>
                    <Figure n={crons * unit} compact={false} />
                  </dd>
                </div>
                <div>
                  <dt>
                    All {attempts} attempt{attempts === 1 ? '' : 's'}
                  </dt>
                  <dd>
                    <Figure n={total.value} compact={false} />
                  </dd>
                </div>
                <div>
                  <dt>Protected attempts from owned stones</dt>
                  <dd>{silver(covered)}</dd>
                </div>
                <div>
                  <dt>Unused stones if fully spent</dt>
                  <dd>{silver(Math.max(0, owned - total.total))}</dd>
                </div>
                <div>
                  <dt>From zero pity to guarantee</dt>
                  <dd>{silver(crons * step.pity)} Crons</dd>
                </div>
              </dl>
              <p className="enh-hint">
                This fixed budget counts every attempt you enter. The upgrade plan stops at a tier change or full Anvil
                and keeps a separate inventory. Budget to Anvil starts at zero Agris. The guaranteed roll needs no
                protection.
              </p>
              {!purchase && total.purchase > 0 && (
                <p className="enh-hint">
                  Enter an outfit price under Price Crons from outfits to compare whole extractions and blacksmith
                  purchases.
                </p>
              )}
            </>
          )}
          <Source href={guide(piece.source)}>Gear guide</Source>
        </section>
      </div>
      {purchase && total.purchase > 0 && (
        <section className="panel enh-section">
          <div className="enh-section-head">
            <h2>
              <Shirt size={18} />
              How to buy {silver(total.purchase)} Crons
            </h2>
            <span className="muted">
              {silver(outfit.cost)} silver for {silver(outfit.count)} Crons per extraction
            </span>
          </div>
          <div className="enh-inline-stats">
            <Metric name="Blacksmith only" detail="3,000,000 silver each">
              <Figure n={purchase.blacksmith} />
            </Metric>
            <Metric
              name="Outfit items only"
              detail={silver(purchase.whole) + ' extractions · ' + silver(purchase.extra) + ' spare Crons'}
            >
              {purchase.wholeCost == null ? (
                <span title={(BigInt(purchase.whole) * BigInt(outfit.cost)).toLocaleString('en-US') + ' silver'}>
                  {silver(purchase.whole * outfit.cost, true)}
                </span>
              ) : (
                <Figure n={purchase.wholeCost} />
              )}
            </Metric>
            <Metric name="Lowest spend" accent detail={silver(purchase.saving) + ' saved vs blacksmith'}>
              <Figure n={purchase.cost} />
            </Metric>
          </div>
          <p>
            {purchase.outfits > 0 && (
              <>
                Extract {silver(purchase.outfits)} outfit {purchase.outfits === 1 ? 'item' : 'items'}.{' '}
              </>
            )}
            {purchase.stones > 0 && (
              <>
                Buy {silver(purchase.stones)} Cron {purchase.stones === 1 ? 'Stone' : 'Stones'} from the
                blacksmith.{' '}
              </>
            )}
            {purchase.surplus > 0 && <>You’ll have {silver(purchase.surplus)} spare Crons.</>}
          </p>
          <p className="enh-hint">
            Uses whole items at your entered price after deducting owned stones. This comparison assumes enough outfits
            are available. It leaves your saved Cron unit price unchanged.
          </p>
        </section>
      )}
      <section className="panel enh-reference">
        <div className="enh-section-head">
          <h2>Cron costs by target tier</h2>
          <Tabs
            value={display}
            onChange={setDisplay}
            options={[
              { value: 'stones', label: 'Stones' },
              { value: 'silver', label: 'Silver' },
            ]}
            aria-label="Cost units"
          />
        </div>
        <div className="enh-filters">
          <Tabs value={filter} onChange={setFilter} options={groups} aria-label="Equipment type" />
          <div className="enh-search">
            <Search size={16} aria-hidden />
            <Input
              type="search"
              aria-label="Search equipment"
              placeholder="Search equipment"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
        <div className="enh-legend">
          {matching.length} items · Select a value to update the plan. Set adds a missing tooltip count. An asterisk
          marks your entry. Dashes mark unavailable tiers.
        </div>
        {matching.length === 0 ? (
          <Empty title="No matching equipment" description="Try another gear family or a shorter name.">
            <Button
              onClick={() => {
                setFilter('All gear')
                setQuery('')
              }}
            >
              Clear filters
            </Button>
          </Empty>
        ) : (
          <div className="table-scroll enh-table-wrap">
            <table className="data-table enh-table enh-cron-table">
              <thead>
                <tr>
                  <th>Equipment</th>
                  {targets.map((t) => (
                    <th key={t}>{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matching.map((p) => (
                  <tr key={p.id} className={p.id === piece.id ? 'enh-current' : ''}>
                    <th scope="row">
                      <div className="enh-item-name">
                        <GearIcon piece={p} size={28} />
                        {p.name}
                      </div>
                    </th>
                    {targets.map((label, i) => {
                      const target = p.steps.find((s) => s.target === i + 2)
                      if (!target || !protectable(target))
                        return (
                          <td key={label} className="muted">
                            —
                          </td>
                        )
                      const quantity = tooltip.get(p, target)
                      const selected = p.id === piece.id && target.target === step.target
                      const details = quantity
                        ? silver(quantity) + ' Cron Stones · ' + silver(quantity * unit) + ' silver'
                        : 'Set Cron count from tooltip'
                      return (
                        <td key={label}>
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-pressed={selected}
                            title={stageLabel(p, target) + ' · ' + details}
                            aria-label={p.name + ', ' + stageLabel(p, target) + ', ' + details}
                            onClick={() => choose(p, target.target)}
                          >
                            {!quantity
                              ? 'Set'
                              : (display === 'stones' ? silver(quantity) : silver(quantity * unit, true)) +
                                (target.manualCron ? '*' : '')}
                          </Button>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <Notes>
        <Source href={patch(5932)}>Blacksmith · 3,000,000 silver</Source> PC reference checked 28 Dec 2026.{' '}
        {lines.length} equipment families. Boss armor, Blackstar and Slumbering Origin use curated client values.
        Confirm these counts in game.
      </Notes>
    </>
  )
}
