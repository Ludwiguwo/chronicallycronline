import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import 'tsx/esm'
const { guides, wiki } = await import('../src/data/guides.ts')
const { allTools, defaultShortcuts, pages, pageFor, archivedTools, activePages, archivePath, shortcutCatalog } =
  await import('../src/data/tools.ts')
const { coupons, validCode, rewardImages } = await import('../src/data/coupons.ts')
const { calendarFile, dayMs, eventOverlap, startOfDay } = await import('../src/lib/calendar.ts')
const { byEventDate } = await import('../src/lib/feeds.ts')
const { cleanCode, suggestionSchema, videoSchema, youtubeId } = await import('../src/lib/contributions.ts')
import { parseFeed } from '../server/feed.mjs'
const { classNames, classImage } = await import('../src/lib/classes.ts')

test('all tool links, guide shortcuts and reference topics are valid and unique', () => {
  assert.equal(allTools.length, 31)
  assert.equal(shortcutCatalog.length, 36)
  assert.ok(allTools.some((t) => t.path === '/character/default/upgrade-path'))
  assert.ok(!activePages.some((t) => t.path === '/enhancing-simulator/costs'))
  assert.ok(shortcutCatalog.some((t) => t.path === '/enhancing-simulator/costs'))
  assert.equal(archivedTools.length, 10)
  assert.ok(activePages.some((p) => p.path === archivePath))
  for (const { path } of archivedTools) {
    assert.ok(pageFor(path), path + ' stays accessible')
    assert.ok(!activePages.some((p) => p.path.split('?')[0] === path))
  }
  assert.equal(new Set(pages.map((t) => t.path)).size, pages.length)
  assert.ok(defaultShortcuts.every((p) => pageFor(p)))
  assert.equal(new Set(guides.map((g) => g.slug)).size, guides.length)
  assert.equal(new Set(wiki.map((t) => t.id)).size, wiki.length)
  for (const g of guides) {
    assert.ok(pageFor(g.tool), g.tool)
    assert.ok(g.sections.length >= 3)
    assert.ok(existsSync('public/images/art/' + g.art + '.webp'))
    for (const id of g.sources) assert.ok(wiki.some((w) => w.id === id))
  }
  assert.ok(wiki.every((w) => new URL(w.url).origin === 'https://www.naeu.playblackdesert.com'))
  assert.equal(classNames.length, 32)
  for (const name of classNames) assert.ok(existsSync('public' + classImage(name)))
})
test('public sources are documented and the private gallery is excluded from distribution', () => {
  const sources = JSON.parse(readFileSync('docs/sources/public-pages.json', 'utf8'))
  assert.ok(sources.length >= 75)
  for (const record of sources) {
    assert.equal(new URL(record.source).origin, 'https://garmoth.com')
    assert.ok(record.area && record.label)
    assert.match(record.capturedUTC, /^2026-12-2[89]$/)
    assert.deepEqual(Object.keys(record).sort(), ['area', 'capturedUTC', 'label', 'source'])
  }
  assert.ok(readFileSync('.gitignore', 'utf8').split('\n').includes('docs/reference/'))
  for (const root of ['public', 'dist']) {
    assert.equal(existsSync(root + '/docs/reference'), false)
    assert.equal(existsSync(root + '/.data'), false)
  }
  const art = JSON.parse(readFileSync('docs/sources/wallpapers.json', 'utf8'))
  const other = JSON.parse(readFileSync('docs/sources/portraits-rewards.json', 'utf8'))
  for (const folder of ['art', 'rewards', 'bosses']) {
    const files = readdirSync('public/images/' + folder).filter((f) => f.endsWith('.webp'))
    for (const file of files) {
      const key = file.replace(/\.webp$/, '')
      const origin = folder === 'art' ? art[key] : other[folder + '/' + key]
      assert.ok(origin, file)
      assert.match(origin, /^https:\/\/(s1|static)\.pearlcdn\.com\//, file)
    }
  }
  for (const asset of rewardImages) assert.ok(existsSync('public/images/rewards/' + asset + '.webp'))
})
test('coupons have publisher references, positive counts and UTC deadline handling', () => {
  const active = coupons.filter((c) => validCode(c, Date.UTC(2026, 11, 28)))
  assert.equal(active.length, 14)
  assert.equal(new Set(coupons.map((c) => c.code)).size, coupons.length)
  for (const c of coupons) {
    assert.equal(new URL(c.source).hostname, 'www.naeu.playblackdesert.com')
    assert.ok(c.rewards.every((r) => r.qty > 0))
    assert.ok(!validCode(c, Date.parse(c.end) + dayMs))
  }
  assert.equal(cleanCode('aa-bb cc'), 'AABBCC')
  assert.equal(suggestionSchema.safeParse({ code: 'abc@def', source: 'hello', reward: 'gold', end: '' }).success, false)
  assert.equal(
    suggestionSchema.safeParse({ code: 'abc-def', source: 'stream', reward: 'one', end: '2026-02-31' }).success,
    false,
  )
})
const start = Date.UTC(2026, 11, 21)
const event = {
  title: 'Rewards, more; \n🎁',
  url: 'https://www.naeu.playblackdesert.com/News/Notice/Detail?groupContentNo=40&countryType=en-US',
  start: '2026-12-20',
  end: '2026-12-27',
  beforeMaintenance: true,
}
test('calendar clips events on either side and filters out future and expired events', () => {
  assert.deepEqual(eventOverlap(event, start, 14), { left: 0, width: 0.5, earlier: true, later: false })
  assert.equal(eventOverlap(event, start + 7 * dayMs, 14), null)
  assert.equal(eventOverlap({ ...event, start: '' }, start, 14), null)
  assert.equal(eventOverlap({ ...event, end: undefined }, start, 14).width, 1)
  assert.equal(startOfDay(start + 3600000), start)
  assert.deepEqual(byEventDate([event, { ...event, start: '2026-12-25' }, { ...event, end: '2026-12-20' }], start), [
    event,
  ])
})
test('calendar export distinguishes maintenance dates and clock times, escapes text and folds UTF-8 lines', () => {
  const second = {
    ...event,
    title: '日本語 🎁'.repeat(37),
    url: event.url.replace('=40', '=41'),
    beforeMaintenance: false,
    end: '2027-01-01T12:00:00Z',
  }
  const output = calendarFile([event, second, { ...event, end: undefined }], start)
  assert.equal(output.count, 2)
  assert.ok(output.content.includes('DTSTART;VALUE=DATE:20261227\r\nDTEND;VALUE=DATE:20261228'))
  assert.ok(output.content.includes('DTSTART:20270101T113000Z\r\nDTEND:20270101T120000Z'))
  assert.ok(output.content.includes('Rewards\\, more\\; \\n🎁'))
  for (const line of output.content.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, line)
  assert.equal(output.content.split('BEGIN:VEVENT').length, 3)
})
test('video suggestions admit individual video IDs and decline unrelated addresses', () => {
  const id = 'ABCDEFGHIJK'
  for (const path of [
    'https://youtu.be/' + id,
    'https://www.youtube.com/watch?v=' + id + '&t=10',
    'https://m.youtube.com/shorts/' + id,
    'https://youtube-nocookie.com/embed/' + id,
  ])
    assert.equal(youtubeId(path), id)
  for (const url of [
    'https://youtube.com.example.org/watch?v=' + id,
    'https://www.youtube.com/watch?v=A',
    'data:text/html,hi',
    'https://youtu.be/',
    'https://test@youtube.com/watch?v=' + id,
  ])
    assert.equal(youtubeId(url), null)
  assert.equal(
    videoSchema.safeParse({ id, genre: 'Guide', title: 'Gear', language: 'English', character: '' }).success,
    true,
  )
})
test('publisher feeds parse real-style title, pagination, image allowlist and video ids', () => {
  const info = {}
  const html =
    '<li><a video-url="https://www.youtube.com/embed/ABCDEFGHIJK"><img src="https://images.invalid/no.png"><b class="title">Intro &amp; Tricks</b></a></li><a href="?Page=2">2</a><a href="https://invalid.example/?Page=900">900</a>'
  const [v] = parseFeed(html, 'videos', start, info)
  assert.equal(v.title, 'Intro & Tricks')
  assert.equal(v.image, undefined)
  assert.equal(info.pages, 2)
  assert.equal(youtubeId(v.url), 'ABCDEFGHIJK')
})
test('localized notice dates are parsed in UTC and impossible dates stay blank', async () => {
  const { publicationDate } = await import('../server/feed.mjs')
  for (const date of ['25. Dez 2026 (UTC)', '25 déc. 2026 (UTC)', '25 dic. 2026 (UTC)', 'Dec 25, 2026 (UTC)']) {
    assert.equal(publicationDate(date), '2026-12-25T00:00:00.000Z')
  }
  assert.equal(publicationDate('29 févr. 2024 (UTC)'), '2024-02-29T00:00:00.000Z')
  assert.equal(publicationDate('29. Feb 2025 (UTC)'), '')
  assert.equal(publicationDate('No confirmed date'), '')
})

test('community guides allow only existing covers, topic choices and application shortcuts', async () => {
  const { covers, topics, relatedTools } = await import('../src/data/guide-model.mjs')
  assert.deepEqual(new Set(topics), new Set(guides.map((g) => g.topic)))
  for (const name of covers) assert.ok(existsSync('public/images/art/' + name + '.webp'))
  for (const path of relatedTools) assert.ok(pageFor(path), path)
  for (const tool of allTools) assert.ok(relatedTools.includes(tool.path), tool.name)
})

test('navigation dictionaries include every primary tool and resource and preserve unrecognized names', async () => {
  const labels = JSON.parse(readFileSync('src/data/navigation.json', 'utf8'))
  const { navigationLocales, translate, navigationLanguages, localTerms } = await import('../src/lib/navigation.ts')
  const { otherPages, groups } = await import('../src/data/tools.ts')
  assert.equal(navigationLocales.length, 13)
  assert.deepEqual(Object.keys(navigationLanguages), [...navigationLocales])
  for (const dict of Object.values(labels)) {
    assert.deepEqual(Object.keys(dict).sort(), Object.keys(labels['de-DE']).sort())
    for (const item of [...allTools, ...otherPages, ...groups])
      assert.ok(dict[item.name] || (item.name === 'All Tools' && dict['All tools']), item.name)
  }
  for (const locale of navigationLocales) {
    assert.equal(translate(locale, 'Tshira Ruins'), 'Tshira Ruins')
    assert.equal(translate(locale, 'constructor'), 'constructor')
  }
  assert.equal(localTerms('Ausrüstungsplaner'), 'ausrustungsplaner')
  assert.equal(translate('es-419', 'Latest Videos'), 'Últimos videos')
  assert.equal(translate('es-ES', 'Latest Videos'), 'Últimos vídeos')
})
