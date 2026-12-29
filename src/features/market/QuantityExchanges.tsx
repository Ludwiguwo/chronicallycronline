import { useState } from 'react'
import { ClipboardList, Copy } from 'lucide-react'
import { Button, Empty, Modal, Select } from '@/components/ui'
import { copyText } from '@/lib/clipboard'
import { silver } from '@/lib/format'
import { Amount, Finder, ItemLink, Stat, useFilters, useMarket } from './common'
import { enhance, matches } from './model'
import { blessingInputs } from './exchangeData'
import {
  blessingPlan,
  priceKey,
  quantityPlan,
  quantityPlans,
  type Costs,
  type Material,
  type QuantityGroup,
} from './quantityPlan'

const headings = {
  furniture: 'Remnants of Mystic Beasts',
  crystals: 'Magical Lightstone Crystals',
  lantern: 'Dehkia’s Light',
  crafts: 'Heating with Magical Lightstone Crystals',
  purified: 'Purified lightstones',
}
const tips = {
  furniture:
    'Trade trophies or Breath of Narcion / Omua with Dalishain. Choose Blessing to assemble a full scroll recipe.',
  crystals: 'Check your Alchemy Guru 1 requirement before trading with Dalishain.',
  lantern:
    'Heat an eligible PRI, DUO or TRI accessory with 10 Magical Lightstone Crystals. One light restores one minute of use.',
  crafts: 'The list shows each Heating recipe for the requested number of finished items.',
  purified:
    'Compare the NPC fee with both Guru alchemy options. Quantities assume one result per successful attempt. Bonus results are excluded.',
}
const initial: Record<QuantityGroup, number> = { furniture: 10, crystals: 350, lantern: 300, crafts: 1, purified: 1 }
type Plan = (typeof quantityPlans.furniture)[number]

