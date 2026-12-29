import { useMemo, useState } from 'react'
import { ScanText, Trash2, PackageOpen, RefreshCw, ChevronDown, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Collapsible } from 'radix-ui'
import { toast } from 'sonner'
import { Button, ItemIcon, Input, Select } from '@/components/ui'
import { useItemDirectory } from '@/lib/marketDirectory'
import { useLabeledItems } from '@/lib/itemLabels'
import { useMarketRequest } from '@/features/market/common'
import { itemPath, type Listing, type Source } from '@/features/market/model'
import { useDropPrices } from '@/features/grind/dropPrices'
import { itemProceeds, channels, type Region, type Loot } from '@/features/grind/session'
import type { Spot } from '@/features/grind/catalog'
import { silver } from '@/lib/format'
import { ItemPicker } from './Picker'
import { Supplies } from './Supplies'
import { useDropAlerts } from './dropAlerts'
import { ReadLog } from './ReadLog'
import { addLoot, type MatchedLine, type LootItem, marketIndex, marketLoot, type Draft } from './loot'

type Props = {
  life?: boolean
  spot?: Spot
  draft: Draft
  patch: (patch: Partial<Draft>) => void
  region: Region
  compact: boolean
  seconds: number
  manual: boolean
}
const how = Object.entries(channels).map(([value, label]) => ({ value, label }))
const max = (value: string, n = 1e14) => Math.min(n, Math.max(0, Math.floor(Number(value) || 0)))
export function LootPanel({ life, spot, draft, patch, region, compact, seconds, manual }: Props) {
  const [reading, read] = useState(false)
  const { lookup, apply, rules } = useDropPrices(region)
  const vendorPrice = spot?.trash ? lookup(0, spot.trash.name) : undefined
  const currentCustom = !!vendorPrice && vendorPrice.price === draft.price
  const request = useMarketRequest<Source<Listing[]>>('catalog', 0, 600000)
  const catalog = request.data
  const directory = useItemDirectory(!catalog && !!request.error)
  const { items } = useLabeledItems<LootItem>(catalog?.data ?? directory.items)
  const index = useMemo(() => marketIndex(items), [items])
  const byId = useMemo(() => new Map((catalog?.data ?? []).map((item) => [item.id, item])), [catalog])
  const labels = useMemo(() => new Map(items.map((item) => [item.id, item.localName])), [items])
  const cue = useDropAlerts()
  function append(values: MatchedLine[], announced = false) {
    const updated = addLoot(draft, values)
    if (!updated) {
      toast.error('Review item quantities. A session can hold 80 loot types.')
      return false
    }
    if (!announced) cue(values)
    patch({ trash: updated.trash, price: updated.price, loot: updated.loot })
    return true
  }
  function add(row: LootItem) {
    append([{ value: apply(marketLoot(row, catalog, region)), known: true, trash: false }])
  }
  function custom(name: string) {
    if (draft.loot.length + (draft.supplies?.length ?? 0) >= 80) {
      toast.error('A session can hold 80 loot types.')
      return
    }
    patch({ loot: [...draft.loot, apply({ item: name, id: 0, quantity: 1, price: 0, channel: 'vendor' })] })
  }
  function edit(index: number, change: Partial<Loot>) {
    patch({ loot: draft.loot.map((l, i) => (i === index ? { ...l, ...change } : l)) })
  }
  function remove(index: number) {
    patch({ loot: draft.loot.filter((_, i) => i !== index) })
  }
  function reprice() {
    let updated = 0
    const loot = draft.loot.map((l) => {
      const row = byId.get(l.id)
      const source =
        row?.basePrice && l.channel === 'market' ? { ...l, ...marketLoot(row, catalog, region, l.quantity) } : l
      const next = apply(source)
      if (next !== l) updated++
      return next
    })
    if (vendorPrice) updated++
    patch({ loot, ...(vendorPrice ? { price: vendorPrice.price } : {}) })
    toast.success(
      updated ? 'Updated ' + updated + ' ' + (updated === 1 ? 'price' : 'prices') : 'No new prices available',
    )
  }
  const result = (
    <div className="cr-lines">
      {draft.loot.length === 0 ? (
        <div className="cr-zero">
          <PackageOpen size={29} strokeWidth={1.6} />
          <h3>No extra drops yet</h3>
          <p>Add a market or custom item, paste your log or read a screenshot.</p>
        </div>
      ) : (
        <>
          <div className="cr-columns" aria-hidden>
            <span>Item</span>
            <span>Action</span>
            <span>Quantity</span>
            <span>Unit price</span>
            <span>Net silver</span>
            <span />
          </div>
          {draft.loot.map((v, i) => {
            const display = labels.get(v.id) || v.item || 'Custom item'
            return (
              <div className="cr-item" key={i}>
                <div className="cr-name">
                  <ItemIcon id={v.id} name={v.item} size={31} />
                  {v.id ? (
                    <Link title={v.item} to={itemPath(v.id, 0)} target="_blank" rel="noreferrer">
                      {display}
                      <ArrowUpRight size={13} />
                    </Link>
                  ) : (
                    <Input
                      required
                      maxLength={96}
                      placeholder="Item name"
                      aria-label={'Custom item ' + (i + 1)}
                      value={v.item}
                      onChange={(e) =>
                        edit(i, { item: e.target.value, ...(v.quote ? { price: 0, quote: undefined } : {}) })
                      }
                      onBlur={() => {
                        if (!v.price && v.item.trim()) edit(i, apply(v))
                      }}
                    />
                  )}
                </div>
                <Select
                  aria-label={'Action for ' + display}
                  value={v.channel}
                  options={how}
                  onChange={(value) => edit(i, { channel: value as Loot['channel'] })}
                />
                <Input
                  aria-label={'Quantity of ' + display}
                  value={v.quantity || ''}
                  min={1}
                  max={1e8}
                  type="number"
                  placeholder="1"
                  onChange={(e) => edit(i, { quantity: max(e.target.value, 1e8) })}
                />
                <Input
                  aria-label={'Unit price of ' + display}
                  title={v.quote ? v.quote.source + ' · ' + new Date(v.quote.asOf).toLocaleString() : 'Manual price'}
                  value={v.price || ''}
                  min={0}
                  max={1e13}
                  type="number"
                  placeholder="Unpriced"
                  onChange={(e) => edit(i, { price: max(e.target.value, 1e13), quote: undefined })}
                />
                <span className="cr-subtotal" title={silver(itemProceeds(v, draft.tax))}>
                  {v.channel === 'keep' ? 'Kept' : !v.price ? '—' : silver(itemProceeds(v, draft.tax), true)}
                </span>
                <Button size="icon" variant="ghost" aria-label={'Remove ' + display} onClick={() => remove(i)}>
                  <Trash2 size={15} />
                </Button>
              </div>
            )
          })}
        </>
      )}
      <div className="cr-source">
        <small>
          {request.loading
            ? 'Retrieving prices…'
            : catalog
              ? 'PC ' +
                region +
                ' · ' +
                catalog.source +
                ' · ' +
                (catalog.stale ? 'Snapshot ' : '') +
                new Date(catalog.asOf).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
              : directory.data
                ? 'Item directory · No ' + region + ' prices. Enter prices manually.'
                : 'Market unavailable · Enter prices manually'}
        </small>
        <div className="row">
          <Link to="/grind-tracker/custom-prices" className="cc-more-link">
            Custom prices{rules.length ? ' · ' + rules.length : ''}
            <ArrowUpRight size={13} />
          </Link>
          {!catalog && (
            <Button size="sm" variant="ghost" onClick={request.reload} disabled={request.loading}>
              Retry
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={reprice}
            disabled={
              !vendorPrice &&
              !draft.loot.some(
                (l) =>
                  l.channel !== 'cost' &&
                  ((l.channel === 'market' && byId.get(l.id)?.basePrice) || lookup(l.id, l.item)),
              )
            }
          >
            <RefreshCw size={13} />
            Update prices
          </Button>
        </div>
      </div>
    </div>
  )
  return (
    <>
      <section className="panel cr-loot">
        <header className="cr-block-head">
          <h2>
            Loot <span>{draft.loot.length}</span>
          </h2>
          <div className="row">
            <Button onClick={() => read(true)}>
              <ScanText size={16} />
              Read log
            </Button>
            <ItemPicker items={items} add={add} custom={custom} />
          </div>
        </header>
        <div className="cr-trash">
          <div>
            <h3>{spot?.trash?.name ?? (life ? 'Vendor items' : 'Junk loot')}</h3>
            <small>
              {currentCustom
                ? vendorPrice.source + ' · ' + region
                : spot?.trash
                  ? spot.source
                    ? 'Vendor price · Check your item tooltip'
                    : 'Custom vendor price · Check your definition'
                  : 'Enter the NPC price per item'}
            </small>
          </div>
          <Input
            type="number"
            min={0}
            max={1e8}
            label="Quantity"
            placeholder="0"
            value={draft.trash || ''}
            onChange={(e) => patch({ trash: max(e.target.value, 1e8) })}
          />
          <Input
            type="number"
            min={0}
            max={1e13}
            label="Unit price"
            placeholder="0"
            value={draft.price || ''}
            onChange={(e) => patch({ price: max(e.target.value, 1e13) })}
          />
          <div className="cr-trash-total">
            <small>Total silver</small>
            <strong title={silver(draft.price * draft.trash)}>{silver(draft.price * draft.trash, true)}</strong>
          </div>
        </div>
        {compact && draft.loot.length > 3 ? (
          <Collapsible.Root>
            <Collapsible.Trigger className="cr-collapsible">
              Edit {draft.loot.length} items
              <ChevronDown size={15} />
            </Collapsible.Trigger>
            <Collapsible.Content>{result}</Collapsible.Content>
          </Collapsible.Root>
        ) : (
          result
        )}
        {reading && (
          <ReadLog
            key={region}
            draft={draft}
            region={region}
            catalog={catalog}
            index={index}
            spot={spot}
            close={() => read(false)}
            append={append}
            cue={cue}
          />
        )}
      </section>
      <Supplies draft={draft} patch={patch} seconds={seconds} manual={manual} prices={byId} />
    </>
  )
}
