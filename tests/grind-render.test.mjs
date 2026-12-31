import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { register } from 'tsx/esm/api'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'

// Load the actual React tree with the project's TS path aliases. No browser or running server.
const styles = registerHooks({
  load(url, context, next) {
    if (new URL(url).pathname.endsWith('.css'))
      return { format: 'module', shortCircuit: true, source: 'export default null;' }
    return next(url, context)
  },
})
const unregister = register()
const { default: Grind } = await import('../src/features/grind/index.tsx')
const { setSaved } = await import('../src/lib/state.ts')
const { newSession, toReport } = await import('../src/features/grind/session.ts')
const { newDefinition, planSpot } = await import('../src/features/grind/community.ts')
const { useLeagueStanding } = await import('../src/features/grind/state.ts')
const { useDropPrices } = await import('../src/features/grind/dropPrices.ts')
const { lifePreset } = await import('../src/features/grind/dropModel.ts')
const { ScoreTable, PeriodSummary, WeeklyPanel } = await import('../src/features/grind/LeagueViews.tsx')
const { CreatorLink } = await import('../src/features/grind/LeagueShare.tsx')
const { leagueRange, rankEntries } = await import('../src/features/grind/leagueModel.ts')
unregister()
styles.deregister()
function render(path) {
  const page = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [path] }, createElement(Grind)))
  // ‘Magic Crystal of Infinity’ is a published item name. Still reject nonfinite figures.
  assert.doesNotMatch(page.replaceAll('Magic Crystal of Infinity', ''), /NaN|\bInfinity\b|\[object Object\]/)
  assert.equal((page.match(/<h1>/g) ?? []).length, 1)
  return page
}

test('all public grind routes render without saved records or account context', () => {
  for (const [path, title] of [
    ['/grind-tracker', 'Grind Tracker'],
    ['/grind-tracker/user/summary', 'Grind Tracker'],
    ['/grind-tracker/user/summary?view=journal', 'Grind tracker'],
    ['/grind-tracker/user/spot/194', 'Zephyros Castle'],
    ['/grind-tracker/user/life/summary', 'Grind Tracker'],
    ['/grind-tracker/user/sessions', 'Grind sessions'],
    ['/grind-tracker/sessions', 'Grind sessions'],
    ['/grind-tracker/best-grind-spots', 'Best Grind Spots'],
    ['/grind-tracker/best-grind-spots/194', 'Zephyros Castle'],
    ['/grind-tracker/best-grind-spots/item/820979?sub_key=0', 'Essence of Dawn'],
    ['/grind-tracker/best-grind-spots?view=zones', 'Best grind spots'],
    ['/grind-tracker/custom-prices', 'Custom prices'],
    ['/grind-tracker/insights', 'Grind insights'],
    ['/grind-tracker/insights?view=classes', 'Grind insights'],
    ['/grind-tracker/insights?view=sessions', 'Grind insights'],
    ['/grind-tracker/discover', 'Discover custom spots'],
    ['/grind-tracker/discover?view=mine', 'Discover custom spots'],
    ['/grind-tracker/discover?view=library', 'Discover custom spots'],
    ['/grind-tracker/monster-ap-caps', 'Monster Zone AP Caps'],
    ['/grind-tracker/monster-ap-caps?view=zones', 'Monster zone AP limits'],
    ['/grind-tracker/best-grind-spots/173', 'Golden Pig King C8/C9/C10'],
    ['/grind-tracker/best-grind-spots/210', '(Zephyros) Dark Energy Floodlands'],
    ['/grind-tracker/combat-exp', 'Combat EXP'],
    ['/grind-tracker/league', 'Grind League'],
    ['/grind-tracker/league?view=season', 'Grind league'],
    ['/grind-tracker/league?view=weekly', 'Grind league'],
    ['/grind-tracker/league?view=following', 'Grind league'],
    ['/grind-tracker/league?view=mine', 'Grind league'],
    ['/grind-tracker/league?view=reports', 'Grind league'],
    ['/grind-tracker/league/season', 'Grind League'],
    ['/grind-tracker/leaderboard', 'Grind League'],
    ['/grind-tracker/class-popularity', 'Class Popularity'],
    ['/grind-tracker/class-popularity?view=reports', 'Class popularity'],
    ['/grind-tracker/tier-list', 'Grind Tier Lists'],
    ['/grind-tracker/tier-list?view=reports', 'Grind tiers'],
    ['/grind-tracker/tier-list/netherax-comfort', 'PvE Comfort'],
    ['/grind-timer', 'Grind Timer'],
  ])
    assert.ok(render(path).includes('<h1>' + title + '</h1>'), path)
})

