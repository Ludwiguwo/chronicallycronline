import { useMemo, useState } from 'react'
import { ArrowRightLeft, Copy, ShoppingBasket } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Check, Empty, Modal, Select, Tabs } from '@/components/ui'
import { silver } from '@/lib/format'
import { useSaved } from '@/lib/state'
import { ItemChoice } from './alerts'
import {
  Amount,
  Finder,
  ItemLink,
  MarketLoading,
  SourceNote,
  Stat,
  Unavailable,
  useFilters,
  useMarket,
  useMarketRequest,
} from './common'
import {
  accessories,
  blessingInputs,
  crystals,
  furniture,
  lantern,
  purification,
  seals,
  sealLabels,
  courserMaterials,
  type Conversion,
} from './exchangeData'
import { exchange, exchangeAmounts, sale, standardTax, type TaxSettings } from './math'
import { enhance, keyFor, matches, tone, type Listing, type Source, type Variant } from './model'
import { orderPlan } from './plan'
import { crystalPlan } from './crafting'
import { lanternPlan } from './lantern'
import CrystalCrafts from './CrystalCrafts'
import QuantityExchanges from './QuantityExchanges'

type Section = 'furniture' | 'crystals' | 'crafts' | 'lantern' | 'purified' | 'seals' | 'custom'
const tools: { value: Section; label: string }[] = [
  { value: 'furniture', label: 'Mystic Beasts' },
  { value: 'crystals', label: 'Lightstone crystals' },
  { value: 'crafts', label: 'Crystal crafts' },
  { value: 'lantern', label: 'Lantern fuel' },
  { value: 'purified', label: 'Purification' },
  { value: 'seals', label: 'Imperial seals' },
  { value: 'custom', label: 'Custom exchange' },
]
const descriptions = {
  furniture: [
    'Remnants of Mystic Beasts',
    'Exchange trophies or Breath of Narcion / Omua with Dalishain. The least expensive order below can combine several item types.',
  ],
  crystals: [
    'Magical Lightstone Crystals',
    'Exchange eligible imperfect, regular and amplified lightstones with Dalishain. Check the Alchemy Guru 1 requirement before buying.',
  ],
  lantern: [
    'Dehkia’s Light',
    'Heat one eligible PRI, DUO or TRI accessory with 10 Magical Lightstone Crystals. One light restores one minute of lantern use.',
  ],
}
function offers(rates: Conversion[], byId: Map<number, Listing>, query = '') {
  return rates.flatMap((r) => {
    const v = byId.get(r.id)
    return v && matches(v, query) ? [{ id: v.id, price: v.basePrice, stock: v.currentStock, yield: r.yield }] : []
  })
}
type Plan = ReturnType<typeof orderPlan>
function Basket({ plan }: { plan: Plan }) {
  const { byId } = useMarket()
  if (!plan)
    return (
      <div className="mk-note">Not enough quoted stock for this target. Try a smaller amount or clear the search.</div>
    )
  return (
    <div className="mk-basket">
      <div>
        <ShoppingBasket size={19} />
        <strong>Lowest in-stock cost</strong>
        <strong className="mk-gold">{silver(plan.total)} silver</strong>
        <small>{silver(plan.produced)} received</small>
      </div>
      <div>
        {plan.buy.map((v) => (
          <ItemLink
            key={v.id}
            item={byId.get(v.id)!}
            sub={'Buy ' + silver(v.count) + ' × ' + silver(byId.get(v.id)!.basePrice)}
            size={30}
          />
        ))}
      </div>
    </div>
  )
}

