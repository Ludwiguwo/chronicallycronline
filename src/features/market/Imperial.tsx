import { lazy, Suspense, useMemo, useState } from 'react'
import { ChefHat, Copy, FlaskConical, PackageCheck, Pencil, ScanText, ShoppingBasket } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Check, Empty, ItemIcon, Modal, Select, Tabs } from '@/components/ui'
import { silver } from '@/lib/format'
import { useSaved } from '@/lib/state'
import { masteries } from '@/features/enhance/mastery'
import { Amount, Finder, ItemLink, MarketLoading, Stat, useFilters, useMarket } from './common'
import type { ItemIdentity } from '@/lib/marketDirectory'
import { allowance, boxPayout, deliveryComparison, standardTax, type TaxSettings } from './math'
import { matches, tone, type Listing } from './model'
import {
  boxValues,
  cookingQuantity,
  communityQuantity,
  cookingReference,
  grades,
  packaging,
  recipes,
  substitution,
  type Recipe,
  type Trade,
  type RecipeOverride as Override,
  type RecipeOverrides as Overrides,
} from './recipes'
import { deliveryPlan } from './plan'
import { addQuantities } from './recipeImport'

const RecipeReader = lazy(() => import('./RecipeReader'))
type TradeConfig = { mastery: number; grade: number }
const initial: TradeConfig = { mastery: 0, grade: 5 }
const noEdits: Overrides = {}
const tradeOptions = [
  {
    label: (
      <>
        <ChefHat size={17} /> Cooking
      </>
    ),
    value: 'cooking',
  },
  {
    label: (
      <>
        <FlaskConical size={17} /> Alchemy
      </>
    ),
    value: 'alchemy',
  },
]
const gradeOptions = grades.map((label, i) => ({ label, value: String(i) }))
export function bonusOptions(trade: Trade) {
  const table = masteries[trade]
  const column = table.effects.indexOf('Imperial profit') + 1
  if (!column) return []
  return table.rows.map((row, i) => {
    const lower = row[0]
    const upper = table.rows[i + 1]?.[0]
    return {
      value: String(row[column]),
      label: silver(lower) + (upper ? '–' + silver(upper - 1) : '+') + ' · ' + row[column] + '%',
    }
  })
}
const packOptions = [
  { label: 'Single boxes', value: 'single' },
  { label: 'Packs of 10', value: '10' },
  { label: 'Packs of 100', value: '100' },
]
type Choice = Recipe & {
  community: boolean
  item: ItemIdentity
  quote?: Listing
  cost?: number
  enough: boolean
  net: number | null
  required: number
  afterPacking: number | null
  available: number
  unitProfit?: number
}
type PurchaseChoice = Choice & { quote: Listing; cost: number; unitProfit: number }
function purchasable(entry: Choice): entry is PurchaseChoice {
  return !!entry.quote && entry.cost !== undefined && entry.unitProfit !== undefined
}

export default function Imperial() {
  const { region } = useMarket()
  const { params, set } = useFilters()
  const trade: Trade = params.get('trade') === 'alchemy' ? 'alchemy' : 'cooking'
  const [cp, contribution] = useSaved<number>('market.cp.' + region, 300)
  const [delivered, setDelivered] = useState({ cooking: 0, alchemy: 0 })
  return (
    <>
      <Tabs
        value={trade}
        onChange={(v) => set({ trade: v, q: '' })}
        options={tradeOptions}
        aria-label="Delivery type"
      />
      <Planner
        key={trade}
        trade={trade}
        cp={cp}
        contribution={contribution}
        packed={delivered[trade]}
        setPacked={(n) => setDelivered((old) => ({ ...old, [trade]: n }))}
      />
    </>
  )
}

