import './tracker.css'
import { useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Tabs, ToggleGroup, Tooltip } from 'radix-ui'
import { FaFilter, FaMagnifyingGlass, FaPlus, FaXmark } from 'react-icons/fa6'
import { Button, Input } from '@/components/ui'
import { useSaved } from '@/lib/state'
import { useTierDrafts } from '@/features/looks/tierDrafts'
import { tierTitle, ranked, classOf } from '@/features/looks/tierModel'
import { dateLabel } from '@/features/looks/common'
import { trackerClasses } from './locations'
import { Action, Choice, ClassArt } from './controls'
import { directoryResults, listOrders, tierAsOf, tierPath } from './tierPicks'
import GrindTiers, { PickCard } from './GrindTiers'
import './directory.css'

const noLikes: string[] = []
function Mine() {
  const { lists } = useTierDrafts()
  return (
    <div className="gt-directory-private">
      <div>
        <h2>My tier lists</h2>
        <Action asChild small>
          <Link to="/tier-list/mine">Manage and import drafts</Link>
        </Action>
      </div>
      {lists.length ? (
        lists.map(({ id, list, updated }) => (
          <Link className="gt-own-list" to={'/tier-list/edit/' + id} key={id}>
            <div>
              {ranked(list)
                .slice(0, 3)
                .map((slot) => (
                  <ClassArt key={slot} name={classOf(slot)} size={32} />
                ))}
            </div>
            <div>
              <b>{tierTitle(list)}</b>
              <p>
                {list.category} · {ranked(list).length} ranked · {dateLabel(updated)}
              </p>
            </div>
          </Link>
        ))
      ) : (
        <p>No saved lists yet. Create a list or copy a ranking to your drafts.</p>
      )}
    </div>
  )
}

function Browse() {
  const [params, set] = useSearchParams()
  const [showFilters, toggle] = useState(false)
  const [liked] = useSaved('grind.tierLikes', noLikes)
  const data = directoryResults(params)
  function apply(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value && value !== 'popular') next.set(key, value)
    else next.delete(key)
    set(next, { replace: true, preventScrollReset: true })
  }
  function clear() {
    const next = new URLSearchParams()
    if (data.sort !== 'popular') next.set('sort', data.sort)
    set(next, { replace: true, preventScrollReset: true })
  }
  const sortChoice = (
    <Choice label="Sort tier lists" value={data.sort} options={listOrders} onChange={(v) => apply('sort', v)} />
  )
  function group(key: 'category' | 'updated', title: string, options: typeof data.categories) {
    return (
      <div>
        <p>{title}</p>
        <ToggleGroup.Root
          type="single"
          value={data[key] || 'any'}
          onValueChange={(v) => v && apply(key, v === 'any' ? '' : v)}
          aria-label={title}
        >
          {options.map((opt) => (
            <ToggleGroup.Item key={opt.value} value={opt.value || 'any'}>
              {opt.label}
              <span>{opt.count}</span>
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
      </div>
    )
  }
  return (
    <div className="gt-directory-grid">
      <div className="gt-directory-search">
        <div>
          <FaMagnifyingGlass />
          <Input
            value={params.get('searchTerm') ?? ''}
            type="search"
            autoComplete="off"
            placeholder="Search title or author"
            aria-label="Search title or author"
            maxLength={120}
            onChange={(e) => apply('searchTerm', e.target.value)}
          />
          {!!data.search && (
            <Button variant="ghost" aria-label="Clear search" onClick={() => apply('searchTerm', '')}>
              <FaXmark />
            </Button>
          )}
        </div>
        <Action onClick={() => toggle(!showFilters)} aria-expanded={showFilters} aria-controls="directory-filters">
          <FaFilter /> Filters
        </Action>
        {sortChoice}
      </div>
      <aside id="directory-filters" aria-label="Filter tier lists" data-open={showFilters}>
        {group('category', 'Category', data.categories)}
        {group('updated', 'Updated', data.periods)}
        <div>
          <p>Class in the best tier</p>
          <Choice
            label="Class in the best tier"
            value={data.topClass}
            options={[
              { value: '', label: 'Any class' },
              ...[...trackerClasses].sort().map((name) => ({
                value: String(trackerClasses.indexOf(name)),
                label: (
                  <>
                    <ClassArt name={name} size={24} />
                    {name}
                  </>
                ),
                search: name,
              })),
            ]}
            onChange={(v) => apply('topClass', v)}
          />
        </div>
        {(data.search || data.category || data.updated || data.topClass) && (
          <Action small onClick={clear}>
            Clear filters
          </Action>
        )}
      </aside>
      <section className="gt-listed-picks" aria-label="Tier list results">
        <header>
          <span>Tier lists · {data.results.length}</span>
          {sortChoice}
        </header>
        {data.results.map((entry, i) => (
          <PickCard
            rank={i + 1}
            key={entry.slug}
            pick={entry}
            active={Array.isArray(liked) && liked.includes(entry.slug)}
          />
        ))}
        {!data.results.length && (
          <div role="status">
            <p>No tier lists found.</p>
            <Action small onClick={clear}>
              Clear filters
            </Action>
          </div>
        )}
      </section>
    </div>
  )
}

function Directory() {
  const [params, set] = useSearchParams()
  const mine = params.get('tab') === 'mine'
  const { state } = useLocation()
  return (
    <div className="gt-page gt-picks gt-directory">
      <header>
        <div>
          <h1>Class Tier Lists</h1>
          <p>See how players rank every class, or make your own.</p>
        </div>
        <div className="gt-pick-actions">
          <Action asChild tone="green">
            <Link to="/tier-list/create">
              <FaPlus /> Create tier list
            </Link>
          </Action>
        </div>
      </header>
      <Tabs.Root
        value={mine ? 'mine' : 'browse'}
        onValueChange={(v) => {
          const next = new URLSearchParams(params)
          if (v === 'mine') next.set('tab', v)
          else next.delete('tab')
          set(next, { state, preventScrollReset: true })
        }}
      >
        <Tabs.List className="gt-directory-tabs" aria-label="Tier lists">
          <Tabs.Trigger value="browse">Browse</Tabs.Trigger>
          <Tabs.Trigger value="mine">My tier lists</Tabs.Trigger>
          <Link to="/tier-list?view=community">Community</Link>
          {state?.from === tierPath && <Link to={tierPath}>Grind Tier Lists</Link>}
        </Tabs.List>
        <Tabs.Content value="browse">
          <Browse />
        </Tabs.Content>
        <Tabs.Content value="mine">
          <Mine />
        </Tabs.Content>
      </Tabs.Root>
      <footer className="gt-curation-source">
        <span>
          Creator rankings from{' '}
          <a href="https://garmoth.com/tier-list" target="_blank" rel="noopener noreferrer">
            Garmoth
          </a>{' '}
          · {tierAsOf}
        </span>
        <Link to="/tier-list/favorites">Favorites</Link>
        <Link to={tierPath}>Grind Tier Lists</Link>
      </footer>
    </div>
  )
}
export default function TierDirectory({ slug }: { slug?: string }) {
  return (
    <Tooltip.Provider>
      <div className="gt-skin gt-library">{slug ? <GrindTiers slug={slug} /> : <Directory />}</div>
    </Tooltip.Provider>
  )
}
