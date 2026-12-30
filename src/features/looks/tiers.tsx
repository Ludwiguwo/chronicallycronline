import { useState } from 'react'
import TierDirectory from '@/features/grind/tracker/TierDirectory'
import { collection } from '@/features/grind/tracker/tierPicks'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  ListRestart,
  MapPin,
  Pencil,
  Plus,
  Redo2,
  RotateCw,
  Save,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react'
import { Button, Empty, Input, Modal, PageTitle, Select, Tabs } from '@/components/ui'
import { classImage } from '@/lib/classes'
import { regions, useProfile, useRegion, useSaved } from '@/lib/state'
import { dateLabel, download, fileName, newId, options } from './common'
import { useEditHistory } from './history'
import { CommunityActions, Confirm, CopyLink, Share, tierKind, useBoard, useShared, type Entry } from './sharing'
import {
  blankList,
  catalog,
  categories,
  classOf,
  convertMode,
  filterBoard,
  ranked,
  roster,
  matchesRanking,
  rankingZones,
  withCategory,
  tierSchema,
  tierTitle,
  type TierList,
} from './tierModel'
import { AuthorHeader, AuthorLink, Discussion, Favorite, FavoritePages, useBookmarks } from './Community'
import { CreatorLinks, TierPublication } from './CreatorLinks'
import { publishedTierSchema } from './creatorModel'
import { postPath, authorPath } from './communityModel'
import { ClassChange } from './ClassChange'
import { ListCard, PublicTierCard } from './TierCard'
import { useTierDrafts } from './tierDrafts'
import { grindPath, grindRankings, grindReturnPath, tierPath, tierReturnPath, tierScope } from './tierPaths'
import { Portrait, RankBoard } from './RankBoard'
import './tiers.css'

const root = '/tier-list'
const mine = root + '/mine'

function ExportTier({ list }: { list: TierList }) {
  const [busy, working] = useState(false)
  const image = async () => {
    working(true)
    try {
      const { tierImage } = await import('./tierImage')
      download(await tierImage(list), fileName(tierTitle(list)) + '.png')
    } catch {
      toast.error('Could not render this list. You can still export the JSON file.')
    } finally {
      working(false)
    }
  }
  return (
    <>
      <Button size="sm" disabled={!ranked(list).length} loading={busy} onClick={image}>
        <ImageIcon />
        PNG
      </Button>
      <Button
        size="sm"
        onClick={() =>
          download(
            new Blob([JSON.stringify(list, null, 2)], { type: 'application/json' }),
            fileName(tierTitle(list)) + '.tiers.json',
          )
        }
      >
        <Download />
        JSON
      </Button>
    </>
  )
}
function Back({ to = root }: { to?: string }) {
  return (
    <div>
      <Button variant="ghost" size="sm" asChild>
        <Link to={to}>
          <ArrowLeft />
          {to.startsWith(grindRankings)
            ? 'Grind tiers'
            : to === mine
              ? 'My lists'
              : to.includes('/author/')
                ? 'Creator’s lists'
                : to.endsWith('/favorites')
                  ? 'Favorites'
                  : 'All tier lists'}
        </Link>
      </Button>
    </div>
  )
}
function Density({ compact, set }: { compact: boolean; set: (v: boolean) => void }) {
  return (
    <Tabs
      value={compact ? 'compact' : 'full'}
      options={[
        { value: 'full', label: 'Portraits' },
        { value: 'compact', label: 'Compact' },
      ]}
      onChange={(v) => set(v === 'compact')}
      aria-label="Card size"
    />
  )
}

