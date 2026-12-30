/**
 * Audit the offline tables against the locally recorded source register.
 * No browser, accounts or network. Regenerate after reviewing a new public capture:
 * node scripts/tracker-sources.mjs --write
 */
import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = new URL('../', import.meta.url)
const file = (name) => new URL(name, root)
const json = (name) => JSON.parse(readFileSync(file(name), 'utf8'))
const digest = (name) =>
  createHash('sha256')
    .update(readFileSync(file(name)))
    .digest('hex')
const register = 'docs/sources/grind-tracker.json'
const directory = 'src/features/grind/tracker/data/'
const site = 'https://garmoth.com'
const tracker = site + '/grind-tracker'
const best = tracker + '/best-grind-spots'
const journal = tracker + '/user'
const activities = ['pve', 'life', 'scrolls', 'dungeon', 'bosses']
const summaries = activities.map((mode) => journal + (mode === 'pve' ? '' : '/' + mode) + '/summary')
const custom = tracker + '/custom-prices'
const exposure = tracker + '/combat-exp'
const assembly = {
  routes: [summaries, 'Spot order, groups, recommended stats, icons and default, expanded and seasonal columns.'],
  items: [
    [journal + '/spot/{spotId}', summaries[1], custom],
    'Visible item name, artwork and grade. Market IDs use exact regional name matches or observed item links. An item key identifies artwork and stage, not a market listing.',
  ],
  values: [
    [journal + '/spot/{spotId}'],
    'Recorded EU unit values for spot rewards, including explicit zero values and costs.',
  ],
  icons: [[best, summaries[0]], 'Visible flags, monster types and crowd control effects.'],
  buffArt: [
    [journal + '/spot/194', best, site + '/server-buffs'],
    'Visible effect icons. Some choices are approximations. The catalog and stacking rules live in rate.ts.',
  ],
  formulas: [[custom], 'Tokenized arithmetic and the rounded public labels. Missing inputs remain unavailable.'],
  best: [
    [best, best + '/{spotId}'],
    'Default periods, three tiers, eight drop amounts, benchmark totals, item contributions, flags, video links and patch references.',
  ],
  changes: [
    [
      best + '/{spotId}',
      'https://www.naeu.playblackdesert.com/en-US/News/Notice/Detail?groupContentNo={noticeId}&countryType=en-US',
    ],
    'Short descriptions written for this project and keyed by the linked Pearl Abyss notices.',
  ],
  periods: [
    [best + '/{spotId}?startDate={start}&endDate={end}'],
    'Two individual weeks per zone, including observed empty windows. The optional final column records changed prices at public display precision.',
  ],
  rates: [
    [best + '/{spotId}', custom],
    'Item links, displayed prices, tax and grade from the public drop tables and their edit controls.',
  ],
  itemRates: [[best + '/item/{itemId}?sub_key=0'], 'Spot names and item rates from the item comparison pages.'],
  experience: [
    [exposure],
    'Level requirements and per-monster ceilings with reference hourly outputs for the default level.',
  ],
  monsters: [
    [exposure],
    'Kills per hour distribution, sessions, names, base EXP, grades and portrait references from expanded rows.',
  ],
  choices: [[summaries[1]], 'Lifeskill Create search choices and the first suggestions for each category.'],
  discover: [
    [summaries[1]],
    'Discover lists and item order, public author credits and displayed activity counts. No private journal data or external player avatars.',
  ],
  discoveryOrder: [[summaries[1]], 'Public sort orders for the recorded Discover rows.'],
  leaderboard: [
    [tracker + '/leaderboard'],
    'Top scores by class and specialization in each period. Names, links and player photos omitted.',
  ],
  popularity: [
    [tracker + '/class-popularity'],
    'Weekly and monthly distributions, separate gear sample sizes and 52 weekly chart readings.',
  ],
  tiers: [[tracker + '/tier-list'], 'Featured PvE placements and public attributions. Class notes are paraphrased.'],
  directory: [
    [site + '/tier-list'],
    'Additional public lists, compact placements, identifiers and directory ordering.',
  ],
}
const ledgers = ['tracker-artwork', 'tracker-tier-art', 'tracker-league-art']
const count = (rows) => Object.keys(rows).length
const sum = (rows, get) => rows.reduce((total, row) => total + get(row), 0)
function checkImages() {
  const sources = {},
    images = new Set(),
    labels = {}
  let bytes = 0
  for (const ledger of ledgers) {
    const path = 'docs/sources/' + ledger + '.json',
      data = json(path)
    sources[ledger] = { path, files: count(data), sha256: digest(path) }
    for (const [image, meta] of Object.entries(data)) {
      const [address, hash] = Array.isArray(meta) ? meta : [meta.url, meta.sha256]
      assert.match(image, /^\/tracker\/[\w./-]+$/)
      assert(!image.includes('..') && !images.has(image), image)
      const u = new URL(address)
      assert.equal(u.protocol, 'https:')
      assert(['assets.garmoth.com', 'garmoth.com', 'cdn.questlog.gg'].includes(u.hostname), address)
      labels[u.hostname] = (labels[u.hostname] ?? 0) + 1
      images.add(image)
      const path = 'public' + image
      assert.equal(digest(path), hash, image)
      bytes += readFileSync(file(path)).byteLength
    }
  }
  const onDisk = readdirSync(file('public/tracker'), { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => pathToFileURL(e.parentPath + '/' + e.name).href.slice(file('public').href.length))
  assert.deepEqual([...images].sort(), onDisk.sort(), 'Every bundled tracker file needs exactly one source record')
  return { files: images.size, bytes, hosts: labels, manifests: sources }
}

export function evidence() {
  const data = {},
    tables = {}
  assert.deepEqual(
    readdirSync(file(directory))
      .filter((n) => n.endsWith('.json'))
      .sort(),
    Object.keys(assembly)
      .map((k) => k + '.json')
      .sort(),
  )
  for (const [name, [urls, description]] of Object.entries(assembly)) {
    const path = directory + name + '.json'
    data[name] = json(path)
    tables[name] = { path, sha256: digest(path), urls, description }
  }
  const {
    routes,
    items,
    values,
    rates,
    formulas,
    experience,
    monsters,
    choices,
    discover,
    best: zones,
    periods,
    itemRates,
    popularity,
    tiers,
    directory: lists,
    leaderboard,
    changes,
  } = data
  const locations = Object.values(routes.spots),
    rewards = Object.values(values),
    monsterRows = Object.values(monsters).flatMap((z) => z[3])
  const entries = Object.values(zones)
  const metrics = {
    activities: Object.fromEntries(activities.map((name) => [name, routes.order[name].length])),
    locations: locations.length,
    defaultColumns: sum(locations, (r) => r[8].length),
    expandedColumns: sum(locations, (r) => (r[9].length ? r[9] : r[8]).length),
    seasonalColumns: routes.season.length,
    items: count(items),
    enhancedItems: Object.values(items).filter((i) => i[3] > 0).length,
    missingArtwork: Object.values(items)
      .filter((i) => !i[1])
      .map((i) => i[0]),
    rewardValues: rewards.length,
    explicitZero: rewards.filter((n) => !n).length,
    costs: rewards.filter((n) => n < 0).length,
    expressions: count(formulas),
    benchmarkZones: entries.length,
    tierAndAmountCombinations: sum(entries, (e) => sum(e.amounts, (a) => a.length)),
    contributions: sum(entries, (e) => e.drops.length),
    comparisonItems: count(rates),
    itemRates: sum(Object.values(itemRates), (r) => count(r[1])),
    zonePeriods: sum(Object.values(periods), (p) => p.length),
    zonesWithPeriods: count(periods),
    emptyPeriods: sum(Object.values(periods), (p) => p.filter((row) => row[5].length === 0).length),
    videos: sum(entries, (e) => e.videos.length),
    changeNotes: sum(Object.values(changes), count),
    knownLevels: count(experience.levels),
    experienceZones: count(monsters),
    monsters: monsterRows.length,
    missingPortraits: monsterRows.filter((m) => !m[3]).length,
    categories: count(discover),
    templates: sum(Object.values(discover), (arr) => arr.length),
    creatorChoices: new Set(choices.choices).size,
    leaderboardSamples: Object.fromEntries(Object.entries(leaderboard).map(([k, arr]) => [k, arr.length])),
    specializations: popularity.names.length,
    weeks: popularity.weeks.length,
    trendValues: sum(popularity.weeks, (w) => w.slice(1).filter((n) => n !== null).length),
    featured: tiers.length,
    featuredClassNotes: sum(tiers, (l) => count(l.notes)),
    directory: tiers.length + lists.result.length,
  }
  return {
    observationDateUTC: '2026-12-30',
    marketRegion: 'EU',
    publicViews: [
      tracker + '/user/summary/old',
      tracker + '/monster-ap-caps',
      tracker + '/league',
      tracker + '/league/season',
      site + '/grind-timer',
      site + '/changelog',
    ],
    method:
      'Signed-out T3 Preview readings and screenshots. Four user-supplied signed-in views informed the editor, layout and hourly checks. No private images or account links are included.',
    scope:
      'Dated public values. Check the linked pages for changes. Private services and subscriber data are unavailable.',
    metrics,
    tables,
    artwork: checkImages(),
  }
}
export function checkTrackerSources() {
  assert.deepEqual(evidence(), json(register), 'Tracker data changed. Review sources and update the register.')
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === '--write') writeFileSync(file(register), JSON.stringify(evidence(), null, 2) + '\n')
  checkTrackerSources()
  const { metrics, artwork } = json(register)
  console.log(
    metrics.locations +
      ' locations, ' +
      metrics.tierAndAmountCombinations +
      ' benchmarks, ' +
      artwork.files +
      ' artwork files verified.',
  )
}
