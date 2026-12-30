import Nav from '../Nav'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { FaArrowRight, FaPenToSquare, FaPlus, FaTags } from 'react-icons/fa6'
import { useGrind } from '../state'
import { ruleValue, type PriceRule } from '../dropModel'
import { dropByKey, lookupItem, unknownDrop, trackerRoot, type TrackerDrop } from './locations'
import { ItemArt, Tip, Action } from './controls'
import { Formula, PriceDialog } from './PriceDialog'
import { DropDialog, dropChoices } from './DropSearch'
import { concisePrice, formulas } from './economy'
import { useTrackerPrices, type PriceContext } from './usePrices'
import { number } from './stats'
import './prices.css'

const items = Object.keys(formulas).map((key) => dropByKey.get(key)!)
const priceItems = [
  ...new Map(
    [...dropChoices, ...items, ...[...dropByKey.values()].filter((d) => d.level)].map((d) => [d.key, d]),
  ).values(),
]
const advanced = trackerRoot + '/custom-prices?view=recipes'
function itemFor(rule: PriceRule) {
  const known = lookupItem(rule.item)
  if (known && (!rule.id || !known.marketId || known.marketId === rule.id)) return known
  return unknownDrop(rule.item, 'manual-' + rule.key, rule.id)
}
export function GradedDrop({ item, size = 36 }: { item: TrackerDrop; size?: number }) {
  return (
    <span className="gt-graded" data-grade={item.grade} style={{ width: size, height: size }}>
      <ItemArt item={item} size={size - 5} tip={false} />
    </span>
  )
}
function PresetPrices({ prices, open }: { prices: PriceContext; open: (d: TrackerDrop) => void }) {
  return (
    <div className="gt-formula-list gt-overrides">
      <div className="gt-formula-row gt-formula-head">
        <span />
        <span>Name</span>
        <span>Garmoth</span>
        <span>Tax</span>
        <span>Yours</span>
        <span />
      </div>
      {prices.rules.map((rule) => {
        const item = itemFor(rule)
        const base = prices.book.priceFor(item, true)
        const yours = rule.taxOnly ? base.price : ruleValue(rule) * (base.price < 0 ? -1 : 1)
        return (
          <div className="gt-formula-row" key={rule.key} data-disabled={!rule.enabled}>
            <GradedDrop item={item} />
            <div className="gt-formula-name">
              <button type="button" className="gt-grade" data-grade={item.grade} onClick={() => open(item)}>
                {item.name}
              </button>
              {!rule.enabled && <small>Paused</small>}
              {rule.kind === 'recipe' && <small>Recipe</small>}
            </div>
            <span>{base.source === 'Unpriced' ? '—' : concisePrice(base.price)}</span>
            <span>{rule.tax === undefined ? 'Same' : rule.tax ? 'Yes' : 'No'}</span>
            <Tip text={number(yours) + ' silver'}>
              <b className={yours < 0 ? 'gt-bad' : ''} tabIndex={0}>
                {number(yours)}
              </b>
            </Tip>
            <Action square small aria-label={'Edit price for ' + item.name} onClick={() => open(item)}>
              <FaPenToSquare />
            </Action>
          </div>
        )
      })}
    </div>
  )
}
export default function Prices() {
  const { region } = useGrind()
  const prices = useTrackerPrices(region)
  const [search, show] = useState(false)
  const [editing, open] = useState<TrackerDrop>()
  const examples = useMemo(() => items.map((item) => ({ item, price: prices.book.priceFor(item) })), [prices.book])
  function add(label: string) {
    return (
      <Action tone="green" onClick={() => show(true)} disabled={prices.corrupt}>
        <FaPlus />
        {label}
      </Action>
    )
  }
  return (
    <div className="gt-page gt-xl gt-prices">
      <header className="gt-summary-title">
        <div>
          <h1>Custom prices</h1>
          <p>Override default prices and tax settings</p>
        </div>
        {add('Add')}
      </header>
      <Nav active="prices" />
      {prices.corrupt ? (
        <p role="alert" className="gt-bad">
          Your custom prices could not be read. Back up your journal before making changes.
        </p>
      ) : (
        <section className="gt-panel gt-price-overview">
          {prices.rules.length ? (
            <PresetPrices prices={prices} open={open} />
          ) : (
            <div className="gt-price-empty">
              <span>
                <FaTags size={30} />
              </span>
              <h3>No Custom Prices</h3>
              <p>
                You haven't set any custom prices yet. Custom prices override default values in your grind calculations.
              </p>
              {add('Add Custom Price')}
            </div>
          )}
          <p>
            Use this page to set custom item prices and tax options that override the default marketplace values. These
            overrides apply to new sessions, current price previews, and global estimates. Saved sessions keep their
            original prices until you update them.
          </p>
        </section>
      )}
      <div className="gt-price-heading">
        <h2>Garmoth price formulas</h2>
        <p>
          Drops without a market price get their price from the items they turn into. Your own custom price always wins.
        </p>
        <Link to={advanced}>
          Advanced prices &amp; recipes <FaArrowRight />
        </Link>
      </div>
      <div className="gt-formula-list">
        <div className="gt-formula-row gt-formula-head">
          <span />
          <span>Name</span>
          <span>Formula</span>
          <span>Price</span>
        </div>
        {examples.map(({ item, price }) => (
          <div key={item.key} className="gt-formula-row">
            <GradedDrop item={item} />
            <div className="gt-formula-name">
              <Tip text={item.name + ' · Edit price'}>
                <button type="button" className="gt-grade" data-grade={item.grade} onClick={() => open(item)}>
                  {item.name}
                </button>
              </Tip>
              {price.price < 0 && <small className="gt-cost">Cost</small>}
              {price.rule && <small>Custom</small>}
            </div>
            <Formula drop={item} prices={prices} names choose={open} />
            <Tip text={price.source + ' · ' + number(price.price)}>
              <b tabIndex={0} className={price.price < 0 ? 'gt-bad' : undefined}>
                {price.source === 'Unpriced' ? '—' : concisePrice(price.price)}
              </b>
            </Tip>
          </div>
        ))}
      </div>
      <div className="gt-price-foot">
        <span>
          PC {region} · Estimates use regional quotes when available. The EU reference was recorded on 30 December 2026.
        </span>
        <Action small onClick={prices.reload} disabled={prices.loading}>
          Refresh market
        </Action>
      </div>
      {search && (
        <DropDialog
          title="Add Custom Price"
          manual
          choices={priceItems}
          prices={prices}
          close={() => show(false)}
          choose={(item) => {
            show(false)
            open(item)
          }}
        />
      )}
      {editing && <PriceDialog key={editing.key} drop={editing} prices={prices} close={() => open(undefined)} />}
    </div>
  )
}