function ReadList({
  list,
  entry,
  actions,
  onCopy,
  back = root,
  onBack,
}: {
  list: TierList
  entry?: Entry<TierList>
  actions?: React.ReactNode
  onCopy: () => void
  back?: string
  onBack?: () => void
}) {
  const [compact, set] = useState(false)
  const [selected, select] = useState('')
  let rank = 0
  return (
    <div className="stack lk-page">
      {onBack ? (
        <div>
          <Button size="sm" variant="ghost" onClick={onBack}>
            <ArrowLeft />
            Cancel import
          </Button>
        </div>
      ) : (
        <Back to={back} />
      )}
      <PageTitle
        title={tierTitle(list)}
        description={
          entry ? (
            <>
              <AuthorLink kind={tierKind} entry={entry} /> · {entry.region} · {dateLabel(entry.createdAt)}
            </>
          ) : (
            'Preview only. Save a separate copy to make changes.'
          )
        }
        actions={
          <>
            {actions}
            <Share kind={tierKind} data={list} />
            <Button variant="primary" onClick={onCopy}>
              <Copy />
              Save a copy
            </Button>
          </>
        }
      />
      <div className="row lk-between">
        <div className="row">
          <span className="lk-mini">{list.category}</span>
          {list.category === 'PvE' && (list.grindSpot || !back.startsWith(grindRankings)) && (
            <Button asChild size="sm" variant="ghost">
              <Link to={grindPath(list.grindSpot)}>
                <MapPin />
                {list.grindSpot || 'Grind tiers'}
              </Link>
            </Button>
          )}
          <span className="muted">
            {ranked(list).length} of {roster(list).length} ranked
          </span>
        </div>
        <div className="row">
          <ExportTier list={list} />
          <Density compact={compact} set={set} />
        </div>
      </div>
      {entry && <CreatorLinks ranking={entry.data} />}
      {list.about && <div className="panel lk-pad lk-preserve">{list.about}</div>}
      <div className={compact ? 'lk-compact stack' : 'stack'}>
        {list.rows.map((r) => (
          <section className="panel lk-read-tier" key={r.id}>
            <div className="row">
              <h3 style={{ color: r.color }}>{r.label}</h3>
              <span className="muted">{r.slots.length}</span>
            </div>
            {r.description && <p className="muted">{r.description}</p>}
            <div className="lk-lane">
              {r.slots.map((id) => (
                <Button
                  variant="ghost"
                  className="lk-card"
                  key={id}
                  onClick={() => select(id)}
                  title={list.notes[id] || id}
                  aria-label={'#' + (rank + 1) + ' ' + id}
                >
                  <Portrait id={id} rank={++rank} withNote={!!list.notes[id]} />
                </Button>
              ))}
              {!r.slots.length && <span className="muted">No classes here</span>}
            </div>
          </section>
        ))}
      </div>
      {entry && <Discussion kind={tierKind} post={entry} />}
      {selected && (
        <Modal
          open
          title={selected}
          onOpenChange={(v) => {
            if (!v) select('')
          }}
          description={list.notes[selected] || 'No note on this placement.'}
        >
          <ClassChange name={classOf(selected)} />
          <div className="row lk-end">
            <Button asChild>
              <Link to={'/beauty-album/presets?class=' + classOf(selected).toLowerCase().replaceAll(' ', '-')}>
                Beauty album <ArrowUpRight />
              </Link>
            </Button>
            <Button asChild>
              <Link to={'/dressing-room/create?class=' + encodeURIComponent(classOf(selected))}>
                Dressing room <ArrowUpRight />
              </Link>
            </Button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function TierEditor({
  initial,
  save,
  published,
  fromGrind,
}: {
  initial: TierList
  save: (list: TierList, newKey: string) => boolean
  published: (id: string, list: TierList) => void
  fromGrind?: string
}) {
  const [fresh] = useState(newId)
  const [compact, set] = useSaved('looks:tier-compact', false)
  const [details, show] = useState(false)
  const profile = useProfile()
  const navigate = useNavigate()
  const { present: list, edit, undo, redo, canRedo, canUndo } = useEditHistory(initial, (list) => save(list, fresh))
  const count = ranked(list).length
  const canPublish = !!list.title.trim() && !!count
  return (
    <div className="stack lk-page">
      <Back to={fromGrind ?? mine} />
      <PageTitle
        title="Tier list editor"
        description="Edits save automatically to My lists. Add a title and rank a class to publish."
        actions={
          <>
            <Share kind={tierKind} data={list} />
            <TierPublication
              key={profile?.id}
              list={list}
              disabled={!canPublish}
              published={(id) => published(id, list)}
            />
            <Button
              onClick={() => {
                if (save(list, fresh)) {
                  toast.success('Tier list saved')
                  navigate(fromGrind && list.category === 'PvE' ? grindPath(list.grindSpot, true) : mine)
                }
              }}
            >
              <Save />
              Save & close
            </Button>
          </>
        }
      />
      <div className="panel lk-pad stack">
        <div className="lk-tier-meta">
          <Input
            aria-label="List title"
            placeholder="Give your list a title"
            value={list.title}
            maxLength={100}
            onChange={(e) => edit({ ...list, title: e.target.value }, 'title')}
          />
          <Select
            value={list.category}
            aria-label="Category"
            onChange={(v) => edit(withCategory(list, v as TierList['category'], list.grindSpot))}
            options={options(categories)}
          />
          <Confirm
            title={list.mode === 'specs' ? 'Combine specializations?' : 'Split by specialization?'}
            action="Convert"
            onConfirm={() => edit(convertMode(list))}
            description={
              list.mode === 'specs'
                ? 'Each class keeps its highest position and the note for that placement. Undo restores separate cards.'
                : 'Each class splits into its available specializations with the same placement and note.'
            }
          >
            {list.mode === 'specs' ? 'Rank whole classes' : 'Rank specializations'}
          </Confirm>
          <Button onClick={() => show(true)}>
            <Pencil />
            {list.about ? 'Edit notes' : 'Add notes'}
          </Button>
        </div>
        <div className="row lk-between">
          <div className="row">
            <span className="lk-mini">{list.mode === 'specs' ? 'Specializations' : 'Classes'}</span>
            <strong>
              {count} / {roster(list).length} ranked
            </strong>
            {list.category === 'PvE' && (
              <Select
                className="lk-zone-select"
                aria-label="Monster zone for this ranking"
                value={list.grindSpot ?? ''}
                options={options(rankingZones, 'No zone tag')}
                onChange={(zone) => edit(withCategory(list, 'PvE', zone))}
              />
            )}
            <Density compact={compact} set={set} />
          </div>
          <div className="row">
            <Button size="icon" disabled={!canUndo} aria-label="Undo" title="Undo" onClick={undo}>
              <Undo2 />
            </Button>
            <Button size="icon" disabled={!canRedo} aria-label="Redo" title="Redo" onClick={redo}>
              <Redo2 />
            </Button>
            <ExportTier list={list} />
            <Confirm
              small
              disabled={!count}
              title="Return every class to unranked?"
              action="Reset placements"
              description="Keep your tiers and class notes. You can undo this change."
              onConfirm={() => edit({ ...list, rows: list.rows.map((r) => ({ ...r, slots: [] })) })}
            >
              <ListRestart />
              Reset
            </Confirm>
          </div>
        </div>
      </div>
      <RankBoard key={list.mode} list={list} compact={compact} onChange={edit} />
      <Modal
        open={details}
        onOpenChange={show}
        title="About this list"
        description="Explain the activity, gear, or criteria behind your ranking."
      >
        <div className="stack">
          <textarea
            className="ui-input lk-area"
            rows={8}
            value={list.about}
            aria-label="About this list"
            maxLength={2400}
            onChange={(e) => edit({ ...list, about: e.target.value }, 'about')}
          />
          <div className="row lk-between">
            <span className="muted">{list.about.length} / 2400</span>
            <Button variant="primary" onClick={() => show(false)}>
              <Check />
              Done
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

function FirstList({ create, initial }: { create: (list: TierList) => void; initial: TierList['category'] | '' }) {
  const [category, set] = useState<TierList['category']>(initial || 'PvE')
  return (
    <div className="panel lk-pad stack">
      <div className="row lk-between">
        <h2>Start a ranking</h2>
        <Tabs
          aria-label="New list category"
          options={options(categories)}
          value={category}
          onChange={(v) => set(v as typeof category)}
        />
      </div>
      <p className="muted">Pick your first S-tier class or start with an empty board.</p>
      <div className="lk-first">
        {catalog.map((name) => (
          <Button
            className="lk-first-pick"
            key={name}
            onClick={() => {
              const list = blankList('classes', category)
              list.rows[0].slots = [name]
              create(list)
            }}
            variant="ghost"
            title={'Start with ' + name}
            aria-label={'Rank ' + name + ' first'}
          >
            <img src={classImage(name)} alt="" />
            <span>{name}</span>
          </Button>
        ))}
      </div>
      <div className="row">
        <Button variant="primary" onClick={() => create(blankList('specs', category))}>
          <Plus />
          Rank specializations
        </Button>
        <Button onClick={() => create(blankList('classes', category))}>Rank classes</Button>
      </div>
    </div>
  )
}

export default function TierLists() {
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const slug = pathname.split('/')[2]
  const picked = slug && collection.find(item => item.slug === slug)
  const directory = !slug && !['view','spot','class','share'].some(k=>params.has(k))
    && !categories.includes(params.get('category') as typeof categories[number])
  if (directory || picked) return <TierDirectory key={slug} slug={slug} />
  return <CommunityTiers />
}

function CommunityTiers() {
  const { pathname, state } = useLocation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [, , section, id] = pathname.split('/')
  const local = section === 'mine'
  const favoriteOnly = section === 'favorites'
  const authorView = section === 'author'
  const profile = useProfile()
  const bookmarks = useBookmarks(tierKind)
  const { marks, toggle } = bookmarks
  const fromGrind = grindReturnPath(state?.from)
  const origin = fromGrind ? { from: fromGrind } : null
  const back = tierReturnPath(state?.from)
  const editId = section === 'edit' ? id : ''
  const shareId = params.get('share')
  const share = useShared(shareId, tierKind, tierSchema)
  const { lists, save, store } = useTierDrafts()
  const record = lists.find((l) => l.id === editId)
  const [file, preview] = useState<TierList>()
  const [query, search] = useState('')
  const { category, spot } = tierScope(params)
  function setScope(next: string, zone = '') {
    const updated = new URLSearchParams(params)
    if (next) updated.set('category', next)
    else updated.delete('category')
    if (zone && next === 'PvE') updated.set('spot', zone)
    else updated.delete('spot')
    if (!updated.size) updated.set('view','community')
    setParams(updated, { replace: true, preventScrollReset: true, state: origin })
  }
  const [sort, setSort] = useState('Popular')
  const [top, setTop] = useState('')
  const [included, setIncluded] = useState(
    catalog.find(
      (c) => c.toLowerCase().replaceAll(' ', '-') === params.get('class')?.toLowerCase().replaceAll(' ', '-'),
    ) ?? '',
  )
  const [days, setDays] = useState('0')
  const region = useRegion()
  const [filterRegion, setRegion] = useState<string>()
  const selectedRegion = filterRegion ?? region
  const creating = section === 'create'
  const community =
    section === 'view'
      ? id || ''
      : section && !local && !favoriteOnly && !authorView && !creating && !editId
        ? section
        : ''
  const detail = section === 'view' || !!community
  const queryBoard = detail
    ? { id: community }
    : authorView
      ? { userId: id || '' }
      : favoriteOnly
        ? { ids: bookmarks.ids }
        : { region: selectedRegion }
  const board = useBoard(tierKind, publishedTierSchema, queryBoard, !local && !creating && !editId && !shareId)
  const current = board.entries.find((e) => e.id === community)
  const filters = { query, category, spot, top, included, days: Number(days), sort }
  const filtered = filterBoard(board.entries, filters)
  function create(list: TierList) {
    const key = newId()
    if (save(list, key)) {
      preview(undefined)
      navigate(root + '/edit/' + key, { state: origin })
    }
  }
  function unavailable(message: string) {
    return (
      <div className="stack lk-page">
        <Back to={back} />
        <Empty title="List unavailable" description={message} />
      </div>
    )
  }
  if (file) return <ReadList list={file} onCopy={() => create(file)} onBack={() => preview(undefined)} />
  if (shareId) {
    if (!share) return <p role="status">Loading shared list…</p>
    if (!share.data) return unavailable(share.error || 'Invalid share link.')
    return <ReadList list={share.data} onCopy={() => create(share.data!)} />
  }
  if (creating || editId) {
    if (editId && !record) return unavailable('This local list is missing from the current profile.')
    return (
      <TierEditor
        key={editId || 'create'}
        initial={record?.list ?? withCategory(blankList(), category || 'PvE', spot)}
        fromGrind={fromGrind}
        save={(list, fresh) => save(list, editId || fresh)}
        published={(id, list) => {
          setDays('0')
          search('')
          setTop('')
          setIncluded('')
          setRegion(region)
          setSort('Newest')
          board.refresh()
          navigate(postPath(tierKind, id), {
            state: fromGrind && list.category === 'PvE' ? { from: grindPath(list.grindSpot) } : null,
          })
        }}
      />
    )
  }
  if (detail) {
    if (board.loading) return <p role="status">Loading tier list…</p>
    if (!current) return unavailable(board.error || 'This ranking was removed or has an unsupported format.')
    const list = tierSchema.parse(current.data)
    return (
      <ReadList
        list={list}
        entry={current}
        back={back}
        onCopy={() => create(list)}
        actions={
          <>
            <Favorite
              active={marks.has('tier-' + current.id)}
              toggle={() => toggle('tier-' + current.id)}
              title={tierTitle(current.data)}
            />
            <CopyLink path={postPath(tierKind, current.id)} />
            <CommunityActions
              kind={tierKind}
              entry={current}
              liked={board.liked}
              removed={() => {
                if (marks.has('tier-' + current.id)) toggle('tier-' + current.id)
                board.refresh()
                navigate(back)
              }}
            />
          </>
        }
      />
    )
  }
  const own = lists.filter((record) => matchesRanking(record.list, filters))
  const readFile = async (file: File) => {
    try {
      if (file.size > 450 * 1024) throw new Error()
      preview(tierSchema.parse(JSON.parse(await file.text())))
    } catch {
      toast.error('Choose an exported tier list JSON file under 450 KB.')
    }
  }
  const clear = () => {
    setTop('')
    setIncluded('')
    search('')
    setDays('0')
  }
  const clearFilters = () => {
    clear()
    setParams({view:'community'}, { replace: true, preventScrollReset: true, state: origin })
  }
  return (
    <div className="stack lk-page">
      <PageTitle
        title="Class tier lists"
        description="Browse player rankings or place classes and specializations on your own board."
        actions={
          <>
            {fromGrind && (
              <Button asChild size="sm" variant="ghost">
                <Link to={fromGrind}>
                  <ArrowLeft /> Grind tiers
                </Link>
              </Button>
            )}
            {profile && (!authorView || id !== profile.id) && (
              <Button asChild size="sm">
                <Link to={authorPath(tierKind, profile.id)}>My public lists</Link>
              </Button>
            )}
            <Button asChild>
              <label className="lk-upload">
                <Upload />
                Import
                <input
                  type="file"
                  className="sr-only"
                  aria-label="Import tier list"
                  accept=".json,application/json"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) void readFile(f)
                    e.target.value = ''
                  }}
                />
              </label>
            </Button>
            <Button variant="primary" asChild>
              <Link to={tierPath('/tier-list/create', category, spot)} state={origin}>
                <Plus />
                Create tier list
              </Link>
            </Button>
          </>
        }
      />
      {authorView ? (
        <AuthorHeader id={id || ''} kind={tierKind} loading={board.loading} entries={board.entries} />
      ) : (
        <div className="row lk-between">
          <Tabs
            value={local ? 'mine' : favoriteOnly ? 'favorites' : 'browse'}
            onChange={(v) => {
              clear()
              navigate(v === 'mine' ? mine : v === 'favorites' ? root + '/favorites' : root, { state: origin })
            }}
            options={[
              { value: 'browse', label: 'Community' },
              { value: 'favorites', label: 'Favorites' },
              { value: 'mine', label: 'My lists · ' + lists.length },
            ]}
          />
          {!local && (
            <Button size="sm" variant="ghost" onClick={board.refresh} loading={board.loading}>
              <RotateCw />
              Refresh
            </Button>
          )}
        </div>
      )}
      {favoriteOnly && (
        <FavoritePages
          bookmarks={bookmarks}
          available={board.entries.map((e) => 'tier-' + e.id)}
          ready={!board.loading && !board.error}
        />
      )}
      <div className="lk-tier-browse">
        <aside className="panel lk-pad stack">
          <Select
            label="Category"
            value={category}
            options={options(categories, 'All categories')}
            onChange={(v) => setScope(v)}
          />
          {(!category || category === 'PvE') && (
            <Select
              label="Monster zone"
              className="lk-zone-select"
              value={spot}
              options={options(rankingZones, 'All zones')}
              onChange={(zone) => setScope(zone ? 'PvE' : category, zone)}
            />
          )}
          <Select
            label="Class in any tier"
            value={included}
            options={options(catalog, 'Any class')}
            onChange={setIncluded}
          />
          <Select label="Class in top tier" value={top} options={options(catalog, 'Any class')} onChange={setTop} />
          {!local && (
            <>
              {!authorView && !favoriteOnly && (
                <Select
                  label="Region"
                  value={selectedRegion}
                  onChange={setRegion}
                  options={options(regions, 'All regions')}
                />
              )}
              <Select
                label="Published"
                value={days}
                onChange={setDays}
                options={[
                  { value: '0', label: 'Any time' },
                  { value: '30', label: 'Last 30 days' },
                  { value: '90', label: 'Last 90 days' },
                ]}
              />
            </>
          )}
          <Button size="sm" variant="ghost" onClick={clearFilters}>
            Clear filters
          </Button>
        </aside>
        <div className="stack">
          <div className="row lk-tools">
            <Input
              type="search"
              aria-label="Search rankings"
              placeholder={local ? 'Search titles' : 'Search titles or authors'}
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {!local && (
              <Select
                value={sort}
                aria-label="Sort lists"
                onChange={setSort}
                options={options(['Popular', 'Newest'])}
              />
            )}
          </div>
          {local ? (
            own.map(({ id, list, updated }, i) => (
              <ListCard
                key={id}
                list={list}
                to={root + '/edit/' + id}
                from={fromGrind}
                subtitle={dateLabel(updated)}
                index={i}
                actions={
                  <>
                    <Share small kind={tierKind} data={list} />
                    <Confirm
                      danger
                      small
                      title="Delete this list?"
                      description={tierTitle(list) + ' will be removed from My lists.'}
                      action="Delete"
                      onConfirm={() => store(lists.filter((l) => l.id !== id))}
                    >
                      <Trash2 />
                      Delete
                    </Confirm>
                  </>
                }
              />
            ))
          ) : board.loading ? (
            <p role="status">Loading rankings…</p>
          ) : board.error ? (
            <Empty className="panel" title="Community unavailable" description={board.error}>
              <Button onClick={board.refresh}>Retry</Button>
            </Empty>
          ) : (
            filtered.map((entry, i) => (
              <PublicTierCard
                key={entry.id}
                entry={entry}
                index={i}
                from={pathname === root ? tierPath(root, category, spot) : pathname}
                bookmarks={bookmarks}
              />
            ))
          )}
          {(authorView || favoriteOnly) && !board.entries.length && !board.loading && !board.error ? (
            <Empty
              title={
                authorView
                  ? 'No public tier lists from this creator'
                  : bookmarks.total
                    ? 'No available favorites on this page'
                    : 'No favorite rankings yet'
              }
              description={
                authorView
                  ? 'Try their Beauty album or browse all creators.'
                  : 'Bookmark a public tier list to find it here.'
              }
            >
              <Button asChild>
                <Link to={root}>Browse all lists</Link>
              </Button>
            </Empty>
          ) : !board.error && (local ? !lists.length : !board.loading && !board.entries.length) ? (
            <>
              {!board.error && (
                <p className="muted">
                  {local
                    ? 'No saved lists yet.'
                    : 'No published rankings in ' + (selectedRegion || 'the community') + ' yet.'}
                </p>
              )}
              <FirstList
                key={category}
                initial={category}
                create={(list) => create(withCategory(list, list.category, spot))}
              />
            </>
          ) : (
            !(local ? own : filtered).length &&
            !board.loading &&
            !board.error && (
              <Empty title="No matching rankings">
                <Button onClick={clearFilters}>Clear filters</Button>
              </Empty>
            )
          )}
        </div>
      </div>
    </div>
  )
}
