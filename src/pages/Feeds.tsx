import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import {
  ArrowUpRight,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Play,
  Plus,
  RefreshCw,
  ScrollText,
} from 'lucide-react'
import { toast } from 'sonner'
import { Auth } from '@/components/Auth'
import { BoardStatus, EntryActions } from '@/components/Community'
import { Events } from '@/components/EventCalendar'
import { FeedImage } from '@/components/FeedImage'
import { PublisherLanguage } from '@/components/PublisherLanguage'
import { publisherVideoLanguages } from '@/lib/publisher'
import { FilterInput } from '@/components/FilterInput'
import { Button, Check, Empty, Input, Modal, PageTitle, Select, Tabs } from '@/components/ui'
import { useFeed, type FeedItem } from '@/lib/feeds'
import { shortDate } from '@/lib/format'
import { copyText } from '@/lib/clipboard'
import { useAuth, useSaved } from '@/lib/state'
import { useCommunity, type Entry } from '@/lib/board'
import { languages, videoTopics, videoSchema, youtubeId } from '@/lib/contributions'
import { classNames } from '@/lib/classes'
import type { z } from 'zod'
import '@/styles/feeds.css'

const blank: string[] = []
const option = (value: string) => ({ value, label: value })
function Unavailable({ children, feed }: { children?: ReactNode; feed: ReturnType<typeof useFeed> }) {
  return feed.failed ? (
    <Empty title="The publisher feed is unavailable" description="Try again, or open the publisher’s site directly.">
      <div className="row">
        <Button onClick={feed.reload}>
          <RefreshCw size={15} />
          Retry
        </Button>
        {children}
      </div>
    </Empty>
  ) : (
    <div className="cc-loading" role="status">
      <span />
      <span />
      <div className="sr-only">Loading…</div>
    </div>
  )
}
function FeedCredit({ data }: { data: ReturnType<typeof useFeed> }) {
  if (!data.feed) return null
  const { source, stale, asOf } = data.feed
  return (
    <p className="cc-note fd-source">
      <a href={source} rel="noreferrer" target="_blank">
        Pearl Abyss NA/EU <ArrowUpRight size={13} />
      </a>
      <span>
        {' '}
        · {stale || data.failed ? 'Saved copy' : 'Retrieved'} {shortDate(asOf, true)} at{' '}
        {new Date(asOf).toISOString().slice(11, 16)} UTC
      </span>
    </p>
  )
}
function BookmarkButton({ saved, onClick, title }: { saved: boolean; onClick: () => void; title: string }) {
  const label = (saved ? 'Unsave ' : 'Save ') + title
  return (
    <button
      className="fd-bookmark"
      type="button"
      aria-pressed={saved}
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} />
    </button>
  )
}
function News() {
  const [params, change] = useSearchParams()
  const page = Math.min(250, Math.max(1, parseInt(params.get('page') || '1', 10) || 1))
  const data = useFeed('news', page)
  const [q, setQ] = useState('')
  const [type, setType] = useState('')
  const [saved, save] = useSaved<FeedItem[]>('news.saved', [])
  const [bookmarks, setBookmarks] = useState(false)
  const all = bookmarks ? saved : (data.feed?.items ?? [])
  const categories = [...new Set(all.map((item) => item.category))]
  const items = all.filter(
    (item) =>
      (!type || type === item.category) &&
      [item.title, item.summary, item.category].join(' ').toLowerCase().includes(q.trim().toLowerCase()),
  )
  const goTo = (n: number) => {
    change(n === 1 ? {} : { page: String(n) })
    window.scrollTo(0, 0)
  }
  const pages = data.feed?.pages ?? 1
  const pagination = (
    <div className="row fd-pagination">
      <Button size="icon" aria-label="Previous news page" onClick={() => goTo(page - 1)} disabled={page <= 1}>
        <ChevronLeft size={16} />
      </Button>
      <span>
        Page {page}
        {data.feed ? ' of ' + pages : ''}
      </span>
      <Button size="icon" aria-label="Next news page" disabled={page >= pages} onClick={() => goTo(page + 1)}>
        <ChevronRight size={16} />
      </Button>
    </div>
  )
  return (
    <>
      <PageTitle title="News" description="Official notices, GM notes, events and shop updates for PC NA/EU.">
        <PublisherLanguage
          onChange={() => {
            setType('')
            setQ('')
            goTo(1)
          }}
        />
        <Button asChild>
          <Link to="/patch-notes">
            <ScrollText size={16} />
            Patch notes
          </Link>
        </Button>
        <Button asChild>
          <a
            href={'https://www.naeu.playblackdesert.com/' + data.locale + '/News/Notice'}
            target="_blank"
            rel="noreferrer"
          >
            All announcements
            <ArrowUpRight size={16} />
          </a>
        </Button>
      </PageTitle>
      <div className="cc-toolbar">
        <div className="row">
          <FilterInput value={q} onChange={setQ} label={bookmarks ? 'Search saved news' : 'Search this page'} />
          <Select
            aria-label="News category"
            value={type}
            onChange={setType}
            options={[
              { label: 'All categories', value: '' },
              ...[...new Set([...categories, ...(type ? [type] : [])])].map(option),
            ]}
          />
          <Check
            checked={bookmarks}
            onChange={(v) => {
              setBookmarks(v)
              setType('')
            }}
            label={'Saved (' + saved.length + ')'}
          />
        </div>
        {!bookmarks && pagination}
      </div>
      {!bookmarks && !data.feed ? (
        <Unavailable feed={data} />
      ) : !items.length ? (
        <Empty title={bookmarks && !saved.length ? 'No saved news yet' : 'No matching news on this page'}>
          <Button
            onClick={() => {
              setQ('')
              setType('')
              setBookmarks(false)
              goTo(1)
            }}
          >
            Show latest news
          </Button>
        </Empty>
      ) : (
        <div className="fd-grid">
          {items.map((item, i) => {
            const active = saved.some((s) => s.url === item.url)
            return (
              <article className="fd-story panel" key={item.url}>
                <a href={item.url} target="_blank" rel="noreferrer">
                  <div className="fd-cover">
                    <FeedImage item={item} index={i} />
                  </div>
                  <div className="fd-details">
                    <div className="fd-meta">
                      <span>{item.category}</span>
                      <time dateTime={item.date}>{shortDate(item.date, true)}</time>
                    </div>
                    <h2>{item.title}</h2>
                    {item.summary && item.summary !== item.title && <p>{item.summary}</p>}
                  </div>
                </a>
                <BookmarkButton
                  title={item.title}
                  saved={active}
                  onClick={() => {
                    save(active ? saved.filter((s) => s.url !== item.url) : [item, ...saved].slice(0, 350))
                    toast.success(active ? 'Removed from saved news' : 'News saved')
                  }}
                />
              </article>
            )
          })}
        </div>
      )}
      {!bookmarks && (
        <div className="cc-page-links fd-bottom">
          <FeedCredit data={data} />
          {pagination}
        </div>
      )}
    </>
  )
}
type Video = z.infer<typeof videoSchema>
type VideoTile = { info: Video; author: string; item: FeedItem; post?: Entry<Video> }
const officialVideo = (item: FeedItem, language: Video['language']): VideoTile => {
  const genre = /trailer/i.test(item.title)
    ? 'Trailer'
    : /dev|commentary|developer/i.test(item.title)
      ? 'Developer Update'
      : /event|ball|festival/i.test(item.title)
        ? 'Events'
        : 'General'
  const character = classNames.find((name) => new RegExp('\\b' + name + '\\b', 'i').test(item.title)) ?? ''
  return {
    author: 'Black Desert',
    item,
    info: { id: youtubeId(item.url) ?? '', title: item.title, genre, character, language },
  }
}
const communityVideo = (post: Entry<Video>): VideoTile => ({
  info: post.data,
  author: post.author,
  post,
  item: {
    title: post.data.title,
    image: 'https://i.ytimg.com/vi/' + post.data.id + '/hqdefault.jpg',
    category: post.data.genre,
    date: new Date(post.createdAt).toISOString(),
    url: 'https://www.youtube.com/watch?v=' + post.data.id,
  },
})
const charOptions = [{ label: 'All classes', value: '' }, ...classNames.map(option)]
const submitDefault = { genre: 'Guide', character: '', language: 'English' }
function Videos() {
  const [params, change] = useSearchParams()
  const [saved, save] = useSaved('videos.saved', blank)
  const [q, setQ] = useState('')
  const [source, setSource] = useState('all')
  const [genre, setGenre] = useState('')
  const [language, setLanguage] = useState('')
  const [character, setCharacter] = useState('')
  const [draft, setDraft] = useState(submitDefault)
  const [error, setError] = useState('')
  const [login, setLogin] = useState(false)
  const [submit, setSubmit] = useState(false)
  const current = useFeed('videos')
  const earlier = useFeed('videos', 2)
  const board = useCommunity('videos', videoSchema)
  const videoMap = new Map<string, VideoTile>()
  const videos = [
    ...board.entries.map(communityVideo),
    ...[...(current.feed?.items ?? []), ...(earlier.feed?.items ?? [])].map((v) =>
      officialVideo(v, publisherVideoLanguages[current.locale]),
    ),
  ]
  for (const v of videos) if (v.info.id) videoMap.set(v.info.id, v)
  const all = Array.from(videoMap.values())
  const selected = videoMap.get(params.get('watch') ?? '')
  const visible = all.filter(({ info, author, post }) => {
    if (
      (source === 'official' && post) ||
      (source === 'community' && !post) ||
      (source === 'saved' && !saved.includes(info.id))
    )
      return false
    if (
      (genre && info.genre !== genre) ||
      (language && info.language !== language) ||
      (character && info.character !== character)
    )
      return false
    return [info.title, info.character, info.genre, author].join(' ').toLowerCase().includes(q.trim().toLowerCase())
  })
  function reset() {
    setSource('all')
    setGenre('')
    setLanguage('')
    setCharacter('')
    setQ('')
  }
  async function publish(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const id = youtubeId(String(form.get('url')))
    if (!id) {
      setError('Enter a YouTube video or Shorts link.')
      return
    }
    if (videoMap.has(id)) {
      setError('That video is already in the library.')
      return
    }
    const value = videoSchema.safeParse({ ...draft, id, title: String(form.get('title')) })
    if (!value.success) {
      setError('Give the video a title of 2 to 130 characters.')
      return
    }
    if (await board.publish(value.data)) {
      setSubmit(false)
      setDraft(submitDefault)
      reset()
      setSource('community')
      toast.success('Video link published')
    }
  }
  const toggle = (id: string) => save((list) => (list.includes(id) ? list.filter((v) => v !== id) : [...list, id]))
  return (
    <>
      <PageTitle title="Videos" description="Official trailers, developer commentary and player-submitted links.">
        <PublisherLanguage onChange={reset} />
        <Button
          variant="primary"
          onClick={() => {
            setError('')
            if (board.profile) setSubmit(true)
            else setLogin(true)
          }}
        >
          <Plus size={16} />
          Submit video
        </Button>
      </PageTitle>
      <div className="cc-toolbar fd-nav">
        <Tabs
          value={source}
          onChange={setSource}
          aria-label="Video source"
          options={[
            { label: 'All videos', value: 'all' },
            { label: 'Community', value: 'community' },
            { label: 'Official', value: 'official' },
            { label: 'Saved (' + saved.length + ')', value: 'saved' },
          ]}
        />
        <FilterInput label="Search videos or creators" value={q} onChange={setQ} />
      </div>
      <div className="cc-toolbar">
        <div className="row">
          <Select
            aria-label="Category"
            value={genre}
            onChange={setGenre}
            options={[{ label: 'All categories', value: '' }, ...videoTopics.map(option)]}
          />
          <Select aria-label="Class" value={character} onChange={setCharacter} options={charOptions} />
          <Select
            aria-label="Language"
            value={language}
            onChange={setLanguage}
            options={[{ label: 'All languages', value: '' }, ...languages.map(option)]}
          />
          {(genre || character || language || q) && (
            <Button size="sm" variant="ghost" onClick={reset}>
              Clear filters
            </Button>
          )}
        </div>
        <small className="muted">{visible.length} videos</small>
      </div>
      {source !== 'official' && <BoardStatus board={board} />}
      {visible.length ? (
        <div className="fd-grid fd-videos">
          {visible.map(({ item, info, post, author }, i) => (
            <article key={info.id} className="fd-video">
              <button type="button" aria-label={'View ' + info.title} onClick={() => change({ watch: info.id })}>
                <div className="fd-cover">
                  <FeedImage item={item} index={i} />
                  <small>{info.genre}</small>
                  <span>
                    <Play size={19} fill="currentColor" />
                  </span>
                </div>
                <h2>{info.title}</h2>
              </button>
              <BookmarkButton title={info.title} onClick={() => toggle(info.id)} saved={saved.includes(info.id)} />
              <div className="cc-form-row">
                <small>
                  {author}
                  {info.character ? ' · ' + info.character : ''}
                  {post ? ' · ' + info.language : ''}
                </small>
                {post && <EntryActions entry={post} board={board} />}
              </div>
            </article>
          ))}
        </div>
      ) : !current.feed && source !== 'community' ? (
        <Unavailable feed={current} />
      ) : (
        <Empty
          title={source === 'community' ? 'No matching player submissions' : 'No videos match your filters'}
          description={source === 'community' ? 'Share the first guide or add a favorite creator’s video.' : undefined}
        >
          <Button onClick={reset}>Show all videos</Button>
        </Empty>
      )}
      <div className="fd-bottom">
        <FeedCredit data={current} />
        {earlier.failed && (
          <Button variant="ghost" onClick={earlier.reload}>
            Retry older videos
          </Button>
        )}
      </div>
      {selected && (
        <Modal
          open
          onOpenChange={(v) => {
            if (!v) change({}, { replace: true })
          }}
          className="fd-watch"
          title={selected.info.title}
          description={
            selected.author +
            ' · ' +
            selected.info.genre +
            (selected.info.character ? ' · ' + selected.info.character : '')
          }
        >
          <a
            className="fd-cover"
            href={selected.item.url}
            target="_blank"
            rel="noreferrer"
            aria-label="Watch on YouTube"
          >
            <FeedImage item={selected.item} index={1} />
            <span>
              <Play size={21} fill="currentColor" />
            </span>
          </a>
          <div className="cc-form-row">
            <Button onClick={() => void copyText(location.href, 'Video link copied')}>
              <Copy size={15} />
              Copy link
            </Button>
            <Button asChild variant="primary">
              <a href={selected.item.url} target="_blank" rel="noreferrer">
                Watch on YouTube
                <ExternalLink size={15} />
              </a>
            </Button>
          </div>
        </Modal>
      )}
      {!selected && params.get('watch') && current.feed && earlier.feed && !board.loading && (
        <Modal open title="Video unavailable" onOpenChange={() => change({}, { replace: true })}>
          <p className="muted">The video is no longer in the library.</p>
        </Modal>
      )}
      <Auth
        open={login}
        onOpenChange={(v) => {
          setLogin(v)
          if (!v && useAuth.getState().profile) setSubmit(true)
        }}
      />
      <Modal
        open={submit && !!board.profile}
        onOpenChange={setSubmit}
        title="Submit a video"
        description="Publish a YouTube link with your family name and PC region. Only the title, link and filters are stored here."
      >
        <form className="cc-form-box" onSubmit={publish}>
          <Input
            name="url"
            required
            type="url"
            placeholder="https://www.youtube.com/watch?v=…"
            label="Video URL"
            maxLength={500}
          />
          <Input name="title" label="Title" minLength={2} maxLength={130} required />
          <div className="cc-form-row">
            <Select
              label="Category"
              value={draft.genre}
              onChange={(genre) => setDraft({ ...draft, genre })}
              options={videoTopics.map(option)}
            />
            <Select
              label="Language"
              value={draft.language}
              onChange={(language) => setDraft({ ...draft, language })}
              options={languages.map(option)}
            />
          </div>
          <Select
            label="Class"
            value={draft.character}
            onChange={(character) => setDraft({ ...draft, character })}
            options={charOptions}
          />
          {error && (
            <p className="cc-error" role="alert">
              {error}
            </p>
          )}
          <Button loading={board.busy} variant="primary" type="submit">
            Publish link
          </Button>
        </form>
      </Modal>
    </>
  )
}
export default function Feeds() {
  const { pathname } = useLocation()
  if (pathname.startsWith('/events')) return <Events />
  if (pathname.startsWith('/videos')) return <Videos />
  return <News />
}
