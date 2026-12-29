import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { ArrowLeft, Bookmark, ChevronLeft, ChevronRight, MessageSquare, RefreshCw, Send, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Tabs } from '@/components/ui'
import { json, errorMessage } from '@/lib/api'
import { useProfile, useSaved } from '@/lib/state'
import { playerPath } from '@/lib/player'
import { dateLabel } from './common'
import {
  authorPath,
  bookmarkPage,
  commentBoard,
  commentSchema,
  communityPath,
  tierKind,
  lookKind,
  type Entry,
  type Kind,
} from './communityModel'
import { CommunityActions, Confirm, CopyLink, useBoard } from './sharing'
import { CreatorLinks } from './CreatorLinks'

function validMarks(data: unknown) {
  return Array.isArray(data) ? data.filter((item): item is string => typeof item === 'string') : []
}
export function useBookmarks(kind: Kind) {
  const [bookmarks, update] = useSaved<string[]>('looks:bookmarks', [])
  const [requested, go] = useState(1)
  const all = validMarks(bookmarks)
  const marks = new Set(all)
  function remove(keys: string[]) {
    const deleted = new Set(keys)
    update((now) => validMarks(now).filter((key) => !deleted.has(key)))
  }
  function toggle(key: string) {
    if (marks.has(key)) {
      remove([key])
      return
    }
    if (marks.size >= 4000) {
      toast.error('Remove an older favorite before adding another.')
      return
    }
    update((now) => Array.from(new Set([...validMarks(now), key])))
  }
  return { ...bookmarkPage(all, kind, requested), marks, go, toggle, remove }
}

export function Favorite({
  active,
  toggle,
  icon = false,
  title,
}: {
  active: boolean
  toggle: () => void
  icon?: boolean
  title: string
}) {
  const action = active ? 'Remove favorite' : 'Add favorite'
  return (
    <Button
      className="lk-bookmark"
      size={icon ? 'icon' : 'sm'}
      onClick={toggle}
      aria-pressed={active}
      title={action}
      aria-label={action + ' · ' + title}
    >
      <Bookmark fill={active ? 'currentColor' : 'none'} />
      {!icon && (active ? 'Saved' : 'Favorite')}
    </Button>
  )
}

export function FavoritePages({
  bookmarks,
  available,
  ready,
}: {
  bookmarks: ReturnType<typeof useBookmarks>
  available: string[]
  ready: boolean
}) {
  const { visible, page, pages, total, go, remove } = bookmarks
  const existing = new Set(available)
  const missing = ready ? visible.filter((key) => !existing.has(key)) : []
  if (!total || (pages === 1 && !missing.length)) return null
  return (
    <div className="row lk-between">
      {pages > 1 && (
        <div className="row">
          <Button size="icon" aria-label="Previous favorites" disabled={page <= 1} onClick={() => go(page - 1)}>
            <ChevronLeft />
          </Button>
          <span className="muted" role="status">
            Page {page} of {pages} · Filters apply to this page
          </span>
          <Button size="icon" aria-label="Next favorites" disabled={page >= pages} onClick={() => go(page + 1)}>
            <ChevronRight />
          </Button>
        </div>
      )}
      {!!missing.length && (
        <Confirm
          small
          danger
          title="Clear unavailable favorites?"
          action="Remove favorites"
          description="Only missing or unsupported entries on this page will be removed from your favorites."
          onConfirm={() => remove(missing)}
        >
          Clear unavailable · {missing.length}
        </Confirm>
      )}
    </div>
  )
}

type Creator = Pick<Entry<unknown>, 'userId' | 'author'>
export function AuthorLink({ kind, entry }: { kind: Kind; entry: Creator }) {
  return (
    <Link className="lk-author-link" to={authorPath(kind, entry.userId)} title={'View ' + entry.author + '’s posts'}>
      {entry.author}
    </Link>
  )
}

