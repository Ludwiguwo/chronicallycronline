import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { loadDirectory } from '@/lib/marketDirectory'
import {
  ArrowRight,
  BookOpen,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Coins,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button, Empty, Input, ItemIcon, Modal, PageTitle, Select, Switch, Tabs } from '@/components/ui'
import { silver } from '@/lib/format'
import { dateLabel, Reference } from './common'
import { spots } from './catalog'
import { useDropCatalog } from './DropPicker'
import {
  componentTemplate,
  lightstoneGuides,
  recipeGuides,
  type NamedDrop,
  type RecipeGuide,
  type Purification,
} from './dropCatalog'
import { dropPricesSchema, normalizedItem, ruleValue, type PriceRule } from './dropModel'
import { useDropPrices } from './dropPrices'
import { PriceEditor } from './PriceEditor'
import { useCustomSpots, useGrind } from './state'
import Nav from './Nav'

type Edit = { rule: PriceRule; guide?: RecipeGuide }
const pageSize = 25
const filterOptions = [
  { value: 'all', label: 'All prices' },
  { value: 'manual', label: 'Manual prices' },
  { value: 'recipe', label: 'Recipe estimates' },
  { value: 'enabled', label: 'Active' },
  { value: 'disabled', label: 'Paused' },
]
export default function CustomPrices() {
  const { region, regional } = useGrind()
  const { rules, corrupt, setStored } = useDropPrices(region)
  const { market, error, loading, reload } = useDropCatalog(region)
  const { spots: custom } = useCustomSpots()
  const [edit, setEdit] = useState<Edit>()
  const [remove, setRemove] = useState<PriceRule>()
  const [params, replace] = useSearchParams()
  useEffect(() => {
    if (corrupt) return
    const raw = params.get('item')
    const drop = params.get('drop')
    let cancelled = false
    function open(item: string, id: number) {
      if (cancelled) return
      const existing = rules.find(
        (row) => (id > 0 && row.id === id) || ((!row.id || !id) && normalizedItem(row.item) === normalizedItem(item)),
      )
      setEdit({
        rule: existing ?? { key: crypto.randomUUID(), enabled: true, updatedAt: 0, kind: 'manual', id, item, price: 0 },
      })
      const next = new URLSearchParams(params)
      next.set('view', 'recipes')
      next.delete('item')
      next.delete('drop')
      replace(next, { replace: true, preventScrollReset: true })
    }
    // A publisher drop may have no regional marketplace ID. Only a name
    // listed by the zone guide can open the manual editor this way.
    if (!raw && drop && spots.some((spot) => spot.drops.includes(drop))) {
      open(drop, 0)
      return
    }
    if (!raw || !/^\d{1,9}$/.test(raw)) return
    const id = Number(raw)
    loadDirectory()
      .then((data) => {
        if (cancelled) return
        const item = data.items.find((row) => row.id === id)
        if (!item || item.name.length > 96) {
          toast.info('This item is unavailable for custom pricing.')
          return
        }
        open(item.name, id)
      })
      .catch(() => {
        if (!cancelled) toast.error('Could not load the item directory.')
      })
    return () => {
      cancelled = true
    }
  }, [region, params, rules, corrupt, replace])
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [offset, setOffset] = useState(0)
  const [sort, setSort] = useState('recent')
  const [group, setGroup] = useState('materials')
  const [method, setMethod] = useState<Purification>('gem')
  const guides = group === 'materials' ? recipeGuides : lightstoneGuides(method)
  const extras = useMemo(() => {
    const list = new Map<string, NamedDrop>()
    const add = (name?: string, id = 0) => {
      if (!name) return
      const key = normalizedItem(name)
      if (!list.has(key)) list.set(key, { item: name, id })
    }
    for (const run of regional) for (const l of run.loot) if (l.channel !== 'cost') add(l.item, l.id)
    for (const entry of custom) {
      add(entry.vendor)
      entry.drops.forEach((item) => add(item))
    }
    for (const spot of spots) {
      add(spot.trash?.name)
      add(spot.alt?.name)
      spot.drops.forEach((item) => add(item))
    }
    return [...list.values()]
  }, [regional, custom])
  const active = rules.filter((r) => r.enabled).length
  const filtered = useMemo(() => {
    const key = normalizedItem(query)
    return rules
      .filter((row) => {
        if ((filter === 'enabled' && !row.enabled) || (filter === 'disabled' && row.enabled)) return false
        if ((filter === 'recipe' || filter === 'manual') && row.kind !== filter) return false
        return (
          !key ||
          normalizedItem(row.item).includes(key) ||
          String(row.id) === key ||
          (row.kind === 'recipe' && row.formula.terms.some((t) => normalizedItem(t.item).includes(key)))
        )
      })
      .sort((a, b) =>
        sort === 'name'
          ? a.item.localeCompare(b.item)
          : sort === 'price'
            ? ruleValue(b) - ruleValue(a)
            : b.updatedAt - a.updatedAt,
      )
  }, [rules, query, filter, sort])
  const last = Math.max(0, Math.ceil(filtered.length / pageSize) - 1)
  const page = Math.min(last, offset)
  function save(next: PriceRule[]) {
    const valid = dropPricesSchema.safeParse(next)
    if (corrupt || !valid.success) {
      toast.error(valid.error?.issues[0].message ?? 'Back up or repair your price library in Settings first.')
      return false
    }
    setStored(valid.data)
    return true
  }
  function submit(row: PriceRule) {
    // Avoid overwriting changes to the same rule received while its editor was open.
    const original = rules.find((rule) => rule.key === row.key)
    if ((original?.updatedAt ?? 0) !== edit?.rule.updatedAt || (original && original.enabled !== edit?.rule.enabled)) {
      toast.error('This price changed elsewhere. Reopen it to review the latest version.')
      return false
    }
    if (!save([row, ...rules.filter((r) => r.key !== row.key)])) return false
    setQuery('')
    setFilter('all')
    setSort('recent')
    setOffset(0)
    toast.success('Custom price saved', {
      description: row.item + ' · ' + silver(ruleValue(row)) + ' silver · ' + region,
    })
    return true
  }
  function start(guide?: RecipeGuide) {
    const base = { key: crypto.randomUUID(), enabled: true, updatedAt: 0 }
    if (!guide) {
      setEdit({ rule: { ...base, item: '', id: 0, kind: 'manual', price: 0 } })
      return
    }
    const existing = rules.find((r) => normalizedItem(r.item) === normalizedItem(guide.item))
    if (existing) {
      setEdit({ rule: existing, guide })
      return
    }
    setEdit({ rule: { ...base, kind: 'recipe', ...componentTemplate(guide, market) }, guide })
  }
  return (
    <>
      <PageTitle
        title="Custom prices"
        description={'Set what a drop is worth on PC ' + region + '. Saved sessions keep their original prices.'}
      >
        <Button variant="primary" disabled={corrupt} onClick={() => start()}>
          <Plus size={16} />
          Add price
        </Button>
      </PageTitle>
      <Nav active="prices" />
      <div className="stack">
        {corrupt && (
          <div className="gr-warning" role="alert">
            Your custom prices could not be read. Changes are disabled to protect your library. Export a backup from
            Settings.
          </div>
        )}
        <div className="gr-price-workspace">
          <section className="panel gr-price-library">
            <div className="gr-panel-head stack">
              <div className="gr-between">
                <h2>
                  {region} prices{' '}
                  <span className="gr-count">
                    {active} active · {rules.length} saved
                  </span>
                </h2>
                <Button size="sm" variant="ghost" loading={loading} onClick={reload}>
                  <RefreshCw size={14} />
                  Refresh market
                </Button>
              </div>
              <div className="gr-caption" role="status">
                {error ||
                  (market.quote
                    ? (market.stale ? 'Cached snapshot · ' : 'Base prices · ') +
                      market.quote.source +
                      ' · ' +
                      dateLabel(market.quote.asOf, true)
                    : 'Loading ' + region + ' market…')}
              </div>
              {!!rules.length && (
                <div className="gr-toolbar">
                  <div className="gr-search">
                    <Search size={16} />
                    <Input
                      aria-label="Search custom prices"
                      placeholder="Item, ingredient or ID…"
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value)
                        setOffset(0)
                      }}
                    />
                  </div>
                  <div className="row">
                    <Select
                      aria-label="Filter custom prices"
                      value={filter}
                      onChange={(v) => {
                        setFilter(v)
                        setOffset(0)
                      }}
                      options={filterOptions}
                    />
                    <Select
                      aria-label="Sort custom prices"
                      value={sort}
                      onChange={(v) => {
                        setSort(v)
                        setOffset(0)
                      }}
                      options={[
                        { value: 'recent', label: 'Recently edited' },
                        { value: 'name', label: 'Item name' },
                        { value: 'price', label: 'Highest price' },
                      ]}
                    />
                  </div>
                </div>
              )}
            </div>
            {filtered.length ? (
              <div className="table-scroll">
                <table className="data-table gr-table">
                  <thead>
                    <tr>
                      <th>Drop</th>
                      <th>Market</th>
                      <th>Unit price</th>
                      <th>Active</th>
                      <th>
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.slice(page * pageSize, page * pageSize + pageSize).map((row) => {
                      const quote = market.match(row)
                      const price = ruleValue(row)
                      const delta = quote?.basePrice ? price - quote.basePrice : null
                      return (
                        <tr key={row.key} className={row.enabled ? '' : 'gr-rule-off'}>
                          <td>
                            <div className="gr-identity">
                              <ItemIcon id={row.id || quote?.id || 0} size={34} />
                              <div>
                                <Button
                                  variant="ghost"
                                  className="gr-text-button"
                                  onClick={() => setEdit({ rule: row })}
                                >
                                  {row.item}
                                </Button>
                                <small>
                                  {row.kind === 'manual' ? 'Manual price' : 'Recipe estimate'} ·{' '}
                                  {dateLabel(row.updatedAt)}
                                </small>
                              </div>
                            </div>
                          </td>
                          <td>{quote?.basePrice ? silver(quote.basePrice) : '—'}</td>
                          <td>
                            <b className={row.enabled ? 'gr-gold' : ''}>{silver(price)}</b>
                            {delta !== null && (
                              <small>
                                {delta ? (delta > 0 ? '+' : '') + silver(delta) + ' vs market' : 'At market'}
                              </small>
                            )}
                          </td>
                          <td>
                            <Switch
                              aria-label={'Use price for ' + row.item}
                              checked={row.enabled}
                              onChange={(enabled) =>
                                save(rules.map((r) => (r.key === row.key ? { ...row, enabled } : r)))
                              }
                            />
                          </td>
                          <td>
                            <div className="gr-row-tools">
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label={'Edit price for ' + row.item}
                                onClick={() => setEdit({ rule: row })}
                              >
                                <Pencil size={15} />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label={'Delete price for ' + row.item}
                                onClick={() => setRemove(row)}
                              >
                                <Trash2 size={15} />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : rules.length ? (
              <Empty title="No prices match" description="Try an item name or a different filter.">
                <Button
                  onClick={() => {
                    setFilter('all')
                    setQuery('')
                  }}
                >
                  Clear filters
                </Button>
              </Empty>
            ) : (
              !corrupt && (
                <Empty
                  title="No custom prices yet"
                  description="Set a unit price for a regular drop, or start with a crafting recipe."
                >
                  <Button onClick={() => start()}>
                    <Coins size={16} />
                    Set a manual price
                  </Button>
                </Empty>
              )
            )}
            {last > 0 && (
              <div className="gr-panel-head gr-between">
                <span className="gr-caption">
                  Page {page + 1} of {last + 1} · {filtered.length} prices
                </span>
                <div className="row">
                  <Button size="sm" disabled={page === 0} onClick={() => setOffset(page - 1)}>
                    <ChevronLeft size={14} />
                    Previous
                  </Button>
                  <Button size="sm" disabled={page === last} onClick={() => setOffset(page + 1)}>
                    Next
                    <ChevronRight size={14} />
                  </Button>
                </div>
              </div>
            )}
            <div className="gr-price-note gr-caption">
              Active prices apply to new loot and named vendor drops in {region}. They never replace costs. A market
              refresh only updates comparisons and quotes available to the editor. Review each estimate before selling.
            </div>
          </section>
          <aside className="panel gr-price-guides">
            <div className="gr-panel-head">
              <h3>
                <BookOpen size={16} />
                Recipe starters
              </h3>
              <p className="gr-caption">Estimate one material from the value of its product.</p>
            </div>
            <div className="gr-guide-toolbar stack">
              <Tabs
                aria-label="Recipe category"
                value={group}
                onChange={setGroup}
                options={[
                  { value: 'materials', label: 'Materials' },
                  { value: 'lightstones', label: 'Lightstones' },
                ]}
              />
              {group === 'lightstones' && (
                <Select
                  label="Purification method"
                  value={method}
                  onChange={(v) => setMethod(v as Purification)}
                  options={[
                    { value: 'gem', label: 'Guru 1 · Black Gem Fragments' },
                    { value: 'crystal', label: 'Guru 1 · Magical Lightstone Crystals' },
                    { value: 'npc', label: 'Dalishain · 20M silver' },
                  ]}
                />
              )}
            </div>
            {guides.map((guide) => {
              const item = market.match({ id: 0, item: guide.item })
              const exists = rules.some((r) => normalizedItem(r.item) === normalizedItem(guide.item))
              return (
                <Button
                  key={guide.item}
                  variant="ghost"
                  className="gr-guide-price"
                  disabled={corrupt}
                  onClick={() => start(guide)}
                  aria-label={(exists ? 'Recalculate price for ' : 'Use recipe for ') + guide.item}
                >
                  <ItemIcon id={item?.id ?? 0} size={36} />
                  <span>
                    <b>{guide.item}</b>
                    <small>
                      {exists
                        ? 'Saved price · Recalculate'
                        : guide.units + ' → ' + (guide.outputUnits ?? 1) + ' ' + guide.output}
                    </small>
                  </span>
                  {exists ? <Pencil size={15} /> : <ArrowRight size={15} />}
                </Button>
              )
            })}
            <div className="gr-price-note gr-caption">
              <div className="row">
                <Calculator size={15} />
                PC NA/EU conversion guides
              </div>
              {group === 'lightstones' ? (
                <Reference citation={250}>Artifacts & lightstones</Reference>
              ) : (
                <>
                  <Reference citation={160}>Slumbering Origin Gear</Reference>
                  {' · '}
                  <Reference citation={348}>Eternal Winter</Reference>
                </>
              )}
            </div>
          </aside>
        </div>
      </div>
      {edit && (
        <PriceEditor
          {...edit}
          extras={extras}
          region={region}
          market={market}
          loading={loading}
          close={() => setEdit(undefined)}
          onSave={submit}
        />
      )}
      <Modal
        open={!!remove}
        onOpenChange={(state) => !state && setRemove(undefined)}
        title="Delete custom price?"
        description={
          remove?.item + ' will use the normal price sources for new drops. Saved sessions will stay unchanged.'
        }
      >
        <div className="row">
          <Button onClick={() => setRemove(undefined)}>Cancel</Button>
          <Button
            variant="danger"
            onClick={() => {
              if (!remove) return
              if (!rules.some((r) => r.key === remove.key && r.updatedAt === remove.updatedAt)) {
                toast.error('This price has already changed. Review it before deleting.')
                setRemove(undefined)
                return
              }
              if (save(rules.filter((r) => r.key !== remove.key))) {
                toast.success('Custom price removed.')
                setRemove(undefined)
              }
            }}
          >
            Delete price
          </Button>
        </div>
      </Modal>
    </>
  )
}
