import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { z } from 'zod'
import { Clipboard, Heart, Link2, Send, Share2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Input, Modal } from '@/components/ui'
import { api, errorMessage, json } from '@/lib/api'
import { useProfile, useRegion } from '@/lib/state'
import { idPattern, sizeOf } from './common'
import {
  boardRequest,
  readBoard,
  lookKind,
  tierKind,
  type Entry,
  type BoardKind,
  type Kind,
  type BoardFilter,
} from './communityModel'

export { lookKind, tierKind, parseEntries, type Entry } from './communityModel'

export function useBoard<T>(kind: BoardKind, schema: z.ZodType<T>, filter: BoardFilter, enabled = true) {
  const profile = useProfile()
  const [revision, reload] = useState(0)
  const [result, update] = useState<{ key: string; entries: Entry<T>[]; error?: string }>()
  const url = enabled ? boardRequest(kind, filter) : null
  const filterKey = JSON.stringify(filter)
  const key = [url, profile?.id, revision].join('/')
  useEffect(() => {
    if (!url) return
    const controller = new AbortController()
    const active: BoardFilter = JSON.parse(filterKey)
    api<unknown>(url, {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(16000)]),
    })
      .then((payload) => {
        if (!controller.signal.aborted) update({ key, entries: readBoard(payload, schema, active) })
      })
      .catch((e) => {
        if (!controller.signal.aborted) update({ key, entries: [], error: errorMessage(e) })
      })
    return () => controller.abort()
  }, [url, key, schema, filterKey])
  const refresh = () => reload((r) => r + 1)
  function liked(id: string, updateLike: { liked: boolean; likes: number }) {
    update((prev) =>
      prev && prev.key === key
        ? { ...prev, entries: prev.entries.map((entry) => (entry.id === id ? { ...entry, ...updateLike } : entry)) }
        : prev,
    )
  }
  return {
    entries: url && result?.key === key ? result.entries : [],
    error: url && result?.key === key ? result.error : undefined,
    loading: !!url && result?.key !== key,
    refresh,
    liked,
  }
}

export function useShared<T>(id: string | null, kind: Kind, schema: z.ZodType<T>) {
  const [result, set] = useState<{ id: string; data?: T; error?: string }>()
  useEffect(() => {
    if (!id) return
    if (!idPattern.test(id)) {
      set({ id, error: 'This share link is invalid.' })
      return
    }
    const controller = new AbortController()
    api<{ kind: string; data: unknown }>('/api/share/' + id, {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(16000)]),
    })
      .then((item) => {
        if (controller.signal.aborted) return
        const check = schema.safeParse(item.data)
        if (item.kind !== kind || !check.success)
          set({ id, error: 'This link contains a different or unsupported format.' })
        else set({ id, data: check.data })
      })
      .catch((e) => {
        if (!controller.signal.aborted) set({ id, error: errorMessage(e) })
      })
    return () => controller.abort()
  }, [id, kind, schema])
  return result?.id === id ? result : undefined
}

type ConfirmationFields = { controls: ReactNode; invalid: boolean }
export function Confirm({
  children,
  title,
  description,
  action,
  onConfirm,
  danger = false,
  primary = false,
  small = false,
  disabled = false,
  form,
}: {
  children: ReactNode
  title: string
  description: ReactNode
  action: string
  onConfirm: () => Promise<void> | void
  danger?: boolean
  primary?: boolean
  small?: boolean
  disabled?: boolean
  form?: ConfirmationFields
}) {
  const [open, show] = useState(false)
  const [busy, working] = useState(false)
  const confirm = async () => {
    if (busy || disabled || form?.invalid) return
    working(true)
    try {
      await onConfirm()
      show(false)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      working(false)
    }
  }
  return (
    <>
      <Button
        size={small ? 'sm' : 'md'}
        variant={primary ? 'primary' : danger ? 'ghost' : 'secondary'}
        onClick={() => show(true)}
        disabled={disabled}
      >
        {children}
      </Button>
      <Modal
        open={open}
        onOpenChange={(v) => {
          if (!busy) show(v)
        }}
        title={title}
        description={description}
      >
        {form && (
          <fieldset className="lk-confirm-fields" disabled={busy}>
            {form.controls}
          </fieldset>
        )}
        <div className="row lk-end">
          <Button onClick={() => show(false)} disabled={busy}>
            Cancel
          </Button>
          <Button
            onClick={confirm}
            loading={busy}
            disabled={disabled || form?.invalid}
            variant={danger ? 'danger' : 'primary'}
          >
            {action}
          </Button>
        </div>
      </Modal>
    </>
  )
}

