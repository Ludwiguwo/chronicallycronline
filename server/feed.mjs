import news from './snapshots/news.json' with { type: 'json' }
import events from './snapshots/events.json' with { type: 'json' }
import patch from './snapshots/patch.json' with { type: 'json' }
import videos from './snapshots/videos.json' with { type: 'json' }
import savedFeeds from './snapshots/localized.json' with { type: 'json' }
import { parseDocument, select, first, text } from './html.mjs'
import { Router } from 'express'

const base = 'https://www.naeu.playblackdesert.com'
export const publisherLocales = ['en-US', 'de-DE', 'fr-FR', 'es-ES']
const shortMonths = [
  'jan janv ene',
  'feb fev fevr',
  'mar marz mars mrz',
  'apr avr abr',
  'mai may',
  'jun juni juin',
  'jul juli juil juill',
  'aug aout ago',
  'sep sept',
  'okt oct',
  'nov',
  'dez dec dic',
]
// Publisher dates use localized month names, independent of the host time zone.
export function publicationDate(input) {
  const raw = input
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\(utc\)/g, '')
  const match = raw.match(/^\s*(?:(\d{1,2})\.?\s+([a-z]+)\.?|([a-z]+)\.?\s+(\d{1,2}),?)\s+(\d{4})\s*$/)
  if (!match) return ''
  const day = Number(match[1] ?? match[4])
  const month = shortMonths.findIndex((names) => names.split(' ').includes(match[2] ?? match[3]))
  if (month < 0 || day < 1 || day > 31) return ''
  const value = new Date(Date.UTC(Number(match[5]), month, day))
  return value.getUTCMonth() === month ? value.toISOString() : ''
}
const sourceURLs = {
  news: base + '/en-US/News/Notice?boardType=0',
  patch: base + '/en-US/News/Notice?boardType=2',
  events: base + '/en-US/News/Notice?boardType=3',
  videos: base + '/en-US/Data/Video/',
}
const snapshotTime = Date.UTC(2026, 11, 28, 20, 27)
const referenceFeeds = { news, events, patch, videos }
const sources = new Map(Object.entries(sourceURLs).map(([key, url]) => [key, { url, items: referenceFeeds[key] }]))
const clean = (s) =>
  s
    ?.trim()
    .replace(/\s+/gu, ' ')
    .replace(/\s*\(Last Updated:.*$/, '') ?? ''
const approvedImage = (s) => {
  if (!s) return undefined
  try {
    const url = new URL(s)
    if (url.protocol === 'https:' && ['s1.pearlcdn.com', 'static.pearlcdn.com'].includes(url.hostname)) return url.href
  } catch {
    /* Skip broken thumbnails. */
  }
}
export function parseFeed(html, type, now = Date.now(), pageInfo) {
  const document = parseDocument(html)
  const entries = []
  const seen = new Set()
  const ref = sources.get(type)
  if (!ref) throw new Error('Unsupported feed')
  if (pageInfo) {
    let pages = 1
    select(document, 'a[href*="Page="]').forEach((el) => {
      try {
        const page = new URL(el.attribs.href, ref.url)
        const n = Number(page.searchParams.get('Page'))
        if (page.origin === base && Number.isSafeInteger(n) && n > pages && n <= 250) pages = n
      } catch {
        /* skip invalid links */
      }
    })
    pageInfo.pages = pages
  }
  const rows = select(document, type === 'videos' ? 'li a[video-url]' : 'a[data-boardno]')
  rows.forEach((row) => {
    const image = approvedImage(first(row, 'img')?.attribs.src)
    if (type === 'videos') {
      const id = row.attribs['video-url']?.match(/youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/)?.[1]
      const title = clean(text(row, '.title'))
      if (!id || seen.has(id) || !title) return
      seen.add(id)
      entries.push({ title, url: 'https://www.youtube.com/watch?v=' + id, image, date: '', category: 'Video' })
      return
    }
    const raw = row.attribs.href
    if (!raw) return
    let url
    try {
      url = new URL(raw, base)
    } catch {
      return
    }
    if (
      url.origin !== base ||
      !/^\/(?:(?:en-US|de-DE|fr-FR|es-ES)\/)?News\/Notice\/Detail$/i.test(url.pathname) ||
      url.username ||
      url.password
    )
      return
    const id = url.searchParams.get('groupContentNo')
    if (!id || !/^[0-9]+$/.test(id) || seen.has(id)) return
    const title = clean(text(first(row, '.line_clamp') ?? first(row, '.title em') ?? first(row, '.title') ?? []))
    if (!title) return
    seen.add(id)
    const category =
      clean(text(row, '.thum_cate')).replace(/[\[\]]/g, '') ||
      { news: 'News', events: 'Events', patch: 'Updates' }[type]
    const date = publicationDate(text(row, '.date'))
    const entry = { title, url: url.href, category, image, date, summary: clean(text(row, '.desc')) }
    if (type === 'events') {
      const exact = ref.items.find((item) => new URL(item.url).searchParams.get('groupContentNo') === id)
      if (exact)
        Object.assign(entry, {
          start: exact.start,
          end: exact.end,
          beforeMaintenance: exact.beforeMaintenance,
          date: exact.date,
        })
      else if (id === '9633')
        Object.assign(entry, {
          date: '2026-06-11T08:31:00.000Z',
          start: '2026-01-29',
          end: '2026-12-31',
          beforeMaintenance: true,
        })
      else if (id === '9527')
        Object.assign(entry, { date: '2025-12-31T10:10:00.000Z', start: '2026-01-01', end: '2026-01-31T23:59:59Z' })
      else {
        const days = Number.parseInt(text(row, '.count em'), 10)
        if (Number.isFinite(days) && days >= 0 && days <= 730) {
          // The index publishes a rounded day count, not a maintenance hour.
          entry.end = new Date(now + days * 86400000).toISOString().slice(0, 10)
          entry.approximate = true
        }
      }
    }
    entries.push(entry)
  })
  if (entries.length < 1) throw new Error('Empty feed')
  return entries
}

export function createFeedRouter(request = fetch) {
  const router = Router(),
    cache = new Map(),
    pending = new Map()
  async function get(type, page, locale) {
    const ref = sources.get(type)
    const firstPage = ref.url.replace('/en-US/', '/' + locale + '/')
    const source =
      page === 1
        ? firstPage
        : firstPage +
          (type === 'videos' ? '?boardType=0' : type === 'events' ? '&progressType=1' : '') +
          '&searchType=&searchText=&Page=' +
          page
    const key = locale + ':' + type + ':' + page
    const last = cache.get(key)
    if (last && Date.now() < last.expires) return last.payload
    if (pending.has(key)) return pending.get(key)
    const job = (async () => {
      try {
        const res = await request(source, {
          signal: AbortSignal.timeout(8000),
          redirect: 'error',
          headers: {
            Accept: 'text/html',
            'Accept-Language': locale,
            'User-Agent': 'ChronicallyCronline/1.0 (+https://github.com/Ludwiguwo/chronicallycronline)',
          },
        })
        if (!res.ok || !res.headers.get('content-type')?.includes('text/html')) throw new Error('Upstream error')
        const html = await res.text()
        if (html.length > 4_000_000) throw new Error('Oversize feed')
        const info = {}
        const items = parseFeed(html, type, Date.now(), info)
        const payload = {
          items,
          asOf: Date.now(),
          source,
          locale,
          stale: false,
          page,
          pages: Math.max(page, info.pages),
        }
        cache.set(key, { expires: Date.now() + 30 * 60 * 1000, payload })
        return payload
      } catch {
        const fallback = last?.payload ?? savedFeeds[key]
        if (!fallback && (page !== 1 || locale !== 'en-US')) return null
        const payload = {
          ...(fallback ?? {
            items: ref.items,
            asOf: snapshotTime,
            source,
            locale,
            page,
            pages: ['events', 'videos'].includes(type) ? 2 : 1,
          }),
          stale: true,
        }
        cache.set(key, { expires: Date.now() + 5 * 60 * 1000, payload })
        return payload
      } finally {
        pending.delete(key)
      }
    })()
    pending.set(key, job)
    return job
  }
  router.get('/', async (req, res) => {
    const type = req.query.type ?? 'news'
    const locale = req.query.locale ?? 'en-US'
    if (!publisherLocales.includes(locale))
      return res.status(400).json({ message: 'Choose an available publisher language.' })
    if (!sources.has(type)) return res.status(400).json({ message: 'Choose news, events, patch or videos.' })
    const page = Number(req.query.page ?? 1)
    if (
      !Number.isInteger(page) ||
      page < 1 ||
      page > (type === 'news' ? 250 : type === 'videos' ? 30 : type === 'events' ? 10 : 1)
    )
      return res.status(400).json({ message: 'Choose an available feed page.' })
    const payload = await get(type, page, locale)
    if (!payload) return res.status(503).json({ message: 'This page is unavailable. Try again shortly.' })
    res
      .set('Content-Language', locale)
      .set('Cache-Control', 'public, max-age=120, stale-while-revalidate=300')
      .json(payload)
  })
  return router
}
