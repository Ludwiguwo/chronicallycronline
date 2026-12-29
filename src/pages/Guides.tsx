import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Bookmark,
  Check,
  ChevronLeft,
  Clock3,
  Eye,
  FilePenLine,
  Library,
  Link2,
  MessageSquare,
  Send,
  ThumbsUp,
  UsersRound,
} from 'lucide-react'
import { toast } from 'sonner'
import clsx from 'clsx'
import { Button, Empty, PageTitle, Tabs } from '@/components/ui'
import { Auth } from '@/components/Auth'
import { GuideEditor } from '@/components/GuideEditor'
import { playerPath } from '@/lib/player'
import { useGuideIndex, usePublishedGuide } from '@/lib/playerGuides'
import { playerSlug } from '@/data/guide-model.mjs'
import { GuideCard, SaveGuide, useBookmarks } from '@/components/GuideCard'
import { FilterInput } from '@/components/FilterInput'
import { BoardStatus, EntryActions } from '@/components/Community'
import { useCommunity } from '@/lib/board'
import { guideLink, guides, guideTopics, wiki, type Guide, type GuidePreview } from '@/data/guides'
import { pageFor } from '@/data/tools'
import { art } from '@/lib/feeds'
import { json, errorMessage } from '@/lib/api'
import { useProfile } from '@/lib/state'
import { copyText } from '@/lib/clipboard'
import { shortDate, silver } from '@/lib/format'
import '@/styles/guides.css'

