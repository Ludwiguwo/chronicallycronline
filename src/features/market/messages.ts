import phrases from '../../data/alert-text.json' with { type: 'json' }
import type { Alert, MarketMatch } from './conditions'
import type { NavLocale } from '../../lib/navigation'

// Discord renders epoch tags in the reader’s time zone. Browsers format
// the same instant locally, using the language selected in the header.
export function marketText(locale: NavLocale) {
  return phrases[locale === 'es-419' ? 'es-ES' : locale] ?? phrases['en-US']
}
export function alertMessage(
  rule: Pick<Alert, 'kind' | 'target'>,
  match: MarketMatch,
  locale: NavLocale,
  discord = false,
) {
  const words = marketText(locale)
  const count = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 })
  const time = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' })
  const instant = (at: number) => (discord ? '<t:' + Math.floor(at / 1000) + ':f>' : time.format(at))
  const limit = ['priceAbove', 'priceBelow', 'stockAbove', 'stockBelow'].includes(rule.kind)
  const condition = words[rule.kind] + (limit ? ' ' + count.format(rule.target) : '')
  const template = rule.kind.startsWith('price') ? words.silver : rule.kind === 'sold' ? words.soldUnits : words.inStock
  const result =
    rule.kind === 'queue'
      ? words.scheduled + ' ' + instant(match.value)
      : template.replace('{n}', count.format(match.value))
  const observed = words.matched + ' ' + instant(match.at)
  const sale =
    match.lastSoldTime && match.lastSoldTime > 0 && match.lastSoldTime <= match.at
      ? words.lastSale + ' ' + instant(match.lastSoldTime)
      : ''
  return { condition, result, observed, sale, body: [condition, result, observed, sale].filter(Boolean).join(' · ') }
}