export function FuelBasket({ plan }: { plan: NonNullable<ReturnType<typeof lanternPlan>> }) {
  const { byId } = useMarket()
  const copy = async () => {
    const lines = plan.buy.map(({ item, count }) => count + ' × ' + enhance(item.sid, 20, item.name) + ' ' + item.name)
    if (plan.exchange)
      lines.push(...plan.exchange.buy.map(({ id, count }) => count + ' × ' + byId.get(id)?.name + ' (exchange)'))
    lines.push('Use ' + plan.batches * 10 + ' Magical Lightstone Crystals · ' + plan.minutes + ' minutes')
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      toast.success('Lantern shopping list copied')
    } catch {
      toast.error('Clipboard access is unavailable. Copy the quantities from the list.')
    }
  }
  return (
    <div className="mk-basket">
      <div>
        <ShoppingBasket size={19} />
        <strong>Lowest in-stock cost</strong>
        <strong className="mk-gold">{silver(plan.total)} silver</strong>
        <small>
          {silver(plan.minutes)} minutes · {silver(plan.total / plan.minutes)} per minute
        </small>
        <Button size="sm" onClick={() => void copy()}>
          <Copy size={15} />
          Copy list
        </Button>
      </div>
      <div>
        {plan.buy.map(({ item, count, minutes }) => (
          <ItemLink
            key={keyFor(item)}
            item={item}
            size={30}
            sub={silver(count) + ' × ' + silver(item.basePrice) + ' · ' + silver(minutes) + ' min'}
          />
        ))}
      </div>
      <p className="mk-note">
        {silver(plan.batches * 10)} crystals needed ·{' '}
        {plan.exchange
          ? silver(plan.exchange.total) +
            ' silver included. Exchange ' +
            plan.exchange.buy.map(({ id, count }) => count + ' × ' + byId.get(id)?.name).join(', ') +
            '.'
          : 'Using your existing crystals.'}
      </p>
    </div>
  )
}