export function CommunityActions<T>({
  entry,
  kind,
  liked,
  removed,
}: {
  entry: Entry<T>
  kind: BoardKind
  liked: (id: string, updateLike: { liked: boolean; likes: number }) => void
  removed: () => void
}) {
  const [busy, working] = useState(false)
  const profile = useProfile()
  const comment = kind.startsWith('looks-chat-')
  const path = '/api/board/' + kind + '/' + entry.id
  const like = async () => {
    working(true)
    try {
      const result = await json<{ liked: boolean; likes: number }>(path + '/like', {})
      liked(entry.id, result)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      working(false)
    }
  }
  return (
    <>
      {profile ? (
        <Button
          size="sm"
          onClick={like}
          loading={busy}
          aria-pressed={entry.liked}
          aria-label={(entry.liked ? 'Unlike' : 'Like') + ' · ' + entry.likes + ' likes'}
        >
          <Heart className={entry.liked ? 'lk-liked' : ''} />
          {entry.likes}
        </Button>
      ) : (
        <Button size="sm" asChild>
          <Link to="/settings" aria-label={'Sign in to like · ' + entry.likes + ' likes'} title="Sign in to like">
            <Heart />
            {entry.likes}
          </Link>
        </Button>
      )}
      {entry.mine && (
        <Confirm
          small
          danger
          title={comment ? 'Delete your comment?' : 'Remove from community?'}
          description={
            comment
              ? 'This comment and its likes will be deleted.'
              : 'This removes the public entry, discussion and likes. Personal saves and snapshot links stay available.'
          }
          action="Remove"
          onConfirm={async () => {
            await json(path, {}, 'DELETE')
            toast.success(comment ? 'Comment deleted' : 'Removed from the community')
            removed()
          }}
        >
          <Trash2 />
          Remove
        </Confirm>
      )}
    </>
  )
}

export function Publish({
  kind,
  data,
  disabled,
  onSuccess,
  details,
  form,
}: {
  kind: Kind
  data: unknown
  disabled?: boolean
  onSuccess: (id: string) => void
  details?: ReactNode
  form?: ConfirmationFields
}) {
  const region = useRegion()
  const profile = useProfile()
  const tooBig = sizeOf(data) > 100 * 1024
  if (!profile)
    return (
      <Button asChild>
        <Link to="/settings">
          <Send />
          Sign in to publish
        </Link>
      </Button>
    )
  return (
    <Confirm
      primary
      form={form}
      disabled={disabled || tooBig}
      title="Publish to the community?"
      action="Publish"
      description={
        <>
          Everyone browsing {region} will see this copy and your account name, {profile.name}. Subsequent edits stay
          private until you publish again. {details}
        </>
      }
      onConfirm={async () => {
        const { id } = await json<{ id: string }>('/api/board/' + kind, { region, data })
        if (!idPattern.test(id)) throw new Error('Invalid post link')
        toast.success('Published to ' + region)
        onSuccess(id)
      }}
    >
      <Send />
      {tooBig ? 'Too large to publish' : 'Publish'}
    </Confirm>
  )
}

export function Share({
  kind,
  data,
  small = false,
  disabled = false,
  details,
}: {
  kind: Kind
  data: unknown
  small?: boolean
  disabled?: boolean
  details?: ReactNode
}) {
  const [open, show] = useState(false)
  const [url, setUrl] = useState('')
  const [busy, working] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      toast.success('Link copied')
    } catch {
      field.current?.select()
      toast.message('Select and copy the share link.')
    }
  }
  async function create() {
    working(true)
    try {
      const { id } = await json<{ id: string }>('/api/share', { kind, data })
      if (!idPattern.test(id)) throw new Error('Invalid share link')
      const href = location.origin + (kind === tierKind ? '/tier-list' : '/beauty-album/presets') + '?share=' + id
      setUrl(href)
      await copy(href)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      working(false)
    }
  }
  return (
    <>
      <Button
        size={small ? 'sm' : 'md'}
        onClick={() => {
          setUrl('')
          show(true)
        }}
        disabled={disabled}
      >
        <Share2 />
        Share
      </Button>
      <Modal
        title="Share a copy"
        open={open}
        onOpenChange={(v) => {
          if (!busy) show(v)
        }}
        description={
          <>Anyone with the link can view, copy and export this version. Later changes stay private. {details}</>
        }
      >
        {url ? (
          <div className="stack">
            <Input ref={field} aria-label="Share link" value={url} readOnly onFocus={(e) => e.target.select()} />
            <div className="row lk-end">
              <Button onClick={() => show(false)}>Done</Button>
              <Button variant="primary" onClick={() => copy(url)}>
                <Clipboard />
                Copy link
              </Button>
            </div>
          </div>
        ) : (
          <div className="row lk-end">
            <Button onClick={() => show(false)} disabled={busy}>
              Cancel
            </Button>
            <Button variant="primary" onClick={create} loading={busy}>
              <Link2 />
              Create link
            </Button>
          </div>
        )}
      </Modal>
    </>
  )
}

// A post or creator link always points back to the public page. Sharing a copy
// is a separate explicit action, with its own visibility and lifetime.
export function CopyLink({ path, label = 'Copy post link' }: { path: string; label?: string }) {
  const [manual, show] = useState('')
  const copy = async () => {
    const href = location.origin + path
    try {
      await navigator.clipboard.writeText(href)
      toast.success('Link copied')
    } catch {
      show(href)
    }
  }
  return (
    <>
      <Button size="sm" onClick={copy}>
        <Link2 />
        {label}
      </Button>
      <Modal
        open={!!manual}
        onOpenChange={(open) => {
          if (!open) show('')
        }}
        title={label}
        description="Select and copy the public address."
      >
        <Input value={manual} aria-label="Public address" readOnly autoFocus onFocus={(e) => e.target.select()} />
      </Modal>
    </>
  )
}