function Planner({
  trade,
  cp,
  contribution,
  packed,
  setPacked,
}: {
  trade: Trade
  cp: number
  contribution: (v: number) => void
  packed: number
  setPacked: (n: number) => void
}) {
  const { region, byId, identities, catalog } = useMarket()
  const [config, configure] = useSaved<TradeConfig>('market.delivery.' + region + '.' + trade, initial)
  const [overrides, save] = useSaved<Overrides>('market.costs.' + region + '.' + trade, noEdits)
  const [requested, request] = useState<number>()
  const [showOrder, openOrder] = useState(false)
  const [reader, openReader] = useState(false)
  const { params, set } = useFilters()
  const query = params.get('q') ?? ''
  const [mode, setMode] = useState('single'),
    [rank, filter] = useState('all')
  const [stock, onlyStock] = useState(false),
    [includeUnknown, unknown] = useState(false)
  const [includeCommunity, setIncludeCommunity] = useSaved<boolean>('market.cooking.references', true)
  const [sort, order] = useState('net')
  const [editing, edit] = useState<Choice>()
  const [cordPrice, cordCost] = useState(1000)
  const brackets = useMemo(() => bonusOptions(trade), [trade])
  const selectedBonus = brackets.find((option) => option.value === String(config.mastery))
  const left = allowance(cp, packed)
  const boxes = Math.min(left, requested ?? left)
  const powderItem = byId.get(4901)
  const [powderCost, setPowderCost] = useState<number>()
  const powder = powderItem?.basePrice ?? powderCost
  const pack = packaging(boxes, mode, cordPrice, powder ?? 0)
  const powderStock = powderItem?.currentStock ?? 0
  const missingPackaging = pack.powder > 0 && powder === undefined
  const choices = useMemo(() => {
    return recipes[trade].flatMap<Choice>((recipe) => {
      const item = identities.get(recipe.id)
      if (!item || recipe.grade > config.grade) return []
      const quote = byId.get(recipe.id)
      const manual = overrides?.[recipe.id],
        units = cookingQuantity(recipe, manual?.units, trade === 'cooking' && includeCommunity),
        cost = manual?.price ?? quote?.basePrice
      const perBox = boxPayout(boxValues[recipe.grade], config.mastery)
      const required = boxes * units
      const afterPacking = boxes && !missingPackaging ? boxes * perBox - pack.cost : null
      return [
        {
          ...recipe,
          community: !manual?.units && !recipe.units && units > 0,
          item,
          units,
          cost,
          quote,
          net: units && cost !== undefined && afterPacking !== null ? afterPacking - cost * required : null,
          enough: !!units && !!boxes && !!quote && quote.currentStock >= required && powderStock >= pack.powder,
          required,
          afterPacking,
          available: units && quote ? Math.floor(quote.currentStock / units) : 0,
          unitProfit: cost === undefined ? undefined : perBox - cost * units,
        },
      ]
    })
  }, [
    byId,
    identities,
    trade,
    config,
    overrides,
    includeCommunity,
    boxes,
    pack.cost,
    pack.powder,
    powderStock,
    missingPackaging,
  ])
  const candidates = useMemo(
    () => choices.filter((v) => matches(v.item, query) && (rank === 'all' || v.grade === Number(rank))),
    [choices, query, rank],
  )
  const basket = useMemo(
    () =>
      deliveryPlan(
        candidates.filter(purchasable),
        boxes,
        (n) => packaging(n, mode, cordPrice, powder ?? 0),
        powderStock,
      ),
    [candidates, boxes, mode, cordPrice, powder, powderStock],
  )
  const usingGuide = (recipe: Choice) => recipe.community
  const unpriced = candidates.filter((v) => !v.units).length
  const rows = candidates
    .filter((v) => (includeUnknown || v.units || query.trim()) && (!stock || v.enough))
    .sort((a, b) => {
      if (sort === 'grade')
        return b.grade - a.grade || (a.item.localName ?? a.item.name).localeCompare(b.item.localName ?? b.item.name)
      if (sort === 'name') return (a.item.localName ?? a.item.name).localeCompare(b.item.localName ?? b.item.name)
      if (sort === 'stock') return (b.quote?.currentStock ?? -1) - (a.quote?.currentStock ?? -1)
      if (a.net === null || b.net === null) return a.net === b.net ? 0 : a.net === null ? 1 : -1
      if (sort === 'cost') return a.cost! * a.required - b.cost! * b.required
      return b.net - a.net
    })
  const setOverride = (id: number, update?: Override, related?: { id: number; units: number }) => {
    const next = { ...overrides }
    if (update && Object.keys(update).length) next[id] = update
    else delete next[id]
    if (related) next[related.id] = { ...next[related.id], units: related.units }
    save(next)
    edit(undefined)
    toast.success('Recipe updated')
  }
  return (
    <>
      <section className="panel mk-pad stack">
        <div className="mk-fields mk-delivery-settings">
          <Amount
            label="Contribution points"
            max={1000}
            value={cp}
            onChange={(v) => {
              contribution(v)
              request(undefined)
            }}
          />
          <Amount
            label="Already delivered today"
            value={packed}
            max={1000}
            onChange={(v) => {
              setPacked(v)
              request(undefined)
            }}
          />
          <Amount label={'Boxes to pack · max ' + left} value={boxes} max={left} onChange={request} />
          <Select
            label="Life skill rank"
            options={gradeOptions}
            value={String(config.grade)}
            onChange={(v) => {
              configure({ ...config, grade: Number(v) })
              filter('all')
            }}
          />
          <Select
            label="Mastery bracket"
            value={selectedBonus?.value ?? 'custom'}
            options={
              selectedBonus ? brackets : [{ value: 'custom', label: 'Custom bonus', disabled: true }, ...brackets]
            }
            onChange={(v) => configure({ ...config, mastery: Number(v) })}
          />
          <Amount
            label="Mastery profit bonus (%)"
            decimal
            max={300}
            value={config.mastery}
            onChange={(mastery) => configure({ ...config, mastery })}
          />
        </div>
        <div className="mk-packing">
          <Select aria-label="Packing method" options={packOptions} value={mode} onChange={setMode} />
          {mode !== 'single' && <Amount label="Cord price" value={cordPrice} onChange={cordCost} max={100000} />}
          {mode === '100' && !powderItem && (
            <Amount
              label="Black Stone Powder price"
              value={powderCost}
              onChange={setPowderCost}
              onClear={() => setPowderCost(undefined)}
              placeholder="Enter unit price"
              max={1000000000}
            />
          )}
          <p className="mk-note">
            {mode === 'single'
              ? 'Cooking and alchemy have separate daily limits. Select your mastery bracket or enter the bonus shown in Life Skill details.'
              : 'Single recipe · ' +
                pack.cords +
                ' cords · ' +
                pack.powder +
                ' Black Stone Powder · ' +
                (missingPackaging ? 'Powder quote unavailable' : silver(pack.cost) + ' silver') +
                '. Requires Carolin’s packaging knowledge. Leftovers use smaller batches.'}
          </p>
        </div>
      </section>
      <div className="panel mk-delivery-summary">
        <Stat label="Remaining allowance">
          {silver(left)} / {silver(Math.floor(cp / 2))}
        </Stat>
        <Stat label="Box weight">{silver(boxes)} LT</Stat>
        {basket ? (
          <>
            <div>
              <small>
                Best in-stock order · {boxes} boxes
                {basket.buy.some((v) => v.recipe.community) ? ' · Community counts' : ''}
              </small>
              <Button size="sm" onClick={() => openOrder(true)} className="mk-order-link">
                <ShoppingBasket size={15} />
                {basket.buy.length === 1
                  ? basket.buy[0].recipe.item.name
                  : 'Shopping list · ' + basket.buy.length + ' recipes'}
              </Button>
            </div>
            <Stat className={tone(basket.profit)} label="Estimated profit" note={silver(basket.revenue) + ' payout'}>
              {silver(basket.profit)}
            </Stat>
          </>
        ) : (
          <p className="mk-note">
            {!boxes
              ? 'Set a positive number of boxes within your daily allowance.'
              : !catalog
                ? 'Edit a recipe to enter your unit cost and compare profit. Shopping lists require verified stock.'
                : unpriced && unpriced === candidates.length
                  ? 'Set the missing recipe quantities to compare this order.'
                  : pack.powder > powderStock
                    ? 'Black Stone Powder unavailable for this order. Try a smaller batch size.'
                    : 'The matching recipes have too little stock to fill this order. Try fewer boxes.'}
          </p>
        )}
      </div>
      <section className="panel mk-results">
        <div className="mk-filters">
          <Finder
            query={query}
            onChange={(q) => set({ q })}
            placeholder={trade === 'cooking' ? 'Find a dish' : 'Find an elixir'}
            shortcut
          />
          <Select
            aria-label="Filter by rank"
            options={[{ value: 'all', label: 'All eligible ranks' }, ...gradeOptions.slice(0, config.grade + 1)]}
            value={rank}
            onChange={filter}
          />
          <Select
            aria-label="Sort delivery options"
            options={[
              { value: 'net', label: 'Highest profit' },
              { value: 'cost', label: 'Lowest cost' },
              { value: 'grade', label: 'Highest rank' },
              { value: 'stock', label: 'Most stock', disabled: !catalog },
              { value: 'name', label: 'Name A–Z' },
            ]}
            value={sort}
            onChange={order}
          />
          <Check label="Enough stock" checked={stock} onChange={onlyStock} disabled={!catalog} />
        </div>
        {trade === 'cooking' && (
          <div className="mk-between mk-inset mk-cooking-sources">
            <div className="row">
              <Check label="Include community counts" checked={includeCommunity} onChange={setIncludeCommunity} />
              {!!unpriced && (
                <Check
                  label={'Show ' + unpriced + ' recipes needing quantities'}
                  checked={includeUnknown}
                  onChange={unknown}
                />
              )}
            </div>
            <Button size="sm" onClick={() => openReader(true)}>
              <ScanText size={16} />
              Add quantities
            </Button>
            <div className="mk-note">
              {includeCommunity ? (
                <>
                  {candidates.filter(usingGuide).length} matching quantities use the{' '}
                  <a href={cookingReference} target="_blank" rel="noreferrer">
                    GrumpyG cooking guide
                  </a>{' '}
                  (April 2024). Check them in game before buying.
                </>
              ) : (
                'Using publisher counts and your saved quantities only.'
              )}
            </div>
          </div>
        )}
        {!rows.length ? (
          <Empty title="No recipes match" description="Change your rank, item name or stock filter." />
        ) : (
          <div className="table-scroll">
            <table className="data-table mk-table">
              <thead>
                <tr>
                  <th>{trade === 'cooking' ? 'Dish' : 'Elixir'}</th>
                  <th>Per box</th>
                  <th>Needed</th>
                  <th>Unit price</th>
                  <th>Cost</th>
                  <th>Stock</th>
                  <th>Profit</th>
                  <th>
                    <span className="sr-only">Edit</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((v) => (
                  <tr key={v.id}>
                    <td>
                      <ItemLink
                        item={v.item}
                        sub={
                          grades[v.grade] +
                          (v.quality ? ' · Special' : '') +
                          (usingGuide(v) ? ' · Community' : '') +
                          (overrides[v.id] ? ' · Edited' : '')
                        }
                      />
                    </td>
                    <td>{v.units || '—'}</td>
                    <td>{v.units ? silver(v.required) : '—'}</td>
                    <td>{v.cost === undefined ? '—' : silver(v.cost)}</td>
                    <td>{v.net === null ? '—' : silver(v.cost! * v.required + pack.cost)}</td>
                    <td className={v.enough ? 'mk-up' : 'muted'}>{v.quote ? silver(v.quote.currentStock) : '—'}</td>
                    <td className={tone(v.net)}>
                      {v.net !== null
                        ? silver(v.net)
                        : !v.units
                          ? 'Set amount'
                          : v.cost === undefined
                            ? 'Set cost'
                            : '—'}
                    </td>
                    <td>
                      <Button size="icon" variant="ghost" aria-label={'Edit ' + v.item.name} onClick={() => edit(v)}>
                        <Pencil size={15} />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mk-note mk-inset">
          Rows compare single recipes. The shopping list can combine matching recipes to fill the order. Profit uses
          purchase price, packing cost and NPC payout. Seals and bonus rewards are excluded.
        </p>
      </section>
      {reader && (
        <Suspense fallback={<MarketLoading label="Loading recipe reader…" />}>
          <RecipeReader
            trade={trade}
            overrides={overrides}
            close={() => openReader(false)}
            save={(rows) => {
              save((previous) => addQuantities(previous, trade, rows))
              openReader(false)
              toast.success('Saved ' + rows.length + (rows.length === 1 ? ' recipe' : ' recipes') + ' for ' + region)
            }}
          />
        </Suspense>
      )}
      {editing && (
        <EditRecipe
          choice={editing}
          boxes={boxes}
          close={() => edit(undefined)}
          save={(change, related) => setOverride(editing.id, change, related)}
          overrides={overrides}
        />
      )}
      {showOrder && basket && <Order basket={basket} close={() => openOrder(false)} />}
    </>
  )
}

export function OwnedComparison({
  afterPacking,
  stacks,
}: {
  afterPacking: number
  stacks: { price: number; quantity: number }[]
}) {
  const [settings] = useSaved<TaxSettings>('market.tax', standardTax)
  const result = deliveryComparison(afterPacking, stacks, settings)
  if (!result) return null
  return (
    <section className="mk-owned">
      <strong>If you already own the ingredients</strong>
      <div className="mk-stats">
        <Stat label="After packing">{silver(result.afterPacking)}</Stat>
        <Stat label="Sell after tax">{silver(result.market)}</Stat>
        <Stat label="Delivery advantage" className={tone(result.advantage)}>
          {silver(result.advantage)}
        </Stat>
      </div>
      <p className="mk-note">
        Sales use regional base prices and your saved tax settings. A negative difference favors selling.
      </p>
    </section>
  )
}

function Order({
  basket,
  close,
}: {
  basket: NonNullable<ReturnType<typeof deliveryPlan<PurchaseChoice>>>
  close: () => void
}) {
  const { region } = useMarket()
  const copy = async () => {
    const list = basket.buy.map(
      ({ recipe, boxes }) => boxes * recipe.units + ' × ' + recipe.item.name + ' (' + boxes + ' boxes)',
    )
    if (basket.cords) list.push(basket.cords + ' × Heavy Duty Packaging Cord')
    if (basket.powder) list.push(basket.powder + ' × Black Stone Powder')
    try {
      await navigator.clipboard.writeText(list.join('\n'))
      toast.success('Shopping list copied')
    } catch {
      toast.error('Copy the item quantities manually. Clipboard access is unavailable.')
    }
  }
  return (
    <Modal
      title="Imperial shopping list"
      description={region + ' · Highest estimated profit for the requested boxes using available stock.'}
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
      className="mk-dialog"
    >
      <div className="stack">
        {basket.buy.map(({ recipe, boxes }) => (
          <div className="mk-shopping-row" key={recipe.id}>
            <ItemLink
              item={recipe.item}
              sub={
                silver(recipe.units * boxes) +
                ' × ' +
                silver(recipe.cost) +
                ' silver' +
                (recipe.community ? ' · Community count' : '')
              }
            />
            <div>
              <strong>{silver(boxes)} boxes</strong>
              <small>{grades[recipe.grade]}</small>
            </div>
          </div>
        ))}
        {!!basket.cords && (
          <p className="mk-note">
            {basket.cords} cords · {basket.powder} Black Stone Powder · {silver(basket.packing)} silver
          </p>
        )}
        <div className="mk-breakdown">
          <div>
            <span>NPC payout</span>
            <strong>{silver(basket.revenue)}</strong>
          </div>
          <div>
            <span>Materials and packing</span>
            <strong>−{silver(basket.cost)}</strong>
          </div>
          <div className="mk-total">
            <span>Estimated profit</span>
            <strong className={tone(basket.profit)}>{silver(basket.profit)}</strong>
          </div>
        </div>
        <OwnedComparison
          afterPacking={basket.revenue - basket.packing}
          stacks={basket.buy.map(({ recipe, boxes }) => ({
            price: recipe.quote.basePrice,
            quantity: recipe.units * boxes,
          }))}
        />
        <p className="mk-note">
          Pack each recipe separately. Confirm your recipe quantities and current stock in game before buying.
        </p>
        <div className="mk-between">
          <Button onClick={copy}>
            <Copy size={15} /> Copy list
          </Button>
          <Button variant="primary" onClick={close}>
            Done
          </Button>
        </div>
      </div>
    </Modal>
  )
}

function EditRecipe({
  choice,
  boxes,
  save,
  close,
  overrides,
}: {
  choice: Choice
  boxes: number
  save: (v?: Override, related?: { id: number; units: number }) => void
  close: () => void
  overrides: Overrides
}) {
  const { identities: byId } = useMarket()
  const [units, amount] = useState(choice.units),
    [cost, price] = useState(choice.cost)
  const [link, apply] = useState(false)
  const original = Object.values(recipes)
    .flat()
    .find((v) => v.id === choice.id)
  const pair = substitution(choice, units)
  const related = pair && !original?.units && !overrides[pair.id]?.units && byId.has(pair.id) ? pair : undefined
  return (
    <Modal
      title="Recipe settings"
      description="Saved for this region. A custom unit cost replaces the market quote until you reset it."
      className="mk-dialog"
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
    >
      <div className="stack">
        <div className="mk-selected">
          <ItemIcon id={choice.id} size={44} />
          <div>
            <strong title={choice.item.name}>{choice.item.localName ?? choice.item.name}</strong>
            <small>
              {grades[choice.grade]} ·{' '}
              {choice.quote ? 'Market ' + silver(choice.quote.basePrice) + ' silver' : 'Regional price unavailable'}
            </small>
          </div>
        </div>
        <Amount
          label="Items per box"
          value={units || undefined}
          onChange={amount}
          max={10000}
          placeholder="Check the imperial NPC"
        />
        {!original?.units && (
          <p className="mk-note">
            {!!communityQuantity(choice.id) && (
              <>
                The{' '}
                <a href={cookingReference} rel="noreferrer" target="_blank">
                  community guide
                </a>{' '}
                lists {communityQuantity(choice.id)} per box.{' '}
              </>
            )}
            Open Processing (L) in game, select Imperial Cuisine and check the {grades[choice.grade]} box recipe.
          </p>
        )}
        {related && (
          <Check
            label={'Also use ' + related.units + ' × ' + byId.get(related.id)?.name + ' per box (3 to 1)'}
            checked={link}
            onChange={apply}
          />
        )}
        <Amount
          label="Unit cost"
          value={cost}
          placeholder="Enter unit price"
          onChange={price}
          onClear={() => price(choice.quote?.basePrice)}
          max={1000000000}
        />
        <div className="mk-note mk-with-icon">
          <PackageCheck size={17} />
          {units
            ? silver(boxes * units) +
              ' items · ' +
              (choice.quote
                ? silver(Math.floor(choice.quote.currentStock / units)) + ' boxes available from stock.'
                : 'Check stock in game.')
            : 'A packing quantity is required to calculate profit.'}
        </div>
        {!!units && choice.afterPacking !== null && (
          <>
            <div className="mk-between mk-note">
              <span>Break-even unit cost · {silver(Math.floor(choice.afterPacking / (units * boxes)))}</span>
              {cost !== undefined ? (
                <strong className={tone(choice.afterPacking - units * boxes * cost)}>
                  Profit · {silver(choice.afterPacking - units * boxes * cost)}
                </strong>
              ) : (
                <strong>NPC payout after packing · {silver(choice.afterPacking)}</strong>
              )}
            </div>
            {choice.quote && (
              <OwnedComparison
                afterPacking={choice.afterPacking}
                stacks={[{ price: choice.quote.basePrice, quantity: units * boxes }]}
              />
            )}
          </>
        )}
        <div className="mk-between">
          <Button disabled={!overrides[choice.id]} variant="ghost" onClick={() => save()}>
            Reset to default
          </Button>
          <Button
            variant="primary"
            disabled={!units}
            onClick={() =>
              save(
                {
                  ...(units !== original?.units &&
                  (units !== choice.units || overrides[choice.id]?.units || !communityQuantity(choice.id))
                    ? { units }
                    : {}),
                  ...(cost !== undefined && cost !== choice.quote?.basePrice ? { price: cost } : {}),
                },
                link ? related : undefined,
              )
            }
          >
            Save recipe
          </Button>
        </div>
      </div>
    </Modal>
  )
}