function ExchangeList({ section }: { section: 'furniture' | 'crystals' | 'lantern' }) {
  const { byId, refresh } = useMarket()
  const fuel = section === 'lantern'
  const { params, set } = useFilters()
  const query = params.get('q') ?? ''
  const defaultTarget = fuel ? 300 : section === 'crystals' ? 350 : 10
  const rawTarget = params.get('target') ?? ''
  const target = /^[1-9]\d{0,4}$/.test(rawTarget) ? Math.min(10000, Number(rawTarget)) : defaultTarget
  const inStock = params.get('stock') === '1'
  const ownsCrystals = params.get('supplied') === '1'
  const sort = ['unit', 'yield', 'stock'].find((v) => v === params.get('sort')) ?? 'total'
  const grade = ['1', '2', '3'].find((v) => v === params.get('grade')) ?? 'all'
  const enhanced = useMarketRequest<Source<Variant[]>>(fuel ? 'variants?ids=' + accessories.join(',') : null, refresh)
  const rates = section === 'furniture' ? furniture : section === 'crystals' ? crystals : lantern
  const basket = useMemo(
    () => (fuel ? null : orderPlan(offers(rates, byId, query), target)),
    [fuel, rates, byId, query, target],
  )
  const rows = useMemo(() => {
    const variants = new Map(enhanced.data?.data.map((v) => [keyFor(v), v]))
    const crystalOptions = offers(crystals, byId)
    const supplements = new Map<number, Plan>()
    return rates
      .flatMap((r) => {
        const item = r.sid ? variants.get(keyFor(r)) : byId.get(r.id)
        if (!item || !matches(byId.get(item.id) ?? item, query) || (fuel && grade !== 'all' && r.sid !== Number(grade)))
          return []
        const batch = exchange(target, r.input, r.yield, item.basePrice)
        if (!batch) return []
        const needed = batch.batches * 10
        if (fuel && !ownsCrystals && !supplements.has(needed))
          supplements.set(needed, orderPlan(crystalOptions, needed))
        const extra = supplements.get(needed)
        const total = extra === null ? null : batch.total + (extra?.total ?? 0)
        const enough = item.currentStock >= batch.required && total !== null
        if (inStock && !enough) return []
        return [
          {
            ...r,
            item,
            batch,
            total,
            enough,
            extra,
            perUnit: total === null ? null : total / batch.produced,
          },
        ]
      })
      .sort((a, b) => {
        if (sort === 'stock') return b.item.currentStock - a.item.currentStock
        if (sort === 'yield') return b.yield - a.yield
        if (a.total === null || b.total === null) return a.total === b.total ? 0 : a.total === null ? 1 : -1
        return sort === 'unit' ? a.perUnit! - b.perUnit! : a.total - b.total || a.batch.surplus - b.batch.surplus
      })
  }, [enhanced.data, rates, target, byId, query, grade, fuel, ownsCrystals, inStock, sort])
  const fuelOrder = useMemo(() => {
    if (!fuel || !enhanced.data) return null
    const quotes = enhanced.data.data.filter(
      (v) => matches(byId.get(v.id) ?? v, query) && (grade === 'all' || v.sid === Number(grade)),
    )
    return lanternPlan(quotes, target, byId, ownsCrystals)
  }, [fuel, enhanced.data, query, grade, target, byId, ownsCrystals])
  return (
    <>
      <section className="panel mk-pad stack">
        <div className="mk-exchange-settings">
          <div>
            <h2>{descriptions[section][0]}</h2>
            <p className="mk-note">{descriptions[section][1]}</p>
          </div>
          <Amount
            label={fuel ? 'Minutes needed' : 'Target quantity'}
            value={target}
            min={1}
            max={10000}
            onChange={(n) => set({ target: n === defaultTarget ? '' : String(n) })}
          />
        </div>
        {fuel ? (
          <div className="stack">
            <div className="mk-between">
              <Check
                checked={ownsCrystals}
                onChange={(v) => set({ supplied: v ? '1' : '' })}
                label="I already own the crystals"
              />
              <SourceNote source={enhanced.data} />
            </div>
            {fuelOrder ? (
              <FuelBasket plan={fuelOrder} />
            ) : (
              enhanced.data && (
                <p className="mk-note">
                  Insufficient accessory or crystal stock. Check the filters and requested minutes.
                </p>
              )
            )}
          </div>
        ) : (
          <Basket plan={basket} />
        )}
        {section === 'furniture' && <Blessings />}
      </section>
      <div className="panel mk-results">
        <div className="mk-filters">
          <Finder query={query} onChange={(q) => set({ q })} shortcut />
          {fuel && (
            <Select
              aria-label="Accessory enhancement"
              options={['All grades', 'PRI', 'DUO', 'TRI'].map((label, i) => ({
                label,
                value: i ? String(i) : 'all',
              }))}
              value={grade}
              onChange={(v) => set({ grade: v === 'all' ? '' : v })}
            />
          )}
          <Select
            aria-label="Sort exchanges"
            options={[
              { value: 'total', label: 'Lowest total' },
              { value: 'unit', label: 'Lowest per unit' },
              { value: 'yield', label: 'Highest yield' },
              { value: 'stock', label: 'Most stock' },
            ]}
            value={sort}
            onChange={(v) => set({ sort: v === 'total' ? '' : v })}
          />
          <Check label="Enough stock" checked={inStock} onChange={(v) => set({ stock: v ? '1' : '' })} />
        </div>
        {fuel && enhanced.loading && !enhanced.data ? (
          <MarketLoading label="Comparing enhanced accessories…" />
        ) : fuel && enhanced.error && !enhanced.data ? (
          <Unavailable {...enhanced} />
        ) : !rows.length ? (
          <Empty title="No exchanges match" description="Try a different search or stock filter." />
        ) : (
          <div className="table-scroll">
            <table className="data-table mk-table">
              <thead>
                <tr>
                  <th>Input</th>
                  <th>Market price</th>
                  <th>Yield each</th>
                  <th>Buy</th>
                  <th>Stock</th>
                  <th>Receive</th>
                  <th>Per unit</th>
                  <th>Total cost</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((v) => (
                  <tr key={keyFor(v)}>
                    <td>
                      <ItemLink
                        item={{ ...v.item, sid: v.sid }}
                        sub={fuel ? v.batch.required * 10 + ' crystals' : '#' + v.id}
                      />
                    </td>
                    <td>{silver(v.item.basePrice)}</td>
                    <td>{v.yield}</td>
                    <td>{silver(v.batch.required)}</td>
                    <td className={v.enough ? 'mk-up' : 'muted'}>{silver(v.item.currentStock)}</td>
                    <td>{silver(v.batch.produced)}</td>
                    <td>{v.perUnit !== null ? silver(v.perUnit) : '—'}</td>
                    <td className="mk-gold">{v.total !== null ? silver(v.total) : 'Crystals unavailable'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mk-note mk-inset">
          Rows compare single-item purchases in whole batches at the base price. Availability and actual order prices
          may change.
        </p>
      </div>
    </>
  )
}

function Blessings() {
  const { byId } = useMarket()
  const [choice, choose] = useState('0'),
    [quantity, select] = useState('10')
  const [material, setMaterial] = useState('hide')
  const [parchment, setPrice] = useState<number>()
  const qty = Number(quantity)
  const ingredient = byId.get(blessingInputs[Number(choice)].id)
  const hides = [6167, 6168, 6169, 6170]
    .map((id) => byId.get(id))
    .filter((v): v is Listing => !!v && v.currentStock >= qty * 10)
    .sort((a, b) => a.basePrice - b.basePrice)
  const hide = hides.at(0)
  const extra =
    material === 'hide' ? hide && hide.basePrice * qty * 10 : parchment === undefined ? undefined : parchment * qty
  const parts = useMemo(
    () => ({
      beasts: orderPlan(offers(furniture, byId), qty),
      stones: crystalPlan(byId, qty === 10 ? 350 : 3600, new Map([[blessingInputs[Number(choice)].id, 1]])),
    }),
    [byId, qty, choice],
  )
  const powder = byId.get(4901)
  const total =
    ingredient?.currentStock &&
    extra !== undefined &&
    parts.beasts &&
    parts.stones &&
    (qty === 10 || powder?.currentStock)
      ? ingredient.basePrice + extra + parts.beasts.total + parts.stones.total + (qty === 100 ? powder!.basePrice : 0)
      : null
  return (
    <div className="mk-blessing stack">
      <h3>Blessing of Mystic Beasts</h3>
      <div className="mk-fields">
        <Select
          label="Buff"
          value={choice}
          onChange={choose}
          options={blessingInputs.map((v, i) => ({ label: v.label, value: String(i) }))}
        />
        <Select
          label="Batch size"
          value={quantity}
          onChange={select}
          options={[
            { value: '10', label: '10 scrolls' },
            { value: '100', label: '100 scrolls' },
          ]}
        />
        <Select
          label="Material"
          options={[
            { label: 'Supreme hide', value: 'hide' },
            { label: 'Mystical Parchment', value: 'parchment' },
          ]}
          value={material}
          onChange={setMaterial}
        />
        {material === 'parchment' && (
          <Amount label="Price per parchment" value={parchment} onChange={setPrice} placeholder="Enter your cost" />
        )}
      </div>
      <p className="mk-note">
        Simple Alchemy · {qty} remnants + {qty === 10 ? 350 : '3,600'} crystals + {ingredient?.name ?? 'one lightstone'}{' '}
        + {material === 'hide' ? silver(qty * 10) + ' ' + (hide?.name ?? 'supreme hide') : qty + ' parchment'}
        {qty === 100 ? ' + 1 Black Stone Powder' : ''}.
      </p>
      <div className="mk-between">
        <span>Estimated cost per scroll</span>
        <strong className="mk-gold">
          {total
            ? silver(total / qty) + ' silver'
            : material === 'parchment' && parchment === undefined
              ? 'Set parchment cost'
              : 'Insufficient stock'}
        </strong>
      </div>
    </div>
  )
}

function Purified() {
  const { byId, items } = useMarket()
  const [choice, setChoice] = useState('0')
  const recipe = purification[Number(choice)]
  const product = byId.get(recipe.product),
    input = byId.get(recipe.raw),
    stone = byId.get(16001),
    powder = byId.get(recipe.powder),
    reagent = byId.get(recipe.reagent),
    gem = byId.get(4999)
  const crystal = useMemo(() => crystalPlan(byId, 10, new Map([[recipe.raw, 1]])), [byId, recipe.raw])
  const common =
    input && stone && powder && reagent
      ? input.basePrice + stone.basePrice * 10 + (powder.basePrice + reagent.basePrice) * 50
      : null
  const methods = [
    { label: 'Direct purchase', cost: product?.basePrice, info: product?.name, stock: product?.currentStock },
    {
      label: 'Dalishain',
      cost: input && input.basePrice + 20000000,
      info: '1 imperfect lightstone + 20,000,000 silver',
      stock: input?.currentStock,
    },
    {
      label: 'Alchemy · Black Gem Fragments',
      cost: common && gem && common + gem.basePrice * 10,
      info: 'Base ingredients + 10 Black Gem Fragments',
      stock:
        common &&
        gem &&
        Math.min(
          input!.currentStock,
          Math.floor(stone!.currentStock / 10),
          Math.floor(reagent!.currentStock / 50),
          Math.floor(powder!.currentStock / 50),
          Math.floor(gem.currentStock / 10),
        ),
    },
    {
      label: 'Alchemy · Crystals',
      cost: common && crystal && common + crystal.total,
      info: 'Base ingredients + 10 Magical Lightstone Crystals',
      stock:
        common &&
        crystal &&
        Math.min(
          input!.currentStock,
          Math.floor(stone!.currentStock / 10),
          Math.floor(reagent!.currentStock / 50),
          Math.floor(powder!.currentStock / 50),
        ),
    },
  ].sort((a, b) => (a.cost ?? Infinity) - (b.cost ?? Infinity))
  const stones = items
    .filter((v) => v.mainCategory === 85 && /^Lightstone of /.test(v.name) && v.currentStock >= 3)
    .sort((a, b) => a.basePrice - b.basePrice)
  return (
    <>
      <div className="panel mk-pad stack">
        <div className="mk-between">
          <h2>Purified lightstone</h2>
          <Select
            aria-label="Element"
            value={choice}
            onChange={setChoice}
            options={purification.map((v, i) => ({ label: v.label, value: String(i) }))}
          />
        </div>
        <p className="mk-note">
          Guru 1 alchemy uses 1 imperfect lightstone, 10 Black Stones, 50 {powder?.name} and 50 {reagent?.name}. The
          estimate assumes one result and excludes bonus procs.
        </p>
        {methods.map((v) => (
          <div className="mk-method" key={v.label}>
            <div>
              <strong>{v.label}</strong>
              <small>{v.info}</small>
            </div>
            <span className={v.stock ? 'mk-up' : 'muted'}>{v.stock ? 'In stock' : 'Unavailable'}</span>
            <strong>{v.cost ? silver(v.cost) : '—'}</strong>
          </div>
        ))}
      </div>
      <div className="panel mk-pad stack">
        <h2>Three-for-one exchange</h2>
        <p className="mk-note">
          Dalishain also exchanges three unwanted lightstones for one general Purified Lightstone. These are the
          cheapest matching sets currently in stock.
        </p>
        {stones.slice(0, 6).map((v) => (
          <div className="mk-between" key={v.id}>
            <ItemLink item={v} />
            <strong>{silver(v.basePrice * 3)} silver</strong>
          </div>
        ))}
        {!stones.length && <p>No complete sets in stock.</p>}
      </div>
    </>
  )
}

function Seals() {
  const { byId, identities, catalog, tax } = useMarket()
  const [values, change] = useState<Record<number, number | undefined>>({})
  const priceFor = (id: number) => values[id] ?? byId.get(id)?.basePrice
  const setValue = (id: number, v?: number) => change((current) => ({ ...current, [id]: v }))
  const [settings] = useSaved<TaxSettings>('market.tax', standardTax)
  const { params, set } = useFilters()
  const category =
    (Object.keys(seals).find((value) => value === params.get('seal')) as keyof typeof seals | undefined) ?? 'cooking'
  const count = /^\d{1,8}$/.test(params.get('count') ?? '') ? Math.min(1e7, Number(params.get('count'))) : 150
  const results = seals[category]
    .flatMap((v) => {
      const item = identities.get(v.id)
      if (!item) return []
      const price = priceFor(v.id)
      const batches = Math.floor(count / v.input)
      const received = batches * v.yield
      const proceeds = price === undefined ? null : received ? (sale(price, received, 0, settings)?.net ?? null) : 0
      return [
        {
          ...v,
          item,
          received,
          price,
          proceeds,
          remaining: count - batches * v.input,
          perSeal: proceeds === null ? null : proceeds / (batches * v.input || 1),
        },
      ]
    })
    .sort((a, b) => (catalog ? (b.proceeds ?? -1) - (a.proceeds ?? -1) : 0))
  return (
    <section className="panel mk-results">
      <div className="mk-exchange-settings mk-pad">
        <div>
          <h2>{category === 'event' ? '[Event] Reward Seal' : 'Imperial Reward Seals'}</h2>
          <p className="mk-note">
            {catalog
              ? 'Compare marketable rewards after your saved tax settings. Bound rewards are excluded.'
              : 'Enter a unit value to estimate net proceeds after tax. Prices entered here last until you leave this section.'}
            {category === 'event'
              ? ' Enter your current event balance after conversion. New Imperial Reward Seals are a separate currency.'
              : ''}
          </p>
        </div>
        <Amount label="Seals owned" value={count} max={1e7} onChange={(n) => set({ count: String(n) })} />
      </div>
      <div className="mk-between mk-inset">
        <Select
          value={category}
          onChange={(v) => set({ seal: v })}
          options={Object.keys(seals).map((value) => ({
            value,
            label: sealLabels[value as keyof typeof seals],
          }))}
          aria-label="Seal type"
        />
        <Button size="sm" onClick={() => tax({ price: results[0]?.price ?? 0, quantity: results[0]?.received || 1 })}>
          Adjust tax
        </Button>
      </div>
      {results.length ? (
        <div className="table-scroll">
          <table className="data-table mk-table">
            <thead>
              <tr>
                <th>Reward</th>
                <th>Exchange</th>
                <th>Units</th>
                <th>Seals left</th>
                {!catalog && <th>Unit value</th>}
                <th>Net per seal</th>
                <th>Net proceeds</th>
              </tr>
            </thead>
            <tbody>
              {results.map((v) => (
                <tr key={v.id}>
                  <td>
                    <ItemLink item={v.item} sub={v.price === undefined ? '#' + v.id : silver(v.price) + ' each'} />
                  </td>
                  <td>
                    {v.input} → {v.yield}
                  </td>
                  <td>{silver(v.received)}</td>
                  <td>{silver(v.remaining)}</td>
                  {!catalog && (
                    <td className="mk-seal-cost">
                      <Amount
                        label={'Unit value for ' + v.item.name}
                        compact
                        value={v.price}
                        max={1e8}
                        placeholder="Silver"
                        onChange={(n) => setValue(v.id, n)}
                        onClear={() => setValue(v.id)}
                      />
                    </td>
                  )}
                  <td>{v.received && v.perSeal !== null ? silver(v.perSeal) : '—'}</td>
                  <td className="mk-gold">{v.proceeds === null ? '—' : silver(v.proceeds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title="No reward prices are available in this region" />
      )}
      {category === 'training' && (
        <div className="mk-pad stack">
          <h3>Rare Courser Training Reward Box</h3>
          <p className="mk-note">
            30 seals each · {silver(Math.floor(count / 30))} available. Each box gives 20 of one random material. Values
            below show possible net proceeds per box. No drop odds are assumed.
          </p>
          <div className="mk-new-list">
            {courserMaterials.map((id) => {
              const item = identities.get(id)
              const price = priceFor(id)
              const payout = price !== undefined && sale(price, 20, 0, settings)
              return item ? (
                <ItemLink
                  item={item}
                  key={id}
                  sub={payout ? silver(payout.net) + ' silver' : '20 units · Check value in game'}
                />
              ) : null
            })}
          </div>
        </div>
      )}
    </section>
  )
}

function Custom() {
  const { byId, identities } = useMarket()
  const [prices, setPrices] = useState<Record<number, number | undefined>>({})
  const setPrice = (id: number, n?: number) => setPrices((old) => ({ ...old, [id]: n }))
  const [settings] = useSaved<TaxSettings>('market.tax', standardTax)
  const [pick, show] = useState<'from' | 'to'>()
  const [source, select] = useState<number>()
  const [result, receive] = useState<number>()
  const [required, consume] = useState(1),
    [produced, output] = useState(1),
    [target, setTarget] = useState(1),
    [fee, charge] = useState(0)
  const from = source ? identities.get(source) : undefined,
    to = result ? identities.get(result) : undefined
  const input = source ? byId.get(source) : undefined,
    outputQuote = result ? byId.get(result) : undefined
  const inputCost = source ? (prices[source] ?? input?.basePrice) : undefined
  const outputCost = result ? (prices[result] ?? outputQuote?.basePrice) : undefined
  const amounts = exchangeAmounts(target, required, produced)
  const estimate = inputCost !== undefined ? exchange(target, required, produced, inputCost, fee) : null
  const sell = outputCost !== undefined && amounts ? sale(outputCost, amounts.produced, 0, settings) : null
  const profit = sell && estimate ? sell.net - estimate.total : null
  const savings = outputCost !== undefined && estimate ? outputCost * target - estimate.total : null
  const unsafe =
    !amounts ||
    (inputCost !== undefined && !estimate) ||
    (outputCost !== undefined && !sell) ||
    (savings !== null && !Number.isSafeInteger(savings))
  return (
    <section className="panel mk-pad stack">
      <h2>Compare a custom exchange</h2>
      <p className="mk-note">
        Enter both sides of a recipe or NPC exchange from the game. Quantities round up to complete batches.
      </p>
      <div className="mk-custom">
        <div className="stack">
          <Button onClick={() => show('from')}>{from ? 'Change input' : 'Choose input'}</Button>
          {from && (
            <>
              <ItemLink
                item={from}
                sub={input ? 'Market · ' + silver(input.basePrice) + ' each' : 'Check availability in game'}
              />
              <Amount
                label="Input unit cost"
                value={inputCost}
                placeholder="Enter unit price"
                max={1e12}
                onChange={(v) => setPrice(from.id, v)}
                onClear={() => setPrice(from.id)}
              />
            </>
          )}
          <Amount label="Items spent per batch" value={required} min={1} max={100000} onChange={consume} />
        </div>
        <Button
          size="icon"
          aria-label="Swap exchange direction"
          disabled={!source || !result}
          onClick={() => {
            select(result)
            receive(source)
            consume(produced)
            output(required)
          }}
        >
          <ArrowRightLeft size={17} />
        </Button>
        <div className="stack">
          <Button onClick={() => show('to')}>{to ? 'Change output' : 'Choose output'}</Button>
          {to && (
            <>
              <ItemLink
                item={to}
                sub={outputQuote ? 'Market · ' + silver(outputQuote.basePrice) + ' each' : 'Check availability in game'}
              />
              <Amount
                label="Output unit value"
                value={outputCost}
                placeholder="Enter unit price"
                max={1e12}
                onChange={(v) => setPrice(to.id, v)}
                onClear={() => setPrice(to.id)}
              />
            </>
          )}
          <Amount label="Items received per batch" value={produced} min={1} max={100000} onChange={output} />
        </div>
      </div>
      <div className="mk-fields">
        <Amount label="Output target" value={target} min={1} max={100000} onChange={setTarget} />
        <Amount label="Extra cost per batch" value={fee} max={1e10} onChange={charge} />
      </div>
      {from && to && unsafe ? (
        <p className="mk-warning">Reduce the quantities to calculate these totals safely.</p>
      ) : (
        amounts &&
        to &&
        from && (
          <div className="stack">
            <div className="mk-stats">
              <Stat label="Batches">{silver(amounts.batches)}</Stat>
              <Stat label="Required">{silver(amounts.required)}</Stat>
              <Stat label="Produced">{silver(amounts.produced)}</Stat>
              <Stat label="Total cost">{estimate ? silver(estimate.total) : '—'}</Stat>
            </div>
            <div className="mk-stats">
              <Stat label="Cost per item">{estimate ? silver(estimate.unitCost) : '—'}</Stat>
              <Stat label="Saved vs buying target" className={tone(savings)}>
                {savings !== null ? silver(savings) : '—'}
              </Stat>
              <Stat label="Profit if all sold" className={tone(profit)}>
                {profit !== null ? silver(profit) : '—'}
              </Stat>
            </div>
            <p className="mk-note">
              {input
                ? input.currentStock >= amounts.required
                  ? 'Enough input stock.'
                  : 'Insufficient input stock.'
                : 'Check input stock in game.'}{' '}
              {outputQuote && outputQuote.currentStock < target ? 'Output is not fully stocked. ' : ''}
              {inputCost === undefined || outputCost === undefined
                ? 'Enter both unit prices to compare proceeds. '
                : ''}
              Selling uses your saved tax settings. Price edits stay in this calculation.
            </p>
          </div>
        )
      )}
      {pick && (
        <Modal
          open
          onOpenChange={(v) => {
            if (!v) show(undefined)
          }}
          title={pick === 'from' ? 'Exchange input' : 'Exchange output'}
          className="mk-dialog"
        >
          <ItemChoice
            onSelect={(v) => {
              if (pick === 'from') select(v.id)
              else receive(v.id)
              show(undefined)
            }}
          />
        </Modal>
      )}
    </section>
  )
}

export default function Exchanges() {
  const { params, set } = useFilters()
  const section = tools.find((item) => item.value === params.get('type'))?.value ?? 'furniture'
  const { catalog } = useMarket()
  const [manual, setManual] = useState(!catalog || params.get('mode') === 'quantities')
  return (
    <>
      <Tabs
        value={section}
        onChange={(v) => set({ type: v, q: '', target: '', stock: '', sort: '', grade: '' })}
        options={tools}
        aria-label="Exchange type"
      />
      {catalog && section !== 'seals' && section !== 'custom' && (
        <div className="mk-between">
          <p className="mk-note">
            {manual
              ? 'Quantities and manual costs. Stock and market prices are ignored.'
              : 'Prices and available stock come from your selected PC market.'}
          </p>
          <Button
            size="sm"
            onClick={() => {
              setManual(!manual)
              set({ mode: manual ? '' : 'quantities' })
            }}
          >
            {manual ? 'Use market quotes' : 'Plan by quantity'}
          </Button>
        </div>
      )}
      {section === 'custom' ? (
        <Custom />
      ) : section === 'seals' ? (
        <Seals />
      ) : !catalog || manual ? (
        <QuantityExchanges key={section} section={section} />
      ) : section === 'crafts' ? (
        <CrystalCrafts />
      ) : section === 'purified' ? (
        <Purified />
      ) : (
        <ExchangeList key={section} section={section} />
      )}
    </>
  )
}
