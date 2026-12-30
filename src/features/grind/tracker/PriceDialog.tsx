import { useState } from 'react'
import { ToggleGroup } from 'radix-ui'
import { toast } from 'sonner'
import { Input } from '@/components/ui'
import { readSaved, moveSaved } from '@/lib/state'
import { dropPriceKey, dropPricesSchema, normalizedItem, ruleValue, type PriceRule } from '../dropModel'
import { collect, type Tax } from '../session'
import { Action, ItemArt, Sheet, Tip } from './controls'
import { baseKey, concisePrice, formulas, unitValue } from './economy'
import { dropByKey, type TrackerDrop } from './locations'
import type { PriceContext } from './usePrices'
import { number } from './stats'

export const trackerTax: Tax = { valuePack: true, tradeBonus: false, fame: 0 }
export function findRule(rules: PriceRule[], drop: TrackerDrop) {
  const id = drop.level ? 0 : drop.marketId
  return (
    rules.find((r) => id && id === r.id) ??
    rules.find((r) => normalizedItem(drop.name) === normalizedItem(r.item) && (!id || !r.id || r.id === id))
  )
}
export function Formula({
  drop,
  prices,
  names = false,
  choose,
}: {
  drop: TrackerDrop
  prices: PriceContext
  names?: boolean
  choose?: (d: TrackerDrop) => void
}) {
  const formula = formulas[baseKey(drop)]
  if (!formula) return null
  return (
    <div className="gt-formula">
      {formula[1].map((t, index) => {
        if (typeof t === 'string') return <span key={index}>{t}</span>
        const item = dropByKey.get(t[0])
        if (!item) return <span key={index}>{t[1]}</span>
        const quote = prices.book.priceFor(item)
        const price = t[0] === baseKey(drop) ? { ...quote, price: Math.abs(quote.price) } : quote
        if (names)
          return (
            <Tip
              key={index}
              text={
                <>
                  {item.name}
                  <br />
                  {price.source} · {number(price.price)}
                </>
              }
            >
              <button type="button" className="gt-grade" data-grade={item.grade} onClick={() => choose?.(item)}>
                <ItemArt item={item} tip={false} size={20} />
                {item.name}
              </button>
            </Tip>
          )
        return (
          <Tip
            key={index}
            text={
              <>
                {item.name}
                <br />
                {price.source} · {number(price.price)}
              </>
            }
          >
            <span className="gt-equation-item" tabIndex={0}>
              <ItemArt item={item} tip={false} size={25} />
              {price.source === 'Unpriced' ? '—' : concisePrice(price.price)}
            </span>
          </Tip>
        )
      })}
    </div>
  )
}
export function PriceDialog({
  drop,
  prices,
  close,
  onSave,
  tax = trackerTax,
}: {
  drop: TrackerDrop
  prices: PriceContext
  close: () => void
  onSave?: (rule?: PriceRule) => void
  tax?: Tax
}) {
  const { book, rules, corrupt } = prices
  const base = book.priceFor(drop, true)
  const rule = findRule(rules, drop)
  const [typed, input] = useState(rule && !rule.taxOnly ? String(ruleValue(rule)) : '')
  const [taxed, changeTax] = useState(rule?.tax ?? base.tax)
  const [original] = useState(rule)
  const raw = typed.trim(),
    n = raw ? unitValue(raw) : Math.abs(base.price)
  const valid = !raw || (Number.isSafeInteger(n) && n > 0 && n <= 1e13)
  const same = !raw && taxed === base.tax
  const changed =
    (!!rule && (!rule.enabled || same)) ||
    (!same && (!rule || n !== ruleValue(rule) || !!rule.taxOnly !== !raw || taxed !== (rule.tax ?? base.tax)))
  function save(remove = false) {
    if (corrupt) return toast.error('The custom price library needs repair. Back up your data first.')
    const key = dropPriceKey(book.region)
    const result = dropPricesSchema.safeParse(readSaved(key, []))
    if (!result.success || JSON.stringify(findRule(result.data, drop)) !== JSON.stringify(original))
      return toast.error('This price changed in another window. Reopen it and try again.')
    const next = result.data.filter((r) => r.key !== rule?.key)
    let edited: PriceRule | undefined
    if (!remove && !same) {
      if (!valid) return toast.error('Enter a positive price in whole silver, or use K, M or B.')
      const fields = {
        key: rule?.key ?? crypto.randomUUID(),
        id: base.marketId,
        item: drop.name,
        enabled: true,
        updatedAt: Date.now(),
        tax: taxed !== base.tax ? taxed : undefined,
      }
      edited =
        rule?.kind === 'recipe' && raw && n === ruleValue(rule)
          ? { ...rule, ...fields }
          : {
              ...fields,
              kind: 'manual',
              price: raw ? n : Math.max(1, Math.abs(base.price)),
              taxOnly: !raw || undefined,
            }
      next.splice(rule ? result.data.findIndex((r) => r.key === rule.key) : 0, 0, edited)
    }
    const checked = dropPricesSchema.safeParse(next)
    if (!checked.success) return toast.error(checked.error.issues[0]?.message)
    if (!moveSaved([[key, checked.data]], 'Unable to save the custom price.')) return
    onSave?.(edited)
    toast.success(edited ? 'Custom price saved.' : 'Custom price removed.')
    close()
  }
  function display(price: number, taxed: boolean) {
    const value = taxed && price > 0 ? collect(price, tax) : price
    return (
      <Tip text={number(value)}>
        <span tabIndex={0}>{concisePrice(value)}</span>
      </Tip>
    )
  }
  return (
    <Sheet
      title={drop.name}
      icon={<ItemArt item={drop} size={40} tip={false} />}
      close={close}
      className="gt-price-dialog"
    >
      <div className="gt-price-grid">
        <div />
        <small>GARMOTH</small>
        <small>YOURS</small>
        <span>Price</span>
        <Tip
          text={
            <>
              {base.source} · {number(base.price)}
              {base.asOf && (
                <>
                  <br />
                  {new Date(base.asOf).toLocaleString()}
                </>
              )}
            </>
          }
        >
          <span tabIndex={0}>{base.source === 'Unpriced' ? '—' : concisePrice(base.price)}</span>
        </Tip>
        <div>
          <Input
            aria-label={'Custom price for ' + drop.name}
            autoComplete="off"
            placeholder={concisePrice(base.price)}
            value={typed}
            onChange={(e) => input(e.currentTarget.value)}
            aria-invalid={!valid || undefined}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                if (valid && changed) save()
              }
            }}
          />
        </div>
        <span>Tax</span>
        <span>{base.tax ? 'Yes' : 'No'}</span>
        <div>
          <ToggleGroup.Root
            type="single"
            className="gt-choice-pair"
            value={taxed === base.tax ? 'same' : 'override'}
            onValueChange={(v) => v && changeTax(v === 'same' ? base.tax : !base.tax)}
            aria-label="Custom tax"
          >
            <ToggleGroup.Item value="same">Same</ToggleGroup.Item>
            <ToggleGroup.Item value="override">{base.tax ? 'No' : 'Yes'}</ToggleGroup.Item>
          </ToggleGroup.Root>
        </div>
        <span>You get</span>
        <div>{display(base.price, base.tax)}</div>
        <div>
          <b>{valid ? display(base.price < 0 ? -n : n, taxed) : '—'}</b>
        </div>
      </div>
      {!valid && (
        <p className="gt-price-error" role="alert">
          Enter a positive whole-silver price. You can use K, M or B.
        </p>
      )}
      {rule?.kind === 'recipe' && n !== ruleValue(rule) && (
        <p className="gt-price-error">Saving replaces your custom recipe for this item.</p>
      )}
      <div className="gt-sheet-actions">
        {rule && (
          <Action className="gt-left" tone="red" onClick={() => save(true)}>
            Reset
          </Action>
        )}
        <Action onClick={close}>Cancel</Action>
        <Action
          tone={changed && valid ? 'green' : 'light'}
          disabled={!changed || !valid || corrupt}
          onClick={() => save()}
        >
          Save
        </Action>
      </div>
    </Sheet>
  )
}
