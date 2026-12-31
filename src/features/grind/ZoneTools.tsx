import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Coins, RotateCcw } from 'lucide-react'
import { Button, ItemIcon, Select } from '@/components/ui'
import { silver } from '@/lib/format'
import { useRegion } from '@/lib/state'
import { useDropCatalog } from './DropPicker'
import { useDropPrices } from './dropPrices'
import { source, type Spot } from './catalog'
import { agrisGuides } from './agrisData'
import { agrisEstimate } from './zonePlanning'
import { dateLabel, Field, Reference } from './common'

const show = (n: number | null) => (n === null ? '—' : silver(n))

export function AgrisPlanner({ spot, price, onPrice }: { spot: Spot; price: number; onPrice: (n: number) => void }) {
  const guide = agrisGuides[spot.name]
  const [entry, choose] = useState(guide ? '0' : 'manual')
  const [points, setPoints] = useState(20_000)
  const [manual, setManual] = useState(0)
  const [kills, setKills] = useState(0)
  const [stack, setStack] = useState(0)
  const [amount, setAmount] = useState('0')
  const [bonus, setBonus] = useState('200')
  const group = entry === 'manual' ? undefined : guide?.groups[Number(entry)]
  const published = group?.[0]
  const cost = published === null ? null : published === undefined ? manual : published * 2
  const result = agrisEstimate({ points, cost, kills, stack, amount: Number(amount), bonus: Number(bonus), price })
  return (
    <div className="stack gr-agris">
      <div className="gr-fields gr-two">
        <Select
          label="Monster"
          value={entry}
          onChange={choose}
          options={[
            ...(guide?.groups ?? []).map(([, first, ...others], i) => ({
              label: first + (others.length ? ' +' + others.length : ''),
              value: String(i),
            })),
            { value: 'manual', label: 'Enter cost manually' },
          ]}
        />
        <Field label="Available Agris points" value={points} max={1e7} onChange={setPoints} required />
      </div>
      {group && guide ? (
        <div className="gr-caption gr-agris-source">
          <strong>
            {cost === null ? 'Agris Fever does not apply.' : silver(cost) + ' points per kill · estimate'}
          </strong>
          {group.length > 2 && <span>{group.slice(1).join(' · ')}</span>}
          <div className="row">
            <Reference citation={guide.source}>
              {published === null ? 'Exclusion' : silver(published!) + ' points'} · {source(guide.source).date}
            </Reference>
            {published !== null && <Reference citation={11022}>×2 · Dec 24</Reference>}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setManual(cost ?? 0)
                choose('manual')
              }}
            >
              Use in-game cost
            </Button>
          </div>
        </div>
      ) : (
        <div className="gr-fields gr-two">
          <Field label="Agris points per kill" value={manual} min={1} max={1e6} onChange={setManual} />
          <p className="gr-caption">
            Enter the current in-game cost. The December multiplier won’t be applied to your entry.
          </p>
        </div>
      )}
      <div className="gr-fields gr-two">
        <Select
          label="Agris Fever"
          value={cost === null ? '0' : bonus}
          disabled={cost === null}
          onChange={setBonus}
          options={[
            { label: 'Off', value: '0' },
            { label: 'Standard · +200%', value: '200' },
            { label: 'Margahan Ch. 5 · +300%', value: '300' },
          ]}
        />
        <Select
          label="Item Collection Gauge"
          value={amount}
          onChange={setAmount}
          options={[
            { label: 'Off', value: '0' },
            { label: 'Level 1 · +50%', value: '50' },
            { label: 'Level 2 · +100%', value: '100' },
          ]}
        />
      </div>
      <div className="gr-fields gr-three">
        <Field label="Planned kills" value={kills} min={1} max={1e7} onChange={setKills} />
        <Field label="Base junk per kill" value={stack} min={1} max={1e6} onChange={setStack} />
        <Field label="Silver per unit" value={price} max={1e13} onChange={onPrice} />
      </div>
      {result ? (
        <dl className="gr-stat-grid" aria-live="polite">
          <div>
            <dt>Kills covered by budget</dt>
            <dd className="gr-gold">{show(result.budget)}</dd>
          </div>
          <div>
            <dt>Agris spent</dt>
            <dd>{kills ? show(result.spent) : '—'}</dd>
          </div>
          <div>
            <dt>Points left</dt>
            <dd>{kills ? show(result.left) : '—'}</dd>
          </div>
          <div>
            <dt>Junk including gauge</dt>
            <dd>{show(result.units)}</dd>
          </div>
          <div>
            <dt>Extra from Agris</dt>
            <dd>{show(result.extra)}</dd>
          </div>
          <div>
            <dt>Vendor silver</dt>
            <dd className="gr-gold">{show(result.total)}</dd>
          </div>
        </dl>
      ) : (
        <p role="alert" className="gr-warning">
          Use whole, non-negative amounts within the fields’ limits.
        </p>
      )}
      <p className="gr-caption">
        {result && result.units !== null && price && result.total === null
          ? 'The total is too large to display exactly. '
          : ''}
        {cost === 0 && bonus !== '0' ? 'Enter a per-kill cost to calculate the budget. ' : ''}
        {(!kills || !stack) && 'Add kills and a base stack to estimate loot. '}
        This estimate adds the gauge and Agris bonuses, rounds down each fixed stack and spends points only on full
        kills. Variable drops and other buffs can change the result.
      </p>
      <div className="row gr-caption">
        <Reference citation={145}>Agris Fever</Reference>
        <Reference citation={11022}>Doubled bonuses</Reference>
        <Reference citation={391}>Collection gauge</Reference>
      </div>
    </div>
  )
}