const anyPost = z.unknown()
export function AuthorHeader({
  kind,
  id,
  entries,
  loading,
}: {
  kind: Kind
  id: string
  entries: Entry<unknown>[]
  loading: boolean
}) {
  const navigate = useNavigate()
  const profile = useProfile()
  const other = kind === tierKind ? lookKind : tierKind
  const related = useBoard(
    other,
    anyPost,
    { userId: id, limit: 1 },
    other === tierKind || (!loading && !entries.length),
  )
  const creator = entries[0] ?? related.entries[0]
  const handle = [...entries, ...related.entries].find((e) => e.userId === id && e.playerHandle)?.playerHandle
  const name = creator?.author ?? (profile?.id === id ? profile.name : undefined)
  const total = entries.reduce((sum, e) => sum + e.likes, 0)
  const regions = new Set(entries.map((e) => e.region))
  return (
    <section className="lk-author panel stack">
      <div className="row lk-between">
        <div className="row">
          <UserRound aria-hidden />
          <div>
            <h2>{name || (loading || related.loading ? 'Loading creator…' : 'No public collections')}</h2>
            <p className="muted">
              {entries.length ? (
                <>
                  {entries.length} {entries.length === 1 ? 'post' : 'posts'} · {total} {total === 1 ? 'like' : 'likes'}{' '}
                  · {[...regions].join(', ')} · Latest 100 in this collection
                </>
              ) : (
                'Public posts across regions'
              )}
            </p>
          </div>
        </div>
        <div className="row">
          {handle && (
            <Button asChild size="sm">
              <Link to={playerPath(handle)}>Public profile</Link>
            </Button>
          )}
          {name && <CopyLink path={authorPath(kind, id)} label="Copy creator link" />}
          <Button size="sm" asChild>
            <Link to={communityPath(kind)}>
              <ArrowLeft />
              All creators
            </Link>
          </Button>
        </div>
      </div>
      <CreatorLinks ranking={(kind === tierKind ? entries : related.entries)[0]?.data} />
      <Tabs
        value={kind}
        aria-label="Creator collections"
        options={[
          { value: lookKind, label: 'Beauty album' },
          { value: tierKind, label: 'Tier lists' },
        ]}
        onChange={(v) => navigate(authorPath(v as Kind, id))}
      />
    </section>
  )
}

export function Discussion({ kind, post }: { kind: Kind; post: Entry<unknown> }) {
  const board = commentBoard(post.id)
  return board ? <CommentList key={board} board={board} kind={kind} post={post} /> : null
}

function CommentList({
  board,
  kind,
  post,
}: {
  board: NonNullable<ReturnType<typeof commentBoard>>
  kind: Kind
  post: Entry<unknown>
}) {
  const { entries, error, loading, liked, refresh } = useBoard(board, commentSchema, {})
  const profile = useProfile()
  const [draft, write] = useState('')
  const [busy, working] = useState(false)
  const send = async () => {
    const data = commentSchema.safeParse({ format: 'looks-comment-1', text: draft })
    if (!data.success || busy || !profile) return
    working(true)
    try {
      await json('/api/board/' + board, { region: post.region, data: data.data })
      write('')
      refresh()
      toast.success('Comment posted')
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      working(false)
    }
  }
  return (
    <section id="discussion" className="lk-comments panel stack" aria-label="Discussion">
      <div className="row lk-between">
        <div className="row">
          <MessageSquare size={18} />
          <h2>Discussion</h2>
          {!loading && !error && (
            <span className="lk-mini">{entries.length === 100 ? 'Latest 100' : entries.length}</span>
          )}
        </div>
        <Button size="sm" variant="ghost" loading={loading} onClick={refresh}>
          <RefreshCw />
          Refresh comments
        </Button>
      </div>
      {profile ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            void send()
          }}
        >
          <textarea
            className="ui-input lk-area"
            rows={3}
            value={draft}
            aria-label="Public comment"
            maxLength={800}
            disabled={busy}
            onChange={(e) => write(e.target.value)}
            placeholder={
              kind === tierKind
                ? 'Ask about a placement or share your experience.'
                : 'Ask about this look or share a dye suggestion.'
            }
          />
          <div className="row lk-between">
            <span className="muted">
              Public as {profile.name} · {draft.length} / 800
            </span>
            <Button type="submit" variant="primary" size="sm" loading={busy} disabled={!draft.trim()}>
              <Send />
              Post comment
            </Button>
          </div>
        </form>
      ) : (
        <div>
          <Button size="sm" asChild>
            <Link to="/settings">Sign in to comment</Link>
          </Button>
        </div>
      )}
      {error ? (
        <p role="status" className="muted">
          Comments unavailable. {error}
        </p>
      ) : (
        !loading && !entries.length && <p className="muted">No comments yet.</p>
      )}
      {entries.map((entry) => (
        <article key={entry.id} className="lk-comment">
          <div className="row lk-between">
            <div className="row">
              <AuthorLink kind={kind} entry={entry} />
              {entry.userId === post.userId && <span className="lk-mini">Creator</span>}
              <time className="muted" dateTime={new Date(entry.createdAt).toISOString()}>
                {dateLabel(entry.createdAt)}
              </time>
            </div>
            <div className="row">
              <CommunityActions entry={entry} kind={board} liked={liked} removed={refresh} />
            </div>
          </div>
          <p className="lk-preserve">{entry.data.text}</p>
        </article>
      ))}
    </section>
  )
}
