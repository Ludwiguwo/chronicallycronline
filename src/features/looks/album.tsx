import { lazy, Suspense, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Box, Camera, Heart, Images, RotateCw, Shirt, Shuffle, Trash2 } from 'lucide-react'
import { Button, Empty, Input, PageTitle, Select, Tabs } from '@/components/ui'
import { classImage, classNames } from '@/lib/classes'
import { regions, useProfile, useRegion } from '@/lib/state'
import { CommunityActions, Confirm, CopyLink, lookKind, Publish, useBoard, useShared } from './sharing'
import { albumRoot, ImportLook, starterArt, starterPath, useCloset, usePhotos, wardrobeRoot } from './closet'
import { equipment, lookSchema, type Look } from './lookModel'
import { dateLabel, options } from './common'
import { ImportPreview, LookDetail, Swatches } from './gallery'
import { filterAlbum, localCards, publicCards, shuffled, starters, type Card } from './albumModel'
import { Cover } from './Cover'
import { AuthorHeader, AuthorLink, Discussion, Favorite, FavoritePages, useBookmarks } from './Community'
import { postPath, authorPath } from './communityModel'
import './album.css'

const Swapper = lazy(() => import('./Swapper'))
const tabs = [
  { value: 'most-popular', label: 'Popular' },
  { value: 'presets', label: 'All presets' },
  { value: 'randoms', label: 'Random' },
  { value: 'favorites', label: 'Favorites' },
  { value: 'mine', label: 'My looks' },
  { value: 'preset-swapper', label: 'Preset swapper' },
]
const classes = options([...classNames].sort(), 'All classes')
const randomSeed = () => Math.floor(Math.random() * 4294967296)
const detailsPath = (card: Card) => (card.entry ? postPath(lookKind, card.entry.id) : albumRoot + '/preset/' + card.id)
const origin = (card: Card) =>
  card.entry ? (
    <>
      <AuthorLink kind={lookKind} entry={card.entry} /> · {card.entry.region} · {dateLabel(card.entry.createdAt)}
    </>
  ) : card.record ? (
    'My looks · ' + dateLabel(card.record.updated)
  ) : (
    'Original design · Class collection'
  )
const photoNotice = 'Photos are included. Only publish images you own.'

function PreviewCard({
  card,
  index,
  ranked,
  active,
  toggle,
  from,
}: {
  card: Card
  index: number
  ranked: boolean
  active: boolean
  toggle: () => void
  from: string
}) {
  const localPhotos = usePhotos(card.record?.id)
  const { data, entry, starter } = card
  const photos = card.record ? localPhotos : data.photos
  const image = photos[0] || (starter ? starterArt(data.character) : null)
  return (
    <article className="panel lk-tile">
      <Link to={detailsPath(card)} state={{ from }} aria-label={data.title + ' · ' + data.character}>
        <div className="lk-cover">
          {image ? <img alt="" src={image} loading={index < 6 ? 'eager' : 'lazy'} /> : <Cover look={data} />}
          {ranked && <b className="lk-place">{index + 1}</b>}
          <span className="lk-media-mark">
            {photos.length ? (
              <>
                <Camera />
                {photos.length}
              </>
            ) : (
              <>
                <Box />
                3D
              </>
            )}
          </span>
        </div>
        <div className="lk-tile-info">
          <div className="row lk-between">
            <h3 title={data.title}>{data.title}</h3>
            {entry && (
              <span className="lk-hearts">
                <Heart size={14} fill={entry.liked ? 'currentColor' : 'none'} />
                {entry.likes}
              </span>
            )}
          </div>
          <div className="row lk-between">
            <div className="row lk-tile-class">
              <img src={classImage(data.character)} alt="" className="lk-avatar" loading="lazy" />
              {data.character}
            </div>
            <Swatches look={data} />
          </div>
        </div>
      </Link>
      {entry && (
        <div className="lk-tile-author muted">
          <AuthorLink kind={lookKind} entry={entry} /> · {entry.region}
        </div>
      )}
      <Favorite active={active} icon toggle={toggle} title={data.title} />
    </article>
  )
}