export function ZoneLoot({ spot, archived }: { spot: Spot; archived: boolean }) {
  const region = useRegion()
  const { market, loading, error, reload } = useDropCatalog(region)
  const { lookup } = useDropPrices(region)
  const drops = spot.drops
    .map((name) => {
      const found = market.match({ item: name, id: 0 })
      const custom = archived ? lookup(found?.id ?? 0, name) : undefined
      const priority = found?.basePrice ? 2 : custom ? 1 : 0
      return { name, found, custom, priority }
    })
    .sort((a, b) => b.priority - a.priority)
  const quoted = drops.filter((d) => d.found?.basePrice).length
  return (
    <div className="stack">
      <div className="gr-between">
        <h3>Notable drops</h3>
        <div className="row">
          <Reference citation={spot.source} />
          {spot.evidence?.drops && spot.evidence.source !== spot.source && (
            <Reference citation={spot.evidence.source}>Loot changes · {source(spot.evidence.source).date}</Reference>
          )}
        </div>
      </div>
      {spot.trash && (
        <div className="gr-caption gr-zone-vendor">
          <Coins size={16} />{' '}
          <span>
            {spot.trash.name} · <strong>{silver(spot.trash.price)}</strong> silver each
          </span>
          <Reference citation={spot.trash.source}>Vendor price</Reference>
          {spot.alt && (
            <span>
              {spot.alt.name} · {silver(spot.alt.price)} silver each
            </span>
          )}
        </div>
      )}
      {spot.drops.length > 0 && (
        <>
          <div className="gr-caption row">
            {error ? (
              <>
                {error}
                <Button size="sm" variant="ghost" onClick={reload}>
                  <RotateCcw size={14} />
                  Retry
                </Button>
              </>
            ) : loading ? (
              'Checking the regional market…'
            ) : (
              market.quote && (
                <>
                  {region} {market.stale ? 'cached prices' : 'base prices'} · {market.quote.source} ·{' '}
                  {dateLabel(market.quote.asOf, true)}
                  <span>
                    {quoted} of {drops.length} priced
                  </span>
                </>
              )
            )}
          </div>
          <div className="table-scroll gr-zone-loot">
            <table className="data-table gr-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>PC {region} base</th>
                  {archived && <th>Custom price</th>}
                </tr>
              </thead>
              <tbody>
                {drops.map(({ name, found, custom }) => {
                  return (
                    <tr key={name}>
                      <td>
                        {found ? (
                          <Link className="gr-drop gr-zone-item" to={'/market/item/' + found.id + '/0'}>
                            <ItemIcon id={found.id} size={26} />
                            {name}
                            <ArrowUpRight size={13} />
                          </Link>
                        ) : (
                          <span className="gr-drop">
                            <ItemIcon id={0} size={26} />
                            {name}
                          </span>
                        )}
                      </td>
                      <td>{found?.basePrice ? silver(found.basePrice) : '—'}</td>
                      {archived && (
                        <td>
                          <Link
                            aria-label={'Journal price for ' + name}
                            className="gr-reference"
                            to={
                              '/grind-tracker/custom-prices?' +
                              (found ? 'item=' + found.id : 'drop=' + encodeURIComponent(name))
                            }
                          >
                            {custom ? silver(custom.price) : 'Set price'}
                          </Link>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
      <p className="gr-caption">
        Published drops are examples. Prices exclude trading fees. A dash means there’s no matching quote. Check the
        game for current eligibility and drop conditions.
      </p>
    </div>
  )
}
