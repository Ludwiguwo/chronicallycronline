import { loadDirectory } from '@/lib/marketDirectory'
import { useItemLabels } from '@/lib/itemLabels'
import { useNavigationLanguage, localTerms } from '@/lib/navigation'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Command } from 'cmdk'
import { Dialog } from 'radix-ui'
import { ArrowUpRight, BookOpen, CornerDownLeft, Search, SearchX, X } from 'lucide-react'
import { activePages as shortcuts } from '@/data/tools'
import { guides, guideLink, wiki } from '@/data/guides'
import { useRegion, useSaved } from '@/lib/state'
import { useGuideIndex } from '@/lib/playerGuides'
import { api } from '@/lib/api'
import { silver } from '@/lib/format'
import { Button, ItemIcon } from './ui'

type Listing = { id: number; name: string; basePrice?: number }
const recentDefaults: string[] = []
// Keep at most two compact indexes while a player moves between regions.
const indexes = new Map<string, { region: string; items: Listing[]; expires: number }>()
function existing(region: string) {
  const entry = indexes.get(region)
  return entry && entry.expires > Date.now() ? entry : undefined
}
export function SiteSearch({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t: labelFor } = useNavigationLanguage()
  const region = useRegion()
  const { names, loading: loadingLabels } = useItemLabels(open)
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [catalog, setCatalog] = useState<{ region: string; items: Listing[] } | undefined>(() => existing(region))
  const { items: community } = useGuideIndex()
  const [recent, setRecent] = useSaved('recentSearches', recentDefaults)
  const [unavailable, setUnavailable] = useState(false)
  const terms = localTerms(query).trim().split(/\s+/).filter(Boolean)
  const match = (s: string) => terms.every((t) => localTerms(s).includes(t))
  useEffect(() => {
    if (!open) {
      setQuery('')
      return
    }
    const match = existing(region)
    if (match) {
      setUnavailable(false)
      setCatalog(match)
      return
    }
    const controller = new AbortController()
    setUnavailable(false)
    api<{ data: Listing[] }>('/api/market/catalog?region=' + region, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return
        const items = data.data.map(({ id, name, basePrice }) => ({ id, name, basePrice }))
        const entry = { region, items, expires: Date.now() + 120000 }
        indexes.delete(region)
        indexes.set(region, entry)
        if (indexes.size > 2) indexes.delete(indexes.keys().next().value!)
        setCatalog(entry)
      })
      .catch(async () => {
        if (controller.signal.aborted) return
        setUnavailable(true)
        try {
          const reference = await loadDirectory()
          if (!controller.signal.aborted) setCatalog({ region, items: reference.items })
        } catch {
          if (!controller.signal.aborted) setCatalog(undefined)
        }
      })
    return () => controller.abort()
  }, [open, region])
  const choices = shortcuts
    .filter((t) => match(t.name + ' ' + labelFor(t.name) + ' ' + t.detail + ' ' + (t.keywords ?? '')))
    .slice(0, terms.length ? 10 : 7)
  const results = useMemo(() => {
    if (!query.trim() || catalog?.region !== region) return []
    const length = (i: Listing) => (names?.[i.id] ?? i.name).length
    return catalog.items
      .filter((i) => match(i.name + ' ' + (names?.[i.id] ?? '') + ' ' + i.id))
      .sort((a, b) => length(a) - length(b))
      .slice(0, 10)
  }, [catalog, region, query, names])
  const articles = [...guides, ...community]
    .filter((g) => match([g.title, g.topic, g.summary, g.author].join(' ')))
    .slice(0, 5)
  const official = terms.length ? wiki.filter((i) => match(i.name + ' ' + i.topic)).slice(0, 4) : []
  const previous = recent.map((path) => shortcuts.find((t) => t.path === path)).filter((t) => t !== undefined)
  function go(path: string) {
    if (shortcuts.some((t) => t.path === path)) setRecent([path, ...recent.filter((t) => t !== path)].slice(0, 5))
    onOpenChange(false)
    navigate(path)
  }
  const showTools = (title: string, list: typeof choices) =>
    list.length > 0 && (
      <Command.Group heading={labelFor(title)}>
        {list.map((t) => (
          <Command.Item key={t.path} value={title + t.path} onSelect={() => go(t.path)}>
            <t.icon size={18} />
            <span>{labelFor(t.name)}</span>
            <CornerDownLeft className="search-return" size={16} />
          </Command.Item>
        ))}
      </Command.Group>
    )
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="ui-overlay" />
        <Dialog.Content className="cc-command" aria-describedby={undefined}>
          <Dialog.Title className="sr-only">Search ChronicallyCronline</Dialog.Title>
          <Command shouldFilter={false} loop label="Site search">
            <div className="command-input">
              <Search size={20} />
              <Command.Input
                autoFocus
                placeholder={labelFor('Search tools, items and guides…')}
                value={query}
                onValueChange={setQuery}
              />
              <Dialog.Close asChild>
                <Button variant="ghost" size="icon" aria-label="Close search">
                  <X size={18} />
                </Button>
              </Dialog.Close>
            </div>
            <Command.List>
              <Command.Empty>
                <SearchX size={24} />
                {(!catalog && !unavailable) || loadingLabels
                  ? 'Checking market items…'
                  : 'No matches. Try a different item or tool.'}
              </Command.Empty>
              {!terms.length && showTools('Recent', previous)}
              {showTools(terms.length ? 'Tools & pages' : 'Popular tools', choices)}
              {results.length > 0 && (
                <Command.Group heading={results[0].basePrice === undefined ? 'Item directory' : region + ' market'}>
                  {results.map((i) => (
                    <Command.Item
                      key={i.id}
                      value={'item' + i.id}
                      onSelect={() =>
                        go(i.basePrice === undefined ? '/market/directory?q=' + i.id : '/market/item/' + i.id + '/0')
                      }
                    >
                      <ItemIcon id={i.id} size={26} />
                      <span title={i.name}>{names?.[i.id] ?? i.name}</span>
                      <small>{i.basePrice === undefined ? '#' + i.id : silver(i.basePrice)}</small>
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
              {articles.length > 0 && (
                <Command.Group heading={labelFor('Guides')}>
                  {articles.map((g) => (
                    <Command.Item key={g.slug} value={g.slug} onSelect={() => go(guideLink(g.slug))}>
                      <BookOpen size={18} />
                      <span>{g.title}</span>
                      <small>{g.topic}</small>
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
              {official.length > 0 && (
                <Command.Group heading="Pearl Abyss references">
                  {official.map((g) => (
                    <Command.Item
                      key={g.id}
                      value={'wiki' + g.id}
                      onSelect={() => {
                        window.open(g.url, '_blank', 'noopener,noreferrer')
                        onOpenChange(false)
                      }}
                    >
                      <ArrowUpRight size={17} />
                      <span>{g.name}</span>
                      <small>{g.topic}</small>
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
            </Command.List>
            <footer>
              {unavailable ? 'Market unavailable' : region + ' · PC'}
              <span>
                <kbd>↑</kbd>
                <kbd>↓</kbd> Navigate <kbd>Enter</kbd> Open <kbd>Esc</kbd> Close
              </span>
            </footer>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