test('a guest library renders the journal and timer actions and isolates custom spots by region', () => {
  const first = planSpot([], 'EU', {
    ...newDefinition('life'),
    skill: 'Fishing',
    name: 'Western wharf',
    price: 125,
    vendor: 'Fish',
    drops: ['Log'],
  })
  const second = planSpot(first.spots, 'NA', { ...newDefinition(), name: 'Other region' })
  try {
    setSaved('grind.customSpots', second.spots)
    const library = render('/grind-tracker/discover?view=library')
    for (const text of ['Western wharf', 'Fishing', '125 silver', 'Log session'])
      assert.ok(library.includes(text), text)
    assert.ok(!library.includes('Other region'))
    assert.ok(!library.includes('grind-timer?custom='))
    assert.ok(render('/grind-timer?custom=' + first.item.id).includes('Western wharf'))
    const unrecognized = render('/grind-timer?custom=' + second.item.id)
    assert.ok(!unrecognized.includes('Other region'))
    assert.ok(unrecognized.includes('This private spot'))
    assert.ok(render('/grind-tracker/discover?view=mine').includes('Sign in to share'))
    assert.ok(!render('/grind-tracker/user/sessions').includes('Western wharf'))
    setSaved('grind.customSpots', [{ ...first.item, price: -3 }])
    assert.ok(render('/grind-tracker/discover?view=library').includes('could not be read'))
  } finally {
    setSaved('grind.customSpots', [])
  }
})

test('public league views expose the selected tabs, periods and filters on first load', () => {
  for (const [view, label] of [
    ['season', 'Season'],
    ['weekly', 'Weekly'],
    ['following', 'Following'],
    ['mine', 'My reports'],
  ]) {
    const html = render('/grind-tracker/league?view=' + view)
    assert.match(html, new RegExp('aria-selected="true"[^>]+>' + label + '</button>'))
  }
  assert.ok(render('/grind-tracker/league?view=weekly').includes('League period'))
  assert.ok(render('/grind-tracker/leaderboard').includes('Date range'))
  assert.ok(render('/grind-tracker/league?view=reports').includes('aria-label="Spot"'))
})

test('companion can render a signed-out standing outside the journal context', () => {
  function Viewer() {
    const result = useLeagueStanding()
    assert.equal(result.standing, null)
    assert.equal(result.loading, false)
    assert.equal(result.error, undefined)
    assert.equal(typeof result.refresh, 'function')
    return 'Unranked'
  }
  assert.equal(renderToStaticMarkup(createElement(Viewer)), 'Unranked')
})
test('signed-in rank summary displays the next higher rival, exact tie gap and next division', () => {
  const at = Date.UTC(2026, 11, 29)
  const entries = ['one', 'two', 'me', 'four'].map((id, i) => ({
    id,
    userId: id,
    author: 'Player ' + id,
    region: 'EU',
    mine: id === 'me',
    likes: 0,
    liked: false,
    createdAt: at,
    data: { ...toReport({ ...newSession('EU'), spot: 'My route', className: 'Witch' }), net: [5e9, 3e9, 2e9, 2e9][i] },
  }))
  const scores = rankEntries(entries)
  const following = { has: () => false, toggle: () => {}, list: [] }
  const summary = renderToStaticMarkup(
    createElement(PeriodSummary, {
      viewerId: 'me',
      scores,
      season: true,
      range: leagueRange('season', at),
      following,
      openPlayer: () => {},
      rules: () => {},
    }),
  )
  for (const value of [
    'League card',
    'You rank #3 of 4',
    '3,000,000,000 net silver to Gold',
    'Next rival · #2 Player two',
    '1,000,000,000 silver to tie',
  ])
    assert.ok(summary.includes(value), value)
  assert.ok(!summary.includes('Player four'))
})

