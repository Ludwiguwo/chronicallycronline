import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Calculator, ClipboardList } from 'lucide-react'
import { Button, Check, Empty, Modal, Select } from '@/components/ui'
import { silver } from '@/lib/format'
import { useSaved } from '@/lib/state'
import { Amount, Finder, ItemLink, Stat, useFilters, useMarket } from './common'
import { estimateCraft } from './crafting'
import { crystalCrafts } from './exchangeData'
import { standardTax, type TaxSettings } from './math'
import { matches, tone } from './model'

const number = (value: string | null, initial: number, min: number, max: number) =>
  value && /^\d{1,5}$/.test(value) ? Math.min(max, Math.max(min, Number(value))) : initial

const sorts = [
  { label: 'Most profit', value: 'profit' },
  { label: 'Most saved', value: 'savings' },
  { label: 'Lowest cost', value: 'total' },
] as const
const groups = [
  { label: 'All recipes', value: 'all' },
  { label: 'Amplified lightstones', value: 'amplified' },
  { label: 'Other crafts', value: 'other' },
]
type Result = NonNullable<ReturnType<typeof estimateCraft>>

export default function CrystalCrafts() {
  const { byId, tax } = useMarket()
  const { params, set } = useFilters()
  const [settings] = useSaved<TaxSettings>('market.tax', standardTax)
  const [detail, inspect] = useState<number>()
  const query = params.get('q') ?? ''
  const count = number(params.get('batch'), 1, 1, 20)
  const owned = number(params.get('owned'), 0, 0, 10000)
  const sort = sorts.find((v) => v.value === params.get('order'))?.value ?? 'profit'
  const group = groups.find((v) => v.value === params.get('recipe'))?.value ?? 'all'
  const stock = params.get('available') === '1'
  const options = useMemo(
    () =>
      crystalCrafts.flatMap((recipe) => {
        const row = estimateCraft(recipe, count, owned, byId, settings)
        return row ? [row] : []
      }),
    [count, owned, byId, settings],
  )
  const rows = options
    .filter((v) => (!stock || v.stocked) && (group === 'all' || group === v.recipe.group) && matches(v.product, query))
    .sort((a, b) => {
      const x = a[sort],
        y = b[sort]
      if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1
      return (sort === 'total' ? x - y : y - x) || a.product.id - b.product.id
    })
  const best = rows.filter((v) => v.stocked && v.profit !== null).sort((a, b) => b.profit! - a.profit!)[0]
  const current = options.find((v) => v.product.id === detail)
  return (
    <>
      <section className="panel mk-pad stack">
        <div className="mk-between">
          <h2>Heating with Magical Lightstone Crystals</h2>
          <Button size="sm" onClick={() => tax({ price: best?.product.basePrice ?? 0, quantity: count })}>
            <Calculator size={15} /> Adjust tax
          </Button>
        </div>
        <div className="mk-craft-settings">
          <Amount label="Items to craft" value={count} min={1} max={20} onChange={(v) => set({ batch: String(v) })} />
          <Amount label="Crystals on hand" value={owned} max={10000} onChange={(v) => set({ owned: String(v) })} />
          <p className="mk-note">
            Compare up to 20 results. Owned crystals count as free. Missing crystals use the cheapest in-stock exchanges
            after reserving the recipe ingredients.
          </p>
        </div>
        {best && (
          <div className="mk-fuel-best">
            <ItemLink item={best.product} sub={best.profit! > 0 ? 'Best in-stock profit' : 'Best in-stock result'} />
            <Stat label="Crafting cost">{silver(best.total!)}</Stat>
            <Stat label="After-tax profit" className={tone(best.profit)}>
              {silver(best.profit!)}
            </Stat>
          </div>
        )}
      </section>
      <div className="panel mk-results">
        <div className="mk-filters">
          <Finder query={query} onChange={(q) => set({ q })} placeholder="Find a heating recipe" shortcut />
          <Select aria-label="Recipe group" options={groups} value={group} onChange={(recipe) => set({ recipe })} />
          <Select aria-label="Sort crafts" options={[...sorts]} value={sort} onChange={(order) => set({ order })} />
          <Check label="Enough stock" checked={stock} onChange={(v) => set({ available: v ? '1' : '' })} />
        </div>
        {rows.length ? (
          <div className="table-scroll">
            <table className="data-table mk-table">
              <thead>
                <tr>
                  <th>Result</th>
                  <th>Crystals</th>
                  <th>Crafting cost</th>
                  <th>Buy outright</th>
                  <th>Saved</th>
                  <th>Sale profit</th>
                  <th>Inputs</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((v) => (
                  <tr key={v.product.id}>
                    <td>
                      <ItemLink
                        item={v.product}
                        sub={v.stocked ? 'Ingredients in stock' : 'Insufficient stock or quotes'}
                      />
                    </td>
                    <td>{silver(v.required)}</td>
                    <td>{v.total === null ? '—' : silver(v.total)}</td>
                    <td>
                      {silver(v.product.basePrice * count)}
                      {v.product.currentStock < count && <small className="mk-cell-note">Low stock</small>}
                    </td>
                    <td className={tone(v.savings)}>{v.savings === null ? '—' : silver(v.savings)}</td>
                    <td className={tone(v.profit)}>{v.profit === null ? '—' : silver(v.profit)}</td>
                    <td>
                      <Button
                        size="sm"
                        aria-label={'Materials for ' + v.product.name}
                        onClick={() => inspect(v.product.id)}
                      >
                        <ClipboardList size={15} /> List
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="No recipes match" description="Change the group, stock or search filter." />
        )}
        <p className="mk-note mk-inset">
          Savings compare total purchases. Sale profit deducts the saved market tax and all material costs. Check the
          in-game order book before trading.
        </p>
      </div>
      {current && <Materials row={current} close={() => inspect(undefined)} />}
    </>
  )
}

function Materials({ row, close }: { row: Result; close: () => void }) {
  const { byId } = useMarket()
  return (
    <Modal
      title="Heating materials"
      description={row.count + ' × ' + row.product.name + ' · Processing (L)'}
      className="mk-dialog mk-materials"
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
    >
      <div className="stack">
        {row.ingredients.map(({ id, quantity, item }) => (
          <div className="mk-shopping-row" key={id}>
            {item ? (
              <ItemLink item={item} sub={silver(quantity) + ' × ' + silver(item.basePrice)} />
            ) : (
              <span>
                #{id} · {quantity} needed
              </span>
            )}
            <div>
              <strong>{item ? silver(item.basePrice * quantity) : '—'}</strong>
              <small className={item && item.currentStock < quantity ? 'mk-warning' : ''}>
                {item ? silver(item.currentStock) + ' in stock' : 'No quote'}
              </small>
            </div>
          </div>
        ))}
        <div className="mk-between">
          <strong>{silver(row.required)} crystals</strong>
          <small>{silver(row.used)} on hand</small>
        </div>
        {row.exchange ? (
          <>
            {row.exchange.buy.map(({ id, count }) => {
              const item = byId.get(id)!
              return (
                <div key={id} className="mk-shopping-row">
                  <ItemLink item={item} sub={'Exchange ' + silver(count) + ' × ' + silver(item.basePrice)} />
                  <div>{silver(count * item.basePrice)}</div>
                </div>
              )
            })}
            {!!row.exchange.produced && (
              <p className="mk-note">
                Take these stones to Dalishain for {silver(row.exchange.produced)} crystals.{' '}
                {silver(row.exchange.produced + row.used - row.required)} left after heating.
              </p>
            )}
          </>
        ) : (
          <p className="mk-warning">Insufficient quoted stock to obtain the remaining crystals.</p>
        )}
        <div className="mk-breakdown">
          <div>
            <span>Total cost</span>
            <strong>{row.total === null ? '—' : silver(row.total)}</strong>
          </div>
          <div>
            <span>Estimated sale payout</span>
            <strong>{row.proceeds === null ? '—' : silver(row.proceeds)}</strong>
          </div>
          <div className="mk-total">
            <span>Estimated profit</span>
            <strong className={tone(row.profit)}>{row.profit === null ? '—' : silver(row.profit)}</strong>
          </div>
        </div>
        <div className="mk-between">
          <Button size="sm" variant="ghost" asChild>
            <Link to="/exchanges?type=crystals">All crystal exchanges</Link>
          </Button>
          <Button onClick={close}>Done</Button>
        </div>
      </div>
    </Modal>
  )
}
