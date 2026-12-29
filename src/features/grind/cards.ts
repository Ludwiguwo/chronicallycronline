import { silver } from '@/lib/format'
import { activities, channels, itemProceeds, totals, type Session, type Region } from './session'
import { groupStats, timeLabel } from './insights'
import { divisionAt, leagueRange, type LeagueMetric, type PeriodKind, type Score } from './leagueModel'

type CardField = { label: string; value: string; calculation?: string }
export type Card = {
  kind: 'session' | 'league'
  art: 'grind' | 'meals' | 'scroll' | 'dungeon' | 'dragon' | 'glory'
  title: string
  subtitle: string
  main: string
  unit: string
  stats: CardField[]
  details: CardField[]
  footnote: string
}
export type Include = { name?: boolean; spot?: boolean; date?: boolean; characterClass?: boolean; items?: boolean }
export type RankingScope = {
  players: number
  period?: { kind: PeriodKind; start: number }
  metric: LeagueMetric
}
export type CardSource = { session: Session } | { score: Score; scope: RankingScope; region: Region }

const art: Record<Session['mode'], Card['art']> = {
  pve: 'grind',
  life: 'meals',
  scrolls: 'scroll',
  dungeon: 'dungeon',
  bosses: 'dragon',
}
function clean(value: string) {
  return value
    .replace(/[\x00-\x1f\x7f-\x9f\u202A-\u202E\u2066-\u2069]/g, ' ')
    .replace(/\s+/gu, ' ')
    .trim()
}
const field = (label: string, value: string): CardField => ({ label: clean(label), value: clean(value) })
const receiptField = (label: string, quantity: number, price: number, value: string): CardField => ({
  ...field(label, value),
  calculation: silver(quantity) + ' × ' + silver(price),
})
const pieces = (...items: (string | undefined | false)[]) => clean(items.filter(Boolean).join('   ·   '))
const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

/** Only display strings cross the renderer boundary. No record IDs, notes, API
 * objects, creator URLs, equipment, quote sources or user-provided filenames. */
export function sessionCard(s: Session, include: Include = {}): Card {
  const sums = totals(s)
  const activity = s.mode === 'life' ? s.skill : activities[s.mode]
  const details: CardField[] = []
  if (include.items) {
    if (s.trash) details.push(receiptField('Vendor loot', s.trash, s.price, silver(sums.trashSilver)))
    for (const item of s.loot) {
      const proceeds = itemProceeds(item, s.tax)
      details.push(
        receiptField(
          channels[item.channel] + ' · ' + item.item,
          item.quantity,
          item.price,
          item.channel === 'keep' ? 'Kept' : silver(proceeds),
        ),
      )
    }
    if (s.silver) details.push(field('Other silver', silver(s.silver)))
    if (s.costs) details.push(field('Extra costs', silver(-s.costs)))
  }
  return {
    kind: 'session',
    art: art[s.mode],
    title: clean(include.spot ? s.spot : activity),
    subtitle: pieces(
      'PC ' + s.region,
      include.spot && activity,
      timeLabel(s.seconds, true),
      include.date && date.format(s.date),
      include.name && s.character,
      include.characterClass && [s.className, s.spec].filter(Boolean).join(' '),
    ),
    main: silver(sums.net),
    unit: 'Net silver',
    stats: [
      field('Gross silver', silver(sums.gross)),
      field('Market fees', silver(sums.fees)),
      field('Costs', silver(sums.costs)),
      field('Silver / hr', silver(sums.hourly)),
    ],
    details,
    footnote: sums.unpriced
      ? sums.unpriced + ' unpriced ' + (sums.unpriced === 1 ? 'entry' : 'entries') + ' counted as zero'
      : 'Personal journal  ·  Recorded prices',
  }
}

export function leagueCard(score: Score, region: Region, scope: RankingScope, include: Include = {}): Card {
  const { period, players, metric } = scope
  const season = period?.kind === 'season'
  const context = period
    ? (season ? 'Season ' : '') + leagueRange(period.kind, period.start).label
    : 'Selected standings'
  const stat = metric === 'seconds' ? 'time played' : metric === 'hourly' ? 'silver / hr' : 'net silver'
  const samples = score.reports.map((r) => ({ ...r.data, at: r.createdAt }))
  const top = (key: (sample: (typeof samples)[number]) => string) =>
    groupStats(samples, key)
      .filter((g) => g.label)
      .sort((a, b) => b.seconds - a.seconds || a.label.localeCompare(b.label))[0]?.label
  const details: CardField[] = []
  if (include.spot) {
    const spot = top((s) => s.spot)
    if (spot) details.push(field('Most time by spot', spot))
  }
  if (include.characterClass) {
    const build = top((s) => (s.className ? [s.className, s.spec].filter(Boolean).join(' · ') : ''))
    if (build) details.push(field('Most time by class', build))
  }
  return {
    kind: 'league',
    art: 'glory',
    title: clean(include.name ? score.author : context),
    subtitle: pieces('PC ' + region, include.name && context, season && divisionAt(score.net).name + ' division'),
    main: '#' + score.rank + ' of ' + silver(players),
    unit: 'Rank by ' + stat,
    stats: [
      field('Net silver', score.exactNet.toLocaleString('en-US')),
      field('Time played', timeLabel(score.seconds, true)),
      field('Reports', silver(score.count)),
      field('Silver / hr', silver(score.hourly)),
    ],
    details,
    footnote: 'Player-reported  ·  Latest 500 regional posts',
  }
}