test('populated podium and standings show the same validated creator link, ranks and follow controls', () => {
  const at = Date.UTC(2026, 11, 29)
  const entries = ['one', 'two', 'three', 'four'].map((id, i) => ({
    id,
    userId: id,
    author: 'Player ' + id,
    region: 'EU',
    mine: false,
    likes: 0,
    liked: false,
    createdAt: at,
    data: {
      ...toReport({ ...newSession('EU'), spot: 'My route', className: 'Witch' }),
      net: [1000, 500, 500, 100][i],
      creator: i === 0 ? 'https://www.twitch.tv/winter_river' : undefined,
    },
  }))
  const scores = rankEntries(entries)
  const following = { has: (id) => id === 'two', toggle: () => {}, list: [] }
  const html = renderToStaticMarkup(
    createElement(ScoreTable, { scores, order: 'net', season: true, following, openPlayer: () => {} }),
  )
  assert.equal((html.match(/href="https:\/\/www.twitch.tv\/winter_river"/g) ?? []).length, 2)
  assert.match(html, /noopener noreferrer nofollow/)
  assert.ok(html.includes('Follow Player one'))
  assert.ok(html.includes('Unfollow Player two'))
  assert.ok(html.includes('Player four'))
  assert.equal((html.match(/data-rank="2"/g) ?? []).length, 2)
  assert.ok(html.includes('#4'))
  assert.ok(!html.includes('#3'))
  const invalid = renderToStaticMarkup(createElement(CreatorLink, { value: 'https://twitch.tv.evil.test/user' }))
  assert.equal(invalid, '')
  const summary = renderToStaticMarkup(
    createElement(PeriodSummary, {
      scores,
      season: true,
      range: leagueRange('season', at),
      following,
      openPlayer: () => {},
      rules: () => {},
    }),
  )
  assert.ok(summary.includes('Season 2026 · Q4'))
  assert.ok(summary.includes('Join the league'))
  const weekly = renderToStaticMarkup(createElement(WeeklyPanel, { entries, week: at, choose: () => {} }))
  assert.ok(weekly.includes('Week of 28 Dec 2026'))
  assert.ok(weekly.includes('Player one'))
})

test('saved records render across journal, summaries, tiers, XP and the zone guide', () => {
  const a = {
    ...newSession('EU'),
    className: 'Guardian',
    spot: 'Centaurus Herd',
    silver: 25000000,
    exp: 1,
    character: 'Sylvia',
  }
  const b = { ...a, id: 'another', date: a.date - 864000000, className: 'Musa', exp: 2, silver: 100 }
  const life = { ...newSession('EU', 'life'), spot: 'Fir sap route', skill: 'Gathering', className: 'Shai' }
  const otherRegion = { ...newSession('NA'), spot: 'Northern route' }
  try {
    setSaved('grind.sessions.1', [a, life, otherRegion])
    setSaved('grind.sessions.2', [b])
    const overview = render('/grind-tracker/user/summary')
    assert.match(overview, /Where your silver comes from/)
    assert.match(overview, /Centaurus Herd/)
    assert.doesNotMatch(overview, /Fir sap route|Northern route/)
    assert.match(render('/grind-tracker/user/life/summary'), /Fir sap route/)
    const journal = render('/grind-tracker/user/summary?view=journal')
    for (const text of ['Daily performance', 'Top earners', 'Centaurus Herd', 'Sylvia', 'Fir sap route'])
      assert.ok(journal.includes(text), text)
    assert.ok(!journal.includes('Northern route'))
    const history = render('/grind-tracker/user/sessions?mode=life')
    assert.ok(history.includes('Fir sap route'))
    assert.ok(!history.includes('Centaurus Herd'))
    assert.ok(render('/grind-tracker/user/summary?view=classes').includes('Musa'))
    assert.ok(render('/grind-tracker/user/summary?view=loot').includes('No itemized loot'))
    assert.ok(render('/grind-tracker/combat-exp?view=planner').includes('Centaurus Herd'))
    assert.ok(render('/grind-tracker/tier-list?view=reports').includes('Guardian'))
    assert.ok(render('/grind-tracker/class-popularity?view=reports').includes('Musa'))
    assert.ok(!render('/grind-tracker/class-popularity?view=reports').includes('Shai'))
    assert.ok(render('/grind-tracker/best-grind-spots').includes('Centaurus Herd'))
  } finally {
    setSaved('grind.sessions.1', [])
    setSaved('grind.sessions.2', [])
  }
})