export default function Album() {
  const { pathname, state } = useLocation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [, part, id] = pathname.split('/').filter(Boolean)
  const tab = tabs.some((t) => t.value === part) ? part : 'most-popular'
  const popular = tab === 'most-popular',
    favoriteOnly = tab === 'favorites',
    mine = tab === 'mine',
    random = tab === 'randoms'
  const transfer = tab === 'preset-swapper'
  const [file, preview] = useState<Look>()
  const bookmarks = useBookmarks(lookKind)
  const { marks, toggle } = bookmarks
  const authorView = part === 'author'
  const profile = useProfile()
  const defaultRegion = useRegion()
  const detail = part === 'preset'
  const [query, search] = useState('')
  const [character, choose] = useState(
    classNames.find((c) => starterPath(c) === starterPath(params.get('class') ?? '')) || '',
  )
  const [region, selectRegion] = useState<string>()
  const [days, when] = useState('0')
  const [piece, setPiece] = useState('')
  const [seed, resample] = useState(randomSeed)
  const { records, save, remove } = useCloset()
  const owned = localCards(records)
  const shareId = params.get('share')
  const shared = useShared(shareId, lookKind, lookSchema)
  const publishedId = detail && id?.startsWith('post-') ? id.slice(5) : undefined
  const needsCommunity = !shareId && !mine && !transfer && (!detail || publishedId !== undefined)
  const queryBoard = detail
    ? { id: publishedId }
    : authorView
      ? { userId: id || '' }
      : favoriteOnly
        ? { ids: bookmarks.ids }
        : { region: region ?? defaultRegion }
  const board = useBoard(lookKind, lookSchema, queryBoard, needsCommunity)
  const community = publicCards(board.entries)
  const all = [...owned, ...starters, ...community]
  const selected = shareId ? undefined : all.find((c) => c.id === id)
  const savedPhotos = usePhotos(selected?.record?.id)
  const store = (look: Look) => {
    if (save(look)) {
      preview(undefined)
      clear()
      navigate(albumRoot + '/mine')
    }
  }
  function clear() {
    search('')
    choose('')
    selectRegion(undefined)
    when('0')
    setPiece('')
  }
  const from =
    typeof state?.from === 'string' &&
    (tabs.some((t) => state.from === t.value) || /^author\/[\w-]{1,100}$/.test(state.from))
      ? state.from
      : 'presets'
  const back = (
    <div>
      <Button variant="ghost" size="sm" asChild>
        <Link to={albumRoot + '/' + from}>
          <ArrowLeft />
          Beauty album
        </Link>
      </Button>
    </div>
  )
  if (shareId || part === 'preset') {
    if ((shareId && !shared) || (!shareId && !selected && board.loading)) return <p role="status">Loading preset…</p>
    const look = shareId ? shared?.data : selected?.record ? { ...selected.data, photos: savedPhotos } : selected?.data
    if (!look)
      return (
        <div className="stack lk-page">
          {back}
          <Empty
            title="Preset unavailable"
            description={
              shared?.error ||
              board.error ||
              'This look was removed, is unavailable on this profile or has an unsupported format.'
            }
          />
        </div>
      )
    return (
      <div className="stack lk-page">
        {back}
        <PageTitle title={look.title} description={shareId ? 'Shared preset · Preview only' : 'Beauty album'} />
        <LookDetail
          look={look}
          starter={selected?.starter}
          editId={selected?.record?.id}
          save={store}
          subtitle={selected ? origin(selected) : 'A public copy. Your saved looks are unchanged.'}
          actions={
            selected && (
              <>
                <Favorite active={marks.has(selected.id)} toggle={() => toggle(selected.id)} title={look.title} />
                {(selected.entry || selected.starter) && (
                  <CopyLink
                    path={detailsPath(selected)}
                    label={selected.starter ? 'Copy preset link' : 'Copy post link'}
                  />
                )}
                {selected.entry && (
                  <CommunityActions
                    kind={lookKind}
                    entry={selected.entry}
                    liked={board.liked}
                    removed={() => {
                      if (marks.has(selected.id)) toggle(selected.id)
                      board.refresh()
                      navigate(albumRoot + '/' + from)
                    }}
                  />
                )}
                {selected.record && (
                  <>
                    <Publish
                      kind={lookKind}
                      data={look}
                      details={look.photos.length ? photoNotice : ''}
                      onSuccess={(id) => {
                        board.refresh()
                        clear()
                        navigate(postPath(lookKind, id), { state: { from: 'mine' } })
                      }}
                    />
                    <Confirm
                      danger
                      small
                      title="Delete from My looks?"
                      description="This removes the look and its photos from your personal collection. Published copies and share links remain available."
                      action="Delete"
                      onConfirm={() => {
                        remove(selected.record!.id)
                        if (marks.has(selected.id)) toggle(selected.id)
                        navigate(albumRoot + '/mine')
                      }}
                    >
                      <Trash2 />
                      Delete
                    </Confirm>
                  </>
                )}
              </>
            )
          }
        />
        {selected?.entry && <Discussion kind={lookKind} post={selected.entry} />}
      </div>
    )
  }
  const filters = { character, query, piece, days: mine || favoriteOnly ? 0 : Number(days) }
  const originals = authorView ? [] : filterAlbum(starters, filters)
  const published = filterAlbum(community, filters)
  if (popular && !authorView)
    published.sort((a, b) => b.entry!.likes - a.entry!.likes || b.entry!.createdAt - a.entry!.createdAt)
  const single = authorView
    ? published
    : mine
      ? filterAlbum(owned, filters)
      : favoriteOnly
        ? filterAlbum(
            bookmarks.visible.flatMap((key) => all.find((c) => c.id === key) ?? []),
            filters,
          )
        : random
          ? shuffled([...published, ...originals], seed)
          : null
  const count = single?.length ?? originals.length + published.length
  const grid = (cards: Card[], ranked = false) => (
    <div className="lk-tiles">
      {cards.map((card, i) => (
        <PreviewCard
          key={card.id}
          index={i}
          ranked={ranked}
          card={card}
          active={marks.has(card.id)}
          toggle={() => toggle(card.id)}
          from={authorView ? 'author/' + id : tab}
        />
      ))}
    </div>
  )
  return (
    <div className="stack lk-page">
      <PageTitle
        title="Beauty album"
        description="Browse player looks and original 3D designs. Save a favorite or try it in the dressing room."
        actions={
          <>
            {profile && (!authorView || id !== profile.id) && (
              <Button asChild size="sm">
                <Link to={authorPath(lookKind, profile.id)}>My public looks</Link>
              </Button>
            )}
            {!transfer && <ImportLook onRead={preview} />}
            <Button asChild variant="primary">
              <Link to={wardrobeRoot}>
                <Shirt />
                Dressing room
              </Link>
            </Button>
          </>
        }
      />
      {authorView ? (
        <AuthorHeader id={id || ''} kind={lookKind} loading={board.loading} entries={board.entries} />
      ) : (
        <Tabs
          value={tab}
          options={tabs}
          onChange={(v) => {
            clear()
            navigate(albumRoot + '/' + v)
          }}
          aria-label="Album collections"
        />
      )}
      {favoriteOnly && (
        <FavoritePages bookmarks={bookmarks} available={all.map((c) => c.id)} ready={!board.loading && !board.error} />
      )}
      {transfer ? (
        <Suspense fallback={<p role="status">Loading 3D preview…</p>}>
          <Swapper cards={[...owned, ...starters]} save={store} incoming={state?.donor} />
        </Suspense>
      ) : (
        <>
          <div className="row lk-tools lk-album-tools">
            <Input
              type="search"
              aria-label="Search looks"
              placeholder="Look, class, armor or creator"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <Select value={character} options={classes} onChange={choose} aria-label="Class" />
            <Select
              value={piece}
              options={options(equipment.weapon, 'All weapons')}
              onChange={setPiece}
              aria-label="Weapon"
            />
            {!mine && !favoriteOnly && (
              <>
                {!authorView && (
                  <Select
                    value={region ?? defaultRegion}
                    options={options(regions, 'All regions')}
                    onChange={selectRegion}
                    aria-label="Community region"
                  />
                )}
                <Select
                  value={days}
                  options={[
                    { value: '0', label: 'Any time' },
                    { value: '30', label: '30 days' },
                    { value: '90', label: '90 days' },
                    { value: '365', label: '1 year' },
                  ]}
                  onChange={when}
                  aria-label="Published within"
                />
              </>
            )}
            {random ? (
              <Button onClick={() => resample(randomSeed())}>
                <Shuffle />
                Shuffle
              </Button>
            ) : (
              needsCommunity && (
                <Button
                  size="icon"
                  aria-label="Refresh album"
                  title="Refresh"
                  onClick={board.refresh}
                  loading={board.loading}
                >
                  <RotateCw />
                </Button>
              )
            )}
          </div>
          {board.error && (
            <div className="panel lk-pad row lk-between" role="status">
              <span>Community unavailable. {board.error}</span>
              <Button size="sm" onClick={board.refresh}>
                Retry
              </Button>
            </div>
          )}
          {single ? (
            <>
              {!!single.length && (
                <div className="row lk-between">
                  <h2>
                    {authorView ? 'Published looks' : mine ? 'My looks' : favoriteOnly ? 'Favorites' : 'Random picks'}
                  </h2>
                  <span className="muted">{single.length} looks</span>
                </div>
              )}
              {grid(single)}
            </>
          ) : (
            <>
              {!!published.length && (
                <>
                  <div className="row lk-between">
                    <h2>{popular ? 'Most liked' : 'Latest from players'}</h2>
                    <span className="muted">Community · {published.length}</span>
                  </div>
                  {grid(published, popular)}
                </>
              )}
              {!!originals.length && (
                <>
                  <div className="row lk-between">
                    <h2>Class collection</h2>
                    <span className="muted lk-caption">
                      {board.loading
                        ? 'Checking for player looks…'
                        : !published.length && !board.error
                          ? 'No player posts match. '
                          : ''}
                      Original presets · {originals.length}
                    </span>
                  </div>
                  {grid(originals)}
                </>
              )}
            </>
          )}
          {!count && !board.loading && !board.error && (
            <Empty
              className="panel"
              title={
                authorView && !board.entries.length
                  ? 'No public looks from this creator'
                  : mine && !owned.length
                    ? 'Save your first look'
                    : favoriteOnly && !bookmarks.total
                      ? 'No favorites yet'
                      : 'No looks match'
              }
              description={
                authorView && !board.entries.length
                  ? 'Try their tier lists or browse all creators.'
                  : mine && !owned.length
                    ? 'Import a companion preset or build a look in the dressing room.'
                    : favoriteOnly && !bookmarks.total
                      ? 'Use the bookmark on any look to find it here.'
                      : 'Try another search. The community view covers the latest 100 posts.'
              }
            >
              {authorView && !board.entries.length ? (
                <Button asChild>
                  <Link to={albumRoot + '/presets'}>Browse all looks</Link>
                </Button>
              ) : mine && !owned.length ? (
                <Button asChild>
                  <Link to={wardrobeRoot}>
                    <Shirt />
                    Create a look
                  </Link>
                </Button>
              ) : favoriteOnly && !bookmarks.total ? (
                <Button asChild>
                  <Link to={albumRoot + '/presets'}>
                    <Images />
                    Browse presets
                  </Link>
                </Button>
              ) : (
                <Button onClick={clear}>Clear filters</Button>
              )}
            </Empty>
          )}
          <p className="muted lk-caption">
            {authorView
              ? 'Only this creator’s published looks appear here.'
              : favoriteOnly
                ? 'Favorites are private to this profile.'
                : mine
                  ? 'Personal presets are private until you choose Publish or Share.'
                  : 'Region and time filters apply to community posts. The class collection contains original mannequin designs.'}{' '}
            JSON presets are for this companion only.
          </p>
        </>
      )}
      {file && <ImportPreview look={file} close={() => preview(undefined)} save={store} />}
    </div>
  )
}