export default function QuantityExchanges({ section }: { section: QuantityGroup }) {
  const { identities } = useMarket()
  const { params, set } = useFilters()
  const query = (params.get('q') ?? '').slice(0, 100)
  const desired = Number(params.get('target'))
  const target = Number.isSafeInteger(desired) && desired > 0 ? Math.min(desired, 10000) : initial[section]
  const [prices, setPrices] = useState<Costs>({})
  const [active, show] = useState<Plan>()
  const [effect, buff] = useState('0'),
    [batch, pack] = useState('10'),
    [material, choose] = useState('hide')
  const grade = ['1', '2', '3'].find((v) => v === params.get('grade')) ?? ''
  const fuel = section === 'lantern'
  const input = section === 'furniture' || section === 'crystals' || fuel
  function name({ id, sid, label }: Material) {
    const item = identities.get(id)
    return (sid ? enhance(sid, 20) + ' ' : '') + (item?.localName ?? item?.name ?? label ?? 'Item #' + id)
  }
  const product = (p: Plan) => (typeof p.product === 'number' ? name({ id: p.product, count: 1 }) : p.product)
  const rows = quantityPlans[section].filter((plan) => {
    if (fuel && grade && plan.materials[0].sid !== Number(grade)) return false
    if (!query) return true
    const ids = plan.materials.map((m) => m.id)
    if (typeof plan.product === 'number') ids.push(plan.product)
    return (
      matches({ id: 0, name: plan.method + ' ' + product(plan) }, query) ||
      ids.some((id) => {
        const row = identities.get(id)
        return row && matches(row, query)
      })
    )
  })
  const order = active && quantityPlan(active, target, prices)
  function update(key: string, value?: number) {
    setPrices((old) => ({ ...old, [key]: value }))
  }
  return (
    <>
      <section className="panel mk-results">
        <div className="mk-exchange-settings mk-pad">
          <div>
            <h2>{headings[section]}</h2>
            <p className="mk-note">{tips[section]}</p>
          </div>
          <Amount
            label={fuel ? 'Minutes needed' : 'Target quantity'}
            value={target}
            min={1}
            max={10000}
            onChange={(n) => set({ target: String(n) })}
          />
        </div>
        {section === 'furniture' && (
          <div className="row mk-inset mk-quantity-controls">
            <Select
              aria-label="Blessing effect"
              value={effect}
              options={blessingInputs.map((r, i) => ({ value: String(i), label: r.label }))}
              onChange={buff}
            />
            <Select
              aria-label="Batch size"
              value={batch}
              options={[
                { value: '10', label: '10 scrolls' },
                { value: '100', label: '100 scrolls' },
              ]}
              onChange={pack}
            />
            <Select
              aria-label="Binding material"
              value={material}
              options={[
                { value: 'hide', label: 'Supreme hide' },
                { value: 'parchment', label: 'Mystical Parchment' },
              ]}
              onChange={choose}
            />
            <Button
              onClick={() => show(blessingPlan(Number(effect), batch === '10' ? 10 : 100, material === 'parchment'))}
            >
              <ClipboardList size={15} />
              Blessing recipe
            </Button>
          </div>
        )}
        <div className="mk-filters">
          <Finder query={query} onChange={(q) => set({ q })} placeholder="Find an item, ingredient or ID" shortcut />
          {fuel && (
            <Select
              aria-label="Enhancement level"
              value={grade}
              onChange={(grade) => set({ grade })}
              options={[
                { label: 'All levels', value: '' },
                ...['PRI', 'DUO', 'TRI'].map((label, i) => ({ label, value: String(i + 1) })),
              ]}
            />
          )}
          <small>{rows.length} options · Complete batches</small>
        </div>
        {rows.length ? (
          <div className="table-scroll">
            <table className="data-table mk-table">
              <thead>
                <tr>
                  <th>{input ? 'Ingredient' : 'Product'}</th>
                  <th>Per batch</th>
                  <th>Batches</th>
                  <th>{fuel ? 'Minutes' : 'Produced'}</th>
                  <th>Surplus</th>
                  <th>
                    <span className="sr-only">Plan</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((plan) => {
                  const item = identities.get(input ? plan.materials[0].id : Number(plan.product))
                  const sid = input ? plan.materials[0].sid : undefined
                  const result = quantityPlan(plan, target, prices)!
                  return (
                    <tr key={(item?.id ?? product(plan)) + '-' + (sid ?? 0) + '-' + plan.method}>
                      <td>
                        {item ? (
                          <ItemLink item={{ ...item, sid }} sub={plan.method} />
                        ) : input ? (
                          name(plan.materials[0])
                        ) : (
                          product(plan)
                        )}
                      </td>
                      <td>{silver(plan.amount)}</td>
                      <td>{silver(result.batches)}</td>
                      <td className="mk-gold">{silver(result.produced)}</td>
                      <td>{silver(result.surplus)}</td>
                      <td>
                        <Button size="sm" onClick={() => show(plan)}>
                          <ClipboardList size={14} />
                          Materials
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="No recipes match" description="Try a different ingredient or item ID." />
        )}
      </section>
      {active && order && (
        <Modal
          open
          onOpenChange={(v) => {
            if (!v) show(undefined)
          }}
          title={product(active)}
          description={active.method + ' · ' + silver(order.batches) + (order.batches === 1 ? ' batch' : ' batches')}
          className="mk-dialog"
        >
          <div className="stack">
            <div className="mk-stats">
              <Stat label="Target">{silver(target)}</Stat>
              <Stat label="Produced">{silver(order.produced)}</Stat>
              <Stat label="Surplus">{silver(order.surplus)}</Stat>
            </div>
            <p className="mk-note">
              Enter silver per item. Use 0 for ingredients you want to count as free. These prices last until you leave
              this section.
            </p>
            {order.materials.map((m) => {
              const key = priceKey(m)
              return (
                <div key={key} className="mk-quantity-row">
                  <div>
                    <strong>
                      {silver(m.count)} × {name(m)}
                    </strong>
                    <small>{m.subtotal === null ? 'Enter unit cost' : silver(m.subtotal) + ' silver'}</small>
                  </div>
                  <Amount
                    compact
                    label={'Unit cost of ' + name(m)}
                    placeholder="Unit cost"
                    value={prices[key]}
                    max={1e10}
                    onChange={(v) => update(key, v)}
                    onClear={() => update(key)}
                  />
                </div>
              )
            })}
            <div className="mk-breakdown">
              {order.fee > 0 && (
                <div>
                  <span>NPC fee</span>
                  <strong>{silver(order.fee)}</strong>
                </div>
              )}
              <div>
                <span>Cost per result</span>
                <strong>{order.total === null ? '—' : silver(order.total / order.produced)}</strong>
              </div>
              <div className="mk-total">
                <span>Total cost</span>
                <strong>{order.total === null ? '—' : silver(order.total)}</strong>
              </div>
            </div>
            {order.total === null && order.materials.every((m) => prices[priceKey(m)] !== undefined) && (
              <p role="alert" className="mk-warning">
                Reduce the target or price to calculate this total safely.
              </p>
            )}
            <div className="mk-between">
              <Button
                onClick={() =>
                  void copyText(
                    [
                      silver(order.produced) + ' × ' + product(active),
                      ...order.materials.map((m) => silver(m.count) + ' × ' + name(m)),
                      ...(order.fee ? ['NPC fee · ' + silver(order.fee)] : []),
                    ].join('\n'),
                    'Materials copied',
                  )
                }
              >
                <Copy size={14} />
                Copy list
              </Button>
              <Button variant="primary" onClick={() => show(undefined)}>
                Done
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