test('Insights tabs render actual regional journal samples and isolate league mode and missing data', () => {
  const base = {
    ...newSession('EU'),
    spot: 'Private spot',
    character: 'HiddenCharacter',
    className: 'Witch',
    spec: 'Awakening',
    silver: 60000,
  }
  try {
    setSaved('grind.sessions.1', [
      base,
      { ...base, id: 'second', silver: 20000 },
      { ...base, id: 'third', spot: 'Second place', silver: 20000 },
      { ...base, id: 'fourth', className: 'Musa', silver: 30000 },
      { ...base, id: 'fifth', className: 'Lahn', region: 'NA', spot: 'Different region' },
    ])
    const spots = render('/grind-tracker/insights?view=spots')
    for (const text of [
      'Private spot',
      'Second place',
      'Spot comparison',
      'Session spread',
      'Comparable runs',
      'Silver / hr',
    ])
      assert.ok(spots.includes(text), text)
    assert.doesNotMatch(spots, /Different region|HiddenCharacter/)
    const classes = render('/grind-tracker/insights?view=classes&split=1')
    for (const text of ['Class comparison', 'Musa', 'Witch', 'Awakening', 'Vs. peers'])
      assert.ok(classes.includes(text), text)
    const sessions = render('/grind-tracker/insights?view=sessions&class=Witch&spot=Private+spot')
    assert.match(sessions, /Session results/)
    assert.doesNotMatch(sessions, /Second place|Musa|Different region/)
    assert.match(sessions, /Duration and earnings/)
    assert.match(render('/grind-tracker/insights?hours=10'), /No matching runs/)
    const empty = render('/grind-tracker/insights?source=league')
    assert.match(empty, /Loading reports/)
    assert.doesNotMatch(empty, /Private spot|HiddenCharacter/)
  } finally {
    setSaved('grind.sessions.1', [])
  }
})

test('custom price workspace and the standalone companion hook respect regional and corrupt state', () => {
  const rule = {
    key: 'market',
    item: 'My custom drop',
    id: 0,
    kind: 'manual',
    price: 20489,
    updatedAt: Date.UTC(2026, 11, 29),
    enabled: true,
  }
  function Viewer({ region }) {
    const prices = useDropPrices(region)
    const original = { item: rule.item, id: 0, quantity: 3, price: 200, channel: 'market' }
    const line = prices.apply(original)
    if (region === 'EU') {
      assert.equal(prices.lookup(0, rule.item).price, rule.price)
      assert.equal(line.quote.source, 'Custom price')
      assert.equal(line.price, rule.price)
    } else {
      assert.equal(prices.lookup(0, rule.item), undefined)
      assert.equal(line, original)
    }
    return region
  }
  try {
    setSaved('grind.dropPrices.EU', [rule])
    setSaved('grind.dropPrices.NA', [])
    assert.equal(renderToStaticMarkup(createElement(Viewer, { region: 'EU' })), 'EU')
    assert.equal(renderToStaticMarkup(createElement(Viewer, { region: 'NA' })), 'NA')
    const trackerPrices = render('/grind-tracker/custom-prices')
    for (const text of [
      'My custom drop',
      '20,489',
      'Garmoth price formulas',
      'Advanced prices',
      'Edit price for My custom drop',
      'Ancient Ash Halfmoon Kagtunak',
    ])
      assert.ok(trackerPrices.includes(text), text)
    const page = render('/grind-tracker/custom-prices?view=recipes')
    for (const text of [
      'My custom drop',
      '20,489',
      'Recipe starters',
      'Embers of Despair',
      'Limbo Star',
      'Edit price for My custom drop',
      'Refresh market',
    ])
      assert.ok(page.includes(text), text)
    setSaved('region', 'NA')
    assert.doesNotMatch(render('/grind-tracker/custom-prices'), /My custom drop/)
    setSaved('region', 'EU')
    setSaved('grind.dropPrices.EU', [{ ...rule, price: -8 }])
    assert.match(render('/grind-tracker/custom-prices'), /could not be read/)
  } finally {
    setSaved('grind.dropPrices.EU', [])
    setSaved('region', 'EU')
  }
})

