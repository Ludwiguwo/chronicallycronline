import { useEffect, useState } from 'react'
import { api } from './api'
import { usePublisherLocale, type PublisherLocale } from './publisher'
import { endsAt as expireAt, beginsAt as eventStart } from './calendar'
export type Category = 'news' | 'patch' | 'videos' | 'events'
export type FeedItem = {
  title: string
  url: string
  image?: string
  category: string
  date: string
  summary?: string
  start?: string
  end?: string
  beforeMaintenance?: boolean
  approximate?: boolean
}
export type Feed = {
  items: FeedItem[]
  asOf: number
  source: string
  locale: PublisherLocale
  stale: boolean
  page: number
  pages: number
}
const requests = new Map<string, Promise<Feed>>()
const cache = new Map<string, Feed>()
export function useFeed(type: Category, page = 1) {
  const { locale } = usePublisherLocale()
  const key = locale + ':' + type + ':' + page
  const [feed, setFeed] = useState<Feed | undefined>(cache.get(key))
  const [failed, setFailed] = useState(false)
  const [revision, retry] = useState(0)
  useEffect(() => {
    let current = true
    function load() {
      setFailed(false)
      if (!requests.has(key)) {
        requests.set(
          key,
          api<Feed>('/api/feed?type=' + type + '&page=' + page + '&locale=' + locale).finally(() =>
            requests.delete(key),
          ),
        )
      }
      requests
        .get(key)
        ?.then((result) => {
          cache.set(key, result)
          if (current) setFeed(result)
        })
        .catch(() => {
          if (current) setFailed(true)
        })
    }
    setFeed(cache.get(key))
    load()
    const id = window.setInterval(load, 30 * 60 * 1000)
    return () => {
      current = false
      clearInterval(id)
    }
  }, [type, page, key, locale, revision])
  return {
    feed: feed?.page === page && feed.locale === locale ? feed : undefined,
    failed,
    locale,
    reload: () => retry((n) => n + 1),
  }
}
export const fallbackArt = ['agent', 'seraph', 'dragon', 'grind', 'adventure', 'academy', 'relic', 'horses']
export const art = (name: string) => '/images/art/' + name + '.webp'
export { expireAt, eventStart }
export function byEventDate(items: FeedItem[], now: number) {
  return items.filter((e) => expireAt(e) > now && !(eventStart(e) > now)).sort((a, b) => expireAt(a) - expireAt(b))
}
