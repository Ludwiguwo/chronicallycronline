import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Copy, RefreshCw, Tag } from 'lucide-react'
import { Button, Check, Empty, Select } from '@/components/ui'
import { useItemDirectory } from '@/lib/marketDirectory'
import { useLabeledItems } from '@/lib/itemLabels'
import { copyText } from '@/lib/clipboard'
import { shortDate, silver } from '@/lib/format'
import { categories, gradeNames, keyFor, matches } from './model'
import { Finder, ItemLink, Markers, MarketLoading, useFilters, useMarket } from './common'
import './directory.css'

const pageSize = 24
const groups = [
  { value: '', label: 'All categories' },
  ...Object.entries(categories).map(([value, label]) => ({ value, label })),
]
const grades = [{ value: '', label: 'All grades' }, ...gradeNames.map((label, i) => ({ value: String(i), label }))]
export default function Directory({ retry, pearls = false }: { retry?: () => void; pearls?: boolean }) {
  const { region, starred } = useMarket()
  const { params, set, clear } = useFilters()
  const { data, items: reference, failed, reload } = useItemDirectory()
  const { items } = useLabeledItems(reference)
  const query = (params.get('q') ?? '').slice(0, 100)
  const group = pearls ? '55' : (groups.find((v) => v.value === params.get('category'))?.value ?? '')
  const grade = grades.find((v) => v.value === params.get('grade'))?.value ?? ''
  const saved = params.get('starred') === '1'
  const rows = useMemo(
    () =>
      items.filter(
        (item) =>
          (!group || item.mainCategory === Number(group)) &&
          (!grade || item.grade === Number(grade)) &&
          (!saved || starred.has(keyFor(item))) &&
          matches(item, query),
      ),
    [items, group, grade, saved, starred, query],
  )
  const pages = Math.max(1, Math.ceil(rows.length / pageSize))
  const page = Math.min(pages, Math.max(1, Math.floor(Number(params.get('pg')) || 1)))
  function filter(input: Record<string, string>) {
    set({ ...input, pg: '' })
  }
  if (failed)
    return (
      <Empty
        className="panel"
        title="Item directory unavailable"
        description="Reconnect to load the item index or check your offline download."
      >
        <Button onClick={reload}>Try again</Button>
      </Empty>
    )
  if (!data) return <MarketLoading label="Loading item names…" />
  return (
    <section className="panel mk-directory" aria-label="Item directory">
      <div className="mk-between mk-directory-head">
        <div>
          <h2>{pearls ? 'Pearl item directory' : 'Item directory'}</h2>
          <p className="mk-note">
            {retry && <span className="mk-warning">PC {region} prices are unavailable. </span>}
            Item references across PC markets · {shortDate(data.to, true)}. Check the game for regional availability.
          </p>
        </div>
        {retry && (
          <Button size="sm" onClick={retry}>
            <RefreshCw size={14} />
            Retry PC {region}
          </Button>
        )}
      </div>
      <div className="mk-directory-tools">
        <Finder query={query} onChange={(q) => filter({ q })} shortcut />
        {!pearls && (
          <Select
            aria-label="Directory category"
            value={group}
            options={groups}
            onChange={(category) => filter({ category })}
          />
        )}
        <Select aria-label="Directory grade" value={grade} options={grades} onChange={(grade) => filter({ grade })} />
        <Check label="Favorites only" checked={saved} onChange={(v) => filter({ starred: v ? '1' : '' })} />
      </div>
      <div className="mk-between mk-directory-nav">
        <small>
          {silver(rows.length)} {rows.length === 1 ? 'item' : 'items'} · Base items
        </small>
        <div className="row">
          {(saved || query || grade || (!pearls && group)) && (
            <Button variant="ghost" size="sm" onClick={clear}>
              Clear filters
            </Button>
          )}
          <Button
            size="icon"
            disabled={page <= 1}
            aria-label="Previous directory page"
            onClick={() => set({ pg: String(page - 1) })}
          >
            <ChevronLeft size={16} />
          </Button>
          <small>
            Page {page} of {pages}
          </small>
          <Button
            size="icon"
            disabled={page >= pages}
            aria-label="Next directory page"
            onClick={() => set({ pg: String(page + 1) })}
          >
            <ChevronRight size={16} />
          </Button>
        </div>
      </div>
      {!rows.length ? (
        <Empty title="No matching items" description="Try a different name, item ID or filter." />
      ) : (
        <ul className="mk-directory-list">
          {rows.slice((page - 1) * pageSize, page * pageSize).map((item) => (
            <li key={item.id}>
              <ItemLink
                item={item}
                sub={
                  (categories[item.mainCategory] ?? 'Other') +
                  (item.grade !== undefined ? ' · ' + gradeNames[item.grade] + ' grade' : '')
                }
              />
              <Button
                size="sm"
                variant="ghost"
                aria-label={'Copy ID ' + item.id}
                onClick={() => void copyText(String(item.id), 'Item ID copied')}
              >
                <Copy size={13} />#{item.id}
              </Button>
              {item.name.length <= 96 ? (
                <Button asChild size="sm">
                  <Link to={'/grind-tracker/custom-prices?item=' + item.id}>
                    <Tag size={14} />
                    Journal price
                  </Link>
                </Button>
              ) : (
                <span />
              )}
              <Markers item={item} />
            </li>
          ))}
        </ul>
      )}
      <p className="mk-note">
        Select an item to check PC {region} orders. Alerts require a fresh regional quote. A journal price changes your
        private drop values only.
      </p>
    </section>
  )
}