test('life shortcuts and pinned buffs honor guest preferences without creating records', () => {
  const session = { ...newSession('EU', 'life'), spot: 'South shore', skill: 'Fishing' }
  try {
    setSaved('grind.lifePresets', [lifePreset(session, 'Night fishing')])
    const page = render('/grind-tracker/user/sessions?mode=life')
    assert.match(page, /South shore/)
    assert.match(page, /Log from preset/)
    assert.match(page, /No sessions in EU/)
    assert.doesNotMatch(render('/grind-tracker/user/sessions?mode=pve'), /South shore/)
    setSaved('grind.pinnedBuffs', ['Villa buff'])
    const timer = render('/grind-timer')
    assert.match(timer, /Villa buff/)
    assert.match(timer, /Edit pins/)
    assert.doesNotMatch(timer, /Frenzy Draught/)
    setSaved('grind.pinnedBuffs', [])
    assert.match(render('/grind-timer'), /Pin your usual reminders/)
  } finally {
    setSaved('grind.lifePresets', [])
    setSaved('grind.pinnedBuffs', [
      'Simple Cron Meal',
      'Frenzy Draught',
      'Perfume of Courage',
      'Item Collection Increase',
    ])
  }
})

test('advanced journal filters affect totals, history, deep links, and item comparison drilldowns', () => {
  const first = {
    ...newSession('EU'),
    spot: 'Morning pull',
    seconds: 1200,
    loot: [{ id: 16001, item: 'Black Stone', quantity: 2, price: 1_000_000, channel: 'market' }],
  }
  const second = { ...newSession('EU'), spot: 'Evening pull', seconds: 1801, loot: [{ ...first.loot[0], quantity: 5 }] }
  try {
    setSaved('grind.sessions.1', [first, second])
    const filter = '?netMin=1.3M&netMax=2M&minutesMax=30&loot=stone&channel=market&quantityMin=2'
    for (const view of ['summary', 'sessions']) {
      const page = render('/grind-tracker/user/' + view + filter)
      assert.match(page, /Morning pull/)
      assert.doesNotMatch(page, /Evening pull/)
      assert.match(page, /Filters \(6\)/)
    }
    assert.match(render('/grind-tracker/user/summary?view=loot'), /loot=16001&amp;channel=market/)
    assert.match(render('/grind-tracker/user/sessions?minutesMin=61&minutesMax=60'), /Minimum minutes exceed/)
  } finally {
    setSaved('grind.sessions.1', [])
  }
})

test('Archiving hides old activity records from the active journal but keeps them available by saved URL', () => {
  const active = { ...newSession('EU'), spot: 'Current run', silver: 100000 }
  const life = { ...newSession('EU', 'life'), spot: 'Fishing run', silver: 200000 }
  const archived = ['scrolls', 'dungeon', 'bosses'].map((mode) => ({
    ...newSession('EU', mode),
    spot: 'Retained ' + mode,
    silver: 400000,
  }))
  const records = [active, life, ...archived]
  try {
    setSaved('grind.sessions.1', records)
    for (const path of [
      '/grind-tracker/user/sessions',
      '/grind-tracker/user/summary?view=journal',
      '/grind-tracker/insights?view=spots',
    ]) {
      const current = render(path)
      assert.match(current, /Current run/)
      assert.match(current, /Fishing run/)
      assert.doesNotMatch(
        current,
        /Retained |\/grind-timer|\/grind-tracker\/(?:league|monster-ap-caps|class-popularity|custom-prices|combat-exp|leaderboard)/,
      )
    }
    for (const run of archived) {
      const old = render('/grind-tracker/user/sessions?mode=' + run.mode)
      assert.ok(old.includes(run.spot), run.mode)
      assert.doesNotMatch(old, /Current run|Fishing run/)
      assert.ok(old.includes('Archived tools'))
      assert.ok(render('/grind-tracker/user/' + run.mode + '/summary').includes(run.spot), run.mode)
    }
  } finally {
    setSaved('grind.sessions.1', [])
  }
})
