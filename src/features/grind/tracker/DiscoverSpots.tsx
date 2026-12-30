import { useMemo, useRef, useState, useEffect, type ReactNode } from 'react'
import { Collapsible, Popover, ToggleGroup } from 'radix-ui'
import { Command } from 'cmdk'
import {
  FaArrowDownAZ,
  FaArrowsRotate,
  FaCalendar,
  FaCheck,
  FaChevronDown,
  FaClock,
  FaDownload,
  FaFire,
  FaLayerGroup,
  FaUser,
  FaXmark,
} from 'react-icons/fa6'
import { Link } from 'react-router-dom'
import { Input } from '@/components/ui'
import { readSpotBoard, type CustomSpot } from '../community'
import { boardPath, useBoardData } from '../boards'
import { useGrind } from '../state'
import { Action, ItemArt, Tip } from './controls'
import { spotPath, trackerRoot, type TrackerDrop } from './locations'
import { GradedDrop } from './Prices'
import { CategoryIcon } from './CreateSpot'
import {
  categoryName,
  lifeCategories,
  templates,
  displayTemplates,
  boardTemplates,
  sorts,
  type Sort,
  type Template,
} from './discovery'
import { matchDrop } from './DropSearch'

const icons = { Popular: FaFire, Downloads: FaDownload, Hours: FaClock, Newest: FaCalendar, Name: FaArrowDownAZ }
function Contains({
  items,
  picked,
  toggle,
}: {
  items: TrackerDrop[]
  picked: string[]
  toggle: (item: TrackerDrop) => void
}) {
  const [query, search] = useState('')
  const choices = useMemo(() => items.filter((item) => matchDrop(item, query)), [items, query])
  return (
    <div className="gt-contains">
      <h3 className="gt-custom-label">Contains items</h3>
      <Popover.Root modal onOpenChange={() => search('')}>
        <Popover.Trigger asChild>
          <Action aria-label="Pick items">
            Pick items
            <span />
            {!!picked.length && <b>{picked.length}</b>}
            <FaChevronDown />
          </Action>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="gt-skin gt-discover-items" align="start" sideOffset={4} collisionPadding={8}>
            <Command shouldFilter={false} loop label="Contains items">
              <Command.Input placeholder="Search" value={query} onValueChange={search} />
              <Command.List>
                <Command.Empty>No items found</Command.Empty>
                {choices.map((item) => (
                  <Command.Item
                    key={item.key}
                    value={item.key}
                    data-picked={picked.includes(item.key)}
                    onSelect={() => toggle(item)}
                  >
                    <ItemArt item={item} size={26} tip={false} />
                    <span>{item.name}</span>
                    {picked.includes(item.key) && <FaCheck />}
                  </Command.Item>
                ))}
              </Command.List>
            </Command>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {!!picked.length && (
        <div>
          {picked.map((key) => {
            const d = items.find((v) => v.key === key)
            return d ? (
              <Tip text={d.name + ' · Remove'} key={key}>
                <button type="button" aria-label={'Remove ' + d.name} onClick={() => toggle(d)}>
                  <GradedDrop item={d} size={32} />
                </button>
              </Tip>
            ) : null
          })}
        </div>
      )}
    </div>
  )
}
export function TemplateCard({ row, children, shown = 12 }: { row: Template; children: ReactNode; shown?: number }) {
  const first = row.items[0]
  const preview = useRef<HTMLDivElement>(null)
  const [quantity, fit] = useState(shown)
  useEffect(() => {
    if (!preview.current || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      const available = entry.contentRect.width
      const n = Math.max(0, Math.floor((available + 4) / 32))
      fit(Math.min(shown, n >= row.items.length ? n : Math.max(n - 1, 0)))
    })
    observer.observe(preview.current)
    return () => observer.disconnect()
  }, [row.items.length, shown])
  const data = row.items.slice(0, quantity)
  const remaining = row.items.length - quantity
  const [open, expand] = useState(false)
  return (
    <Collapsible.Root asChild open={open} onOpenChange={expand}>
      <article className="gt-template">
        <div>
          <Collapsible.Trigger className="gt-template-main" aria-label={'View ' + row.name + ' items'}>
            {first ? (
              <GradedDrop item={first} />
            ) : (
              <span className="gt-graded">
                <CategoryIcon category={row.category} />
              </span>
            )}
            <span>
              <b title={row.name}>{row.name}</b>
              <span>
                <span className="gt-catalog-avatar" aria-hidden>
                  {row.author[0]?.toUpperCase() || <FaUser />}
                </span>
                <span title={row.author}>{row.author}</span>
                {row.active && (
                  <small>
                    <FaUser size={10} />
                    {row.active}
                  </small>
                )}
              </span>
            </span>
          </Collapsible.Trigger>
          <div ref={preview} className="gt-preview-drops" onClick={() => expand(!open)}>
            {data.map((item) => (
              <Tip text={item.name} key={item.key}>
                <span>
                  <GradedDrop item={item} size={28} />
                </span>
              </Tip>
            ))}
            {remaining > 0 && <small>+{remaining}</small>}
          </div>
          <div className="gt-template-actions">
            {children}
            <Collapsible.Trigger aria-label={'Details for ' + row.name}>
              <FaChevronDown size={12} />
            </Collapsible.Trigger>
          </div>
        </div>
        <Collapsible.Content className="gt-template-detail">
          {row.items.map((item) => (
            <div key={item.key}>
              <ItemArt item={item} size={24} tip={false} />
              <span data-grade={item.grade} className="gt-grade" title={item.name}>
                {item.name}
              </span>
            </div>
          ))}
        </Collapsible.Content>
      </article>
    </Collapsible.Root>
  )
}
export default function DiscoverSpots({ library, add }: { library: CustomSpot[]; add: (row: Template) => void }) {
  const { region } = useGrind()
  const remote = useBoardData(true, boardPath('grind-spots') + '?region=' + region + '&limit=500', readSpotBoard)
  const [query, search] = useState(''),
    [category, choose] = useState(''),
    [sort, order] = useState<Sort>('Popular')
  const [picked, select] = useState<string[]>([])
  const [limit, more] = useState(30)
  const list = useRef<HTMLDivElement>(null)
  const all = useMemo(() => [...boardTemplates(remote.data?.entries ?? []), ...templates], [remote.data])
  const items = useMemo(
    () =>
      [...new Map(all.flatMap((row) => row.items).map((d) => [d.key, d])).values()].sort((a, b) =>
        a.name.localeCompare(b.name, 'en'),
      ),
    [all],
  )
  const { result, counts } = useMemo(
    () => displayTemplates(all, query, picked, category, sort),
    [all, query, picked, category, sort],
  )
  const categories = useMemo(
    () => ['', ...lifeCategories, ...(all.some((row) => row.category === 'OTHER') ? ['OTHER'] : [])],
    [all],
  )
  function reset() {
    more(30)
    if (list.current) list.current.scrollTop = 0
  }
  function clear() {
    search('')
    select([])
    choose('')
    reset()
  }
  return (
    <div className="gt-discover-body">
      <aside>
        <div className="gt-template-search">
          <Input
            aria-label="Spot, creator or item"
            placeholder="Spot, creator or item"
            value={query}
            onChange={(e) => {
              search(e.target.value)
              reset()
            }}
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                search('')
                reset()
              }}
            >
              <FaXmark />
            </button>
          )}
        </div>
        <Contains
          items={items}
          picked={picked}
          toggle={(item) => {
            select((old) => (old.includes(item.key) ? old.filter((k) => k !== item.key) : [...old, item.key]))
            reset()
          }}
        />
        <div className="gt-category-filter">
          <h3 className="gt-custom-label">Category</h3>
          <ToggleGroup.Root
            type="single"
            value={category || 'all'}
            aria-label="Filter by category"
            onValueChange={(v) => {
              if (v) {
                choose(v === 'all' ? '' : v)
                reset()
              }
            }}
          >
            {categories.map((c) => (
              <ToggleGroup.Item key={c} value={c || 'all'} aria-label={categoryName(c) || 'All'}>
                {c ? <CategoryIcon category={c} /> : <FaLayerGroup color="var(--red)" />}
                <span>{categoryName(c) || 'All'}</span>
                <small>{counts.get(c) ?? 0}</small>
              </ToggleGroup.Item>
            ))}
          </ToggleGroup.Root>
        </div>
        <div className="gt-archive-info">
          <p>Garmoth templates · 30 Dec 2026</p>
          <p>Hours, downloads and active counts are from that date.</p>
          <div>
            {remote.error ? 'Community unavailable' : remote.loading ? 'Checking community…' : 'Community · ' + region}
            <button type="button" aria-label="Refresh community" onClick={remote.refresh}>
              <FaArrowsRotate />
            </button>
          </div>
          <Link to={trackerRoot + '/discover'}>All community spots ↗</Link>
        </div>
      </aside>
      <section>
        <div className="gt-discover-toolbar">
          <span aria-live="polite">{result.length} spots</span>
          {(!!query || !!category || !!picked.length) && (
            <button type="button" onClick={clear}>
              Clear filters
            </button>
          )}
          <div>
            <ToggleGroup.Root
              type="single"
              aria-label="Sort spots"
              value={sort}
              onValueChange={(v) => {
                if (v) {
                  order(v as Sort)
                  reset()
                }
              }}
              className="gt-switcher"
            >
              {sorts.map((label) => {
                const Glyph = icons[label]
                return (
                  <ToggleGroup.Item value={label} key={label}>
                    <Glyph />
                    {label}
                  </ToggleGroup.Item>
                )
              })}
            </ToggleGroup.Root>
          </div>
        </div>
        <div
          className="gt-template-list"
          ref={list}
          onScroll={(e) => {
            const el = e.currentTarget
            if (el.scrollTop + el.clientHeight + 200 >= el.scrollHeight && limit < result.length) more((k) => k + 30)
          }}
        >
          {!result.length && <div className="gt-empty">No spots found</div>}
          {result.slice(0, limit).map((row) => {
            const saved = library.find((s) => s.sourceId === row.key || s.publicationId === row.key)
            return (
              <TemplateCard key={row.key} row={row}>
                {row.post ? (
                  <Tip text={'Community · ' + region}>
                    <span>{row.post.likes} likes</span>
                  </Tip>
                ) : (
                  <>
                    <Tip text="Hours recorded in the public snapshot">
                      <span className="gt-template-hours">
                        {row.hours}
                        <FaClock />
                      </span>
                    </Tip>
                    <Tip text="Downloads at capture">
                      <span>
                        {row.downloads}
                        <FaDownload />
                      </span>
                    </Tip>
                  </>
                )}
                {saved ? (
                  <Action asChild small tone="green">
                    <Link to={spotPath('custom-' + saved.id)}>Open</Link>
                  </Action>
                ) : (
                  <Action small onClick={() => add(row)} aria-label={'Add ' + row.name}>
                    Add
                  </Action>
                )}
              </TemplateCard>
            )
          })}
          {limit < result.length && <Action onClick={() => more((v) => v + 30)}>Show more</Action>}
        </div>
      </section>
    </div>
  )
}
