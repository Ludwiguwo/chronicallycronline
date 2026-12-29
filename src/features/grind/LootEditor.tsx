import { useState } from 'react'
import { DropPicker, useDropCatalog } from './DropPicker'
import { addToLoot, asCost, isCustomQuote, pendingPrices, validQuote, type NamedDrop, type Quote } from './dropCatalog'
import { useDropPrices } from './dropPrices'
import { AlertCircle, Coins, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Check, Input, ItemIcon, Select } from '@/components/ui'
import { api, errorMessage } from '@/lib/api'
import { silver } from '@/lib/format'
import { Amount, Field, dateLabel } from './common'
import { channels, itemProceeds, type Loot, type Session } from './session'
import type { Spot } from './catalog'

const channelChoices = Object.entries(channels).map(([value, label]) => ({ value, label }))
const quickLife = ['Black Gem Fragment', 'Sharp Black Crystal Shard', 'Trace of Nature']
const quickPve = ['Caphras Stone', 'Black Stone', 'Sealed Black Magic Crystal']

export default function LootEditor({
  session,
  spot,
  customDrops,
  onChange,
  onBusy,
}: {
  session: Session
  spot?: Spot
  customDrops?: string[]
  onChange: (loot: Loot[]) => void
  onBusy: (busy: boolean) => void
}) {
  const { region, loot, tax } = session

  const { market, loading, error, reload } = useDropCatalog(region)
  const { apply, lookup, rules, corrupt } = useDropPrices(region)
  const extras = rules.filter((r) => r.enabled)
  const [busy, setBusy] = useState(false)
  const [expandedSpot, expand] = useState('')
  const suggestions = [
    ...new Set([
      ...(spot?.drops.slice(0, 6) ?? []),
      ...(customDrops ?? []),
      ...(session.mode === 'life' ? quickLife : quickPve),
      ...(spot?.drops.slice(6) ?? []),
    ]),
  ]
  const patch = (index: number, fields: Partial<Loot>) =>
    onChange(loot.map((l, i) => (i === index ? { ...l, ...fields } : l)))

  function add(drop: NamedDrop, override?: Partial<Loot>) {
    const line = apply({ ...market.marketLine(drop, region), ...override })
    const next = addToLoot(loot, line)
    if (!next) {
      toast.error('A session holds up to 80 different items.')
      return
    }
    onChange(next)
  }
  const missing = pendingPrices(loot, market, apply)
  const fill = async () => {
    if (busy || !missing.count) return
    setBusy(true)
    onBusy(true)
    try {
      let quotes: (Quote & { prices: Record<string, number> }) | undefined
      if (missing.ids.length) {
        try {
          const result = await api<Quote & { prices: Record<string, number> }>(
            '/api/market/prices?region=' + region + '&ids=' + missing.ids.join(','),
          )
          if (!validQuote(result) || !result.prices) throw Error()
          quotes = result
        } catch (err) {
          toast.error(errorMessage(err))
        }
      }
      const { rows, changed } = missing.fill(region, quotes)
      if (changed) {
        onChange(rows)
        toast.success('Filled ' + changed + ' item price' + (changed === 1 ? '' : 's') + '.', {
          description: [
            missing.custom ? missing.custom + ' custom' : '',
            quotes ? quotes.source + ' · ' + dateLabel(quotes.asOf, true) : '',
          ]
            .filter(Boolean)
            .join(' · '),
        })
      }
      if (changed < missing.count && quotes)
        toast.warning('Some items have no quote. Enter their unit prices manually.')
    } finally {
      setBusy(false)
      onBusy(false)
    }
  }
  return (
    <section className="gr-rows">
      <div className="gr-between">
        <h3>Items & consumables</h3>
        <div className="row">
          {!!missing.count && (
            <Button size="sm" loading={busy} onClick={fill}>
              <RefreshCw size={14} />
              Fill {region} prices
            </Button>
          )}
          <DropPicker market={market} loading={loading} onPick={(drop) => add(drop)} extras={extras} lookup={lookup}>
            <Button disabled={busy} size="sm">
              <Plus size={15} />
              Add item
            </Button>
          </DropPicker>
        </div>
      </div>
      <div className="row gr-quick-items">
        {spot?.alt && (
          <Button
            disabled={busy}
            size="sm"
            onClick={() =>
              add({ item: spot.alt!.name, id: 0 }, { price: spot.alt!.price, channel: 'vendor', quote: undefined })
            }
          >
            <Coins size={14} />
            {spot.alt.name}
          </Button>
        )}
        {(expandedSpot === session.spot ? suggestions : suggestions.slice(0, 10)).map((name) => {
          const found = market.match({ item: name, id: 0 })
          const bound = name === spot?.drops.at(-1) && spot.goal && name !== spot.drops[0] && !found
          return (
            <Button
              key={name}
              disabled={busy}
              size="sm"
              onClick={() => add({ item: name, id: 0 }, bound ? { channel: 'keep' } : {})}
            >
              {found ? <ItemIcon id={found.id} size={20} /> : <Plus size={13} />}
              {name}
            </Button>
          )
        })}
        {suggestions.length > 10 && (
          <Button
            size="sm"
            variant="ghost"
            aria-expanded={expandedSpot === session.spot}
            onClick={() => expand(expandedSpot === session.spot ? '' : session.spot)}
          >
            {expandedSpot === session.spot ? 'Fewer drops' : '+' + (suggestions.length - 10) + ' more drops'}
          </Button>
        )}
      </div>
      {error ? (
        <div className="row gr-caption">
          <AlertCircle size={14} />
          {error}
          <Button variant="ghost" size="sm" onClick={reload}>
            Retry
          </Button>
        </div>
      ) : (
        <div className="gr-caption">
          {market.quote
            ? region +
              (market.stale ? ' cached snapshot · ' : ' base prices · ') +
              market.quote.source +
              ' · ' +
              dateLabel(market.quote.asOf, true)
            : 'Loading ' + region + ' market prices…'}
        </div>
      )}
      {corrupt && (
        <div role="alert" className="gr-warning">
          Your custom prices could not be read. Only market and manual prices are available.
        </div>
      )}
      {loot.map((item, index) => {
        const rule = item.channel !== 'cost' ? lookup(item.id, item.item) : undefined
        const base = market.match(item)
        const custom = isCustomQuote(item.quote?.source)
        const showRule =
          rule &&
          (!custom || rule.price !== item.price || rule.asOf !== item.quote?.asOf || rule.source !== item.quote?.source)
        return (
          <div className="gr-loot-row" key={index}>
            <div className="gr-item-name">
              <ItemIcon id={item.id} name={item.item} size={30} />
              <Input
                disabled={busy}
                aria-label={'Item ' + (index + 1)}
                value={item.item}
                required
                maxLength={96}
                onChange={(e) => patch(index, { item: e.target.value, id: 0, quote: undefined, price: 0 })}
              />
            </div>
            <Select
              aria-label={item.item + ' treatment'}
              disabled={busy}
              value={item.channel}
              options={channelChoices}
              onChange={(channel) =>
                patch(
                  index,
                  channel === 'cost' ? asCost(item, market, region) : { channel: channel as Loot['channel'] },
                )
              }
            />
            <Field
              label="Quantity"
              aria={item.item + ' quantity'}
              value={item.quantity}
              min={1}
              required
              disabled={busy}
              max={100000000}
              onChange={(quantity) => patch(index, { quantity })}
            />
            <Field
              label="Unit price"
              aria={item.item + ' unit price'}
              value={item.price}
              disabled={busy}
              max={1e13}
              onChange={(price) => patch(index, { price, quote: undefined })}
            />
            <div className="gr-row-total">
              <span title={item.quote ? item.quote.source + ' · ' + dateLabel(item.quote.asOf, true) : 'Manual price'}>
                <Amount n={itemProceeds(item, tax)} />
              </span>
              <Button
                size="icon"
                variant="ghost"
                aria-label={'Remove ' + item.item}
                disabled={busy}
                onClick={() => onChange(loot.filter((_, i) => i !== index))}
              >
                <Trash2 size={15} />
              </Button>
            </div>
            <div className="gr-quote-info gr-caption row">
              {item.quote ? (
                <span className={custom ? 'gr-gold' : undefined}>
                  {item.quote.source} · {dateLabel(item.quote.asOf, true)}
                </span>
              ) : (
                <span>{item.price ? 'Manual price' : 'No price'}</span>
              )}
              {showRule && (
                <Button size="sm" variant="ghost" disabled={busy} onClick={() => patch(index, apply(item))}>
                  Use {rule.source.toLowerCase()} · {silver(rule.price)}
                </Button>
              )}
              {!!base?.basePrice && !!market.quote && (custom || !item.quote || item.price !== base.basePrice) && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() =>
                    patch(index, { id: base.id, price: base.basePrice, quote: { region, ...market.quote! } })
                  }
                >
                  Use market · {silver(base.basePrice)}
                </Button>
              )}
              {item.channel === 'market' && !tax.tradeBonus && (
                <Check
                  className="gr-row-pass"
                  disabled={busy}
                  label="Trade pass (+5%)"
                  aria-label={'Use a trade pass for ' + item.item}
                  checked={!!item.pass}
                  onChange={(pass) => patch(index, { pass })}
                />
              )}
            </div>
            {(!item.id || item.id !== market.match({ item: item.item, id: 0 })?.id) &&
              item.channel !== 'keep' &&
              item.channel !== 'vendor' && (
                <Field
                  label="Item ID (optional)"
                  aria={item.item + ' item ID'}
                  value={item.id}
                  max={999999999}
                  disabled={busy}
                  onChange={(id) => patch(index, { id, quote: undefined, ...(item.quote ? { price: 0 } : {}) })}
                />
              )}
          </div>
        )
      })}
      {loot.length > 0 && (
        <div className="gr-caption">
          Market sales include tax. Vendor sales pay full price. Kept items add no silver. Costs are subtracted in full.
        </div>
      )}
    </section>
  )
}