const wikiTopics = Array.from(new Set(wiki.map((item) => item.topic)))
function LibraryView() {
  const [params, change] = useSearchParams()
  const [saved, setSaved] = useBookmarks()
  const community = useGuideIndex()
  const source =
    params.get('source') === 'wiki'
      ? 'wiki'
      : params.get('source') === 'community'
        ? 'community'
        : params.get('saved') === '1'
          ? 'saved'
          : 'guides'
  const q = params.get('q') ?? ''
  const topics = source === 'wiki' ? wikiTopics : guideTopics
  const active = topics.find((t) => t === params.get('topic')) ?? ''
  const tokens = q.trim().toLowerCase().split(/\s+/)
  const contains = (s: string) => tokens.every((token) => s.toLowerCase().includes(token))
  const library: GuidePreview[] = source === 'community' ? community.items : [...guides, ...community.items]
  const unavailable =
    source === 'saved' && !community.failed && !community.loading
      ? saved.filter((slug) => !library.some((g) => g.slug === slug))
      : []
  const articles = library.filter(
    (g) =>
      (source !== 'saved' || saved.includes(g.slug)) &&
      contains(
        [g.title, g.summary, g.topic, g.author, ...('sections' in g ? (g as Guide).sections.flat() : [])].join(' '),
      ),
  )
  const resources = wiki.filter((w) => contains(w.name + ' ' + w.topic))
  const visible = articles.filter((g) => !active || g.topic === active)
  const official = resources.filter((w) => !active || w.topic === active)
  const selected = source === 'wiki' ? resources : articles
  function update(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (key === 'source') {
      next.delete('topic')
      next.delete('saved')
      next.delete('source')
      if (value === 'saved') next.set('saved', '1')
      if (value === 'wiki' || value === 'community') next.set('source', value)
    } else if (value) next.set(key, value)
    else next.delete(key)
    change(next, { replace: key === 'q' })
  }
  const clear = () => change({})
  const heading =
    source === 'wiki'
      ? 'Pearl Abyss library'
      : source === 'saved'
        ? 'Saved guides'
        : source === 'community'
          ? 'Community guides'
          : 'All guides'
  return (
    <>
      <PageTitle title="Guides" description="Step-by-step walkthroughs and the official Adventurer’s Guide.">
        <Button asChild>
          <Link to="/guides/write">
            <FilePenLine size={15} />
            Write a guide
          </Link>
        </Button>
        <FilterInput
          value={q}
          onChange={(v) => update('q', v)}
          label="Search guides"
          placeholder="Search guides, items and activities"
        />
      </PageTitle>
      <div className="gl-nav">
        <Tabs
          value={source}
          onChange={(v) => update('source', v)}
          aria-label="Guide library"
          options={[
            {
              value: 'guides',
              label: (
                <>
                  <BookOpen size={16} />
                  Guides
                </>
              ),
            },
            {
              value: 'community',
              label: (
                <>
                  <UsersRound size={16} />
                  Community
                </>
              ),
            },
            {
              value: 'saved',
              label: (
                <>
                  <Bookmark size={15} />
                  Saved ({saved.length})
                </>
              ),
            },
            {
              value: 'wiki',
              label: (
                <>
                  <Library size={16} />
                  Official wiki ({wiki.length})
                </>
              ),
            },
          ]}
        />
      </div>
      <div className="gl-layout">
        <aside className="gl-menu">
          <h2>Topics</h2>
          <nav aria-label="Filter by topic">
            {['', ...topics].map((topic) => {
              const count = selected.filter((g) => !topic || g.topic === topic).length
              return (
                <button
                  key={topic}
                  className={clsx({ chosen: topic === active })}
                  type="button"
                  aria-pressed={topic === active}
                  onClick={() => update('topic', topic)}
                  disabled={!count && topic !== active && !!topic}
                >
                  {topic || 'All topics'}
                  <span>{count}</span>
                </button>
              )
            })}
          </nav>
        </aside>
        <section className="gl-content">
          <div className="gl-head">
            <h2>{active || heading}</h2>
            {source === 'wiki' ? (
              <a
                className="cc-more-link"
                href="https://www.naeu.playblackdesert.com/en-US/Wiki"
                rel="noreferrer"
                target="_blank"
              >
                Visit wiki
                <ArrowUpRight size={15} />
              </a>
            ) : (
              q && (
                <button className="cc-more-link" type="button" onClick={() => update('source', 'wiki')}>
                  {resources.length} wiki results
                  <ArrowRight size={14} />
                </button>
              )
            )}
          </div>
          {(source === 'community' || source === 'saved' || (community.failed && source === 'guides')) && (
            <BoardStatus board={community} />
          )}
          {unavailable.length > 0 && (
            <div className="gl-stale row">
              {unavailable.length} saved {unavailable.length === 1 ? 'guide is' : 'guides are'} no longer available.
              <Button size="sm" onClick={() => setSaved(saved.filter((slug) => !unavailable.includes(slug)))}>
                Clear missing bookmarks
              </Button>
            </div>
          )}
          {source === 'wiki' ? (
            <div className="gl-wiki">
              {official.map((g) => (
                <a href={g.url} key={g.id} target="_blank" rel="noreferrer">
                  <span>
                    {g.name}
                    <small>{g.topic}</small>
                  </span>
                  <ArrowUpRight size={15} />
                </a>
              ))}
            </div>
          ) : (
            <div className="gl-articles">
              {visible.map((g) => (
                <GuideCard guide={g} key={g.slug} />
              ))}
            </div>
          )}
          {source === 'community' && !community.loading && !community.failed && !community.items.length ? (
            <Empty
              title="No community guides yet"
              description="Write a guide to share what you’ve learned with other adventurers."
            >
              <Button variant="primary" asChild>
                <Link to="/guides/write">
                  <FilePenLine size={15} />
                  Write a guide
                </Link>
              </Button>
            </Empty>
          ) : (
            (!['community', 'saved'].includes(source) || (!community.loading && !community.failed)) &&
            !(source === 'wiki' ? official : visible).length && (
              <Empty
                title={source === 'saved' && !saved.length ? 'No saved guides yet' : 'No matching guides'}
                description={
                  source === 'saved' && !saved.length
                    ? 'Use the bookmark icon on any guide to keep it here.'
                    : 'Try another topic or a shorter search.'
                }
              >
                <Button onClick={clear}>Show all guides</Button>
              </Empty>
            )
          )}
        </section>
      </div>
    </>
  )
}
const commentSchema = z.object({ text: z.string().trim().min(1).max(1400) })
function Discussion({ slug }: { slug: string }) {
  const board = useCommunity('guide-' + slug, commentSchema)
  const [draft, setDraft] = useState('')
  const [login, setLogin] = useState(false)
  async function publish(event: FormEvent) {
    event.preventDefault()
    if (!board.profile) {
      setLogin(true)
      return
    }
    if (await board.publish({ text: draft })) {
      setDraft('')
      toast.success('Comment published')
    }
  }
  return (
    <section className="gl-discussion" id="discussion">
      <h2>
        <MessageSquare size={19} />
        Discussion{board.entries.length > 0 && ' (' + board.entries.length + ')'}
      </h2>
      <form onSubmit={publish}>
        <textarea
          className="ui-input"
          aria-label="Comment"
          rows={3}
          value={draft}
          maxLength={1400}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Share a tip or ask a question…"
        />
        <div className="cc-form-row">
          <small className="muted">
            Public to everyone · {board.region} · {draft.length}/1400
          </small>
          <Button type="submit" disabled={!!board.profile && !draft.trim()} loading={board.busy}>
            <Send size={14} />
            {board.profile ? 'Post comment' : 'Log in to comment'}
          </Button>
        </div>
      </form>
      <BoardStatus board={board} />
      {board.entries.map((entry) => (
        <article key={entry.id} className="gl-comment">
          <div className="cc-form-row">
            <div className="row">
              <strong>{entry.author}</strong>
              <small className="muted">
                {entry.region} · {shortDate(entry.createdAt, true)}
              </small>
            </div>
            <EntryActions board={board} entry={entry} />
          </div>
          <p>{entry.data.text}</p>
        </article>
      ))}
      <Auth open={login} onOpenChange={setLogin} />
    </section>
  )
}
type Reaction = { views: number; likes: number; liked: boolean }
function Reactions({ guide }: { guide: Guide }) {
  const path = '/api/reaction/' + guide.slug
  const profile = useProfile()
  const seen = useRef(false)
  const [response, setResponse] = useState<Reaction>()
  const [login, setLogin] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let active = true
    json<Reaction>(path, { mode: seen.current ? 'status' : 'view' })
      .then((d) => {
        if (active) setResponse(d)
      })
      .catch(() => {})
    seen.current = true
    return () => {
      active = false
    }
  }, [path, profile?.id])
  async function like() {
    if (!profile) {
      setLogin(true)
      return
    }
    setBusy(true)
    try {
      setResponse(await json<Reaction>(path, { mode: 'like' }))
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="row gl-reactions">
      <SaveGuide guide={guide} />
      <Button variant="secondary" aria-pressed={response?.liked ?? false} onClick={like} disabled={busy}>
        <ThumbsUp size={16} fill={response?.liked ? 'currentColor' : 'none'} />
        {response?.liked ? 'Liked' : 'Like'} {response?.likes || ''}
      </Button>
      <Button
        variant="secondary"
        onClick={() => void copyText(location.origin + guideLink(guide.slug), 'Guide link copied')}
      >
        <Link2 size={16} />
        Share
      </Button>
      {response && (
        <small className="muted">
          <Eye size={14} />
          {silver(response.views)} {response.views === 1 ? 'view' : 'views'}
        </small>
      )}
      <Auth open={login} onOpenChange={setLogin} />
    </div>
  )
}
function Article({ guide, preview = false }: { guide: Guide; preview?: boolean }) {
  const tool = pageFor(guide.tool)
  const related = guides
    .filter((g) => g.slug !== guide.slug)
    .sort((a, b) => Number(b.topic === guide.topic) - Number(a.topic === guide.topic))
    .slice(0, 3)
  const refs = guide.sources.map((id) => wiki.find((w) => w.id === id)).filter((w) => !!w)
  return (
    <div className="gl-reading">
      {!preview && (
        <Link to={guide.author ? '/guides?source=community' : '/guides'} className="cc-more-link gl-return">
          <ChevronLeft size={16} />
          {guide.author ? 'Community guides' : 'All guides'}
        </Link>
      )}
      <div className="gl-banner">
        <img src={art(guide.art)} alt="" />
        <div>
          <div className="row">
            <Link to={'/guides?topic=' + encodeURIComponent(guide.topic)}>{guide.topic}</Link>
            <span>
              <Clock3 size={14} /> {guide.minutes} min read
            </span>
          </div>
          <h1>{guide.title}</h1>
          <p>{guide.summary}</p>
          {guide.author && (
            <div className="gl-credit">
              By{' '}
              {guide.playerHandle ? (
                <Link className="cc-inline-link" to={playerPath(guide.playerHandle)}>
                  {guide.author}
                </Link>
              ) : (
                guide.author
              )}{' '}
              · PC {guide.region}
              {guide.updated ? ' · ' + shortDate(guide.updated) : ''}
            </div>
          )}
        </div>
      </div>
      <div className="gl-reading-layout">
        <article className="gl-text">
          {!preview && <Reactions guide={guide} />}
          {guide.sections.map(([title, text], i) => (
            <section id={'section-' + (i + 1)} key={i}>
              <h2>{title}</h2>
              <p>{text}</p>
            </section>
          ))}
          {tool && (
            <Link className="gl-tool" to={tool.path}>
              <tool.icon size={25} />
              <span>
                Open {tool.name}
                <small>{tool.detail}</small>
              </span>
              <ArrowRight size={19} />
            </Link>
          )}
          {refs.length > 0 && (
            <section className="gl-references" id="references">
              <h2>Official references</h2>
              {refs.map((w) => (
                <a key={w.id} href={w.url} target="_blank" rel="noreferrer">
                  {w.name}
                  <ArrowUpRight size={14} />
                </a>
              ))}
            </section>
          )}
          {!preview && <Discussion slug={guide.slug} />}
        </article>
        <aside className="gl-outline">
          {guide.mine && !preview && (
            <Button asChild className="gl-edit">
              <Link to={'/guides/write/' + guide.slug}>
                <FilePenLine size={16} />
                Edit guide
              </Link>
            </Button>
          )}
          <h3>On this page</h3>
          <nav aria-label="On this page">
            {guide.sections.map(([title], i) => (
              <a key={i} href={'#section-' + (i + 1)}>
                <span>{i + 1}</span>
                {title}
              </a>
            ))}
            {refs.length > 0 && (
              <a href="#references">
                <Check size={14} />
                Official references
              </a>
            )}
            {!preview && (
              <a href="#discussion">
                <MessageSquare size={14} />
                Discussion
              </a>
            )}
          </nav>
        </aside>
      </div>
      {!preview && (
        <>
          <h2 className="gl-up-next">Related guides</h2>
          <div className="gl-articles">
            {related.map((g) => (
              <GuideCard guide={g} key={g.slug} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
const renderPreview = (guide: Guide) => <Article preview guide={guide} />
function PlayerArticle({ id, editing = false }: { id: string; editing?: boolean }) {
  const { guide, error, reload } = usePublishedGuide(id)
  if (error)
    return (
      <Empty title="Couldn’t open this guide" description={error}>
        <div className="row">
          <Button asChild>
            <Link to="/guides">All guides</Link>
          </Button>
          <Button onClick={reload}>Try again</Button>
        </div>
      </Empty>
    )
  if (!guide)
    return (
      <div className="cc-loading" role="status">
        <span />
        <span />
        <div className="sr-only">Loading guide…</div>
      </div>
    )
  if (editing && !guide.mine)
    return (
      <Empty title="Only the author can edit this guide">
        <Button asChild>
          <Link to={guideLink(id)}>Read guide</Link>
        </Button>
      </Empty>
    )
  if (editing) return <GuideEditor original={guide} renderPreview={renderPreview} />
  return <Article guide={guide} />
}
export default function Guides() {
  const { slug, id } = useParams()
  const { pathname } = useLocation()
  if (id || (slug && playerSlug.test(slug))) return <PlayerArticle key={id || slug} id={(id || slug)!} editing={!!id} />
  if (pathname.replace(/\/$/, '') === '/guides/write') return <GuideEditor renderPreview={renderPreview} />
  if (!slug) return <LibraryView />
  const selected = guides.find((g) => g.slug === slug)
  if (!selected)
    return (
      <Empty title="Guide not found" description="This guide link is no longer available.">
        <Button asChild>
          <Link to="/guides">All guides</Link>
        </Button>
      </Empty>
    )
  return <Article guide={selected} key={selected.slug} />
}
