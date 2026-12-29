import { useState } from 'react'
import { RefreshCw, ThumbsUp, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import type { Entry } from '@/lib/board'
import { useProfile } from '@/lib/state'
import { Auth } from './Auth'
import { Button, Modal } from './ui'

type BoardActions = { remove: (id: string) => Promise<boolean>; like: (id: string) => Promise<boolean>; busy: boolean }
export function EntryActions({ board, entry }: { board: BoardActions; entry: Entry<unknown> }) {
  const [confirm, setConfirm] = useState(false)
  const [login, setLogin] = useState(false)
  const profile = useProfile()
  return (
    <div className="cc-board-actions">
      <Button
        variant="ghost"
        size="sm"
        disabled={board.busy}
        className={entry.liked ? 'active' : ''}
        aria-label={entry.liked ? 'Remove like' : 'Like post'}
        aria-pressed={entry.liked}
        onClick={() => (profile ? void board.like(entry.id) : setLogin(true))}
      >
        <ThumbsUp size={14} />
        {entry.likes}
      </Button>
      {entry.mine && (
        <Button
          variant="ghost"
          size="icon"
          aria-label="Delete post"
          disabled={board.busy}
          onClick={() => setConfirm(true)}
        >
          <Trash2 size={14} />
        </Button>
      )}
      <Auth open={login} onOpenChange={setLogin} />
      <Modal
        open={confirm}
        onOpenChange={setConfirm}
        title="Delete your post?"
        description="It will be removed for everyone. This cannot be undone."
      >
        <div className="row cc-actions-end">
          <Button onClick={() => setConfirm(false)}>Cancel</Button>
          <Button
            variant="danger"
            loading={board.busy}
            onClick={async () => {
              if (await board.remove(entry.id)) {
                toast.success('Post deleted')
                setConfirm(false)
              }
            }}
          >
            Delete post
          </Button>
        </div>
      </Modal>
    </div>
  )
}
export function BoardStatus({ board }: { board: { failed: boolean; loading: boolean; reload: () => void } }) {
  if (board.failed)
    return (
      <div className="cc-board-error row" role="status">
        Couldn’t load community posts.
        <Button size="sm" variant="ghost" onClick={board.reload}>
          <RefreshCw size={14} />
          Try again
        </Button>
      </div>
    )
  if (board.loading)
    return (
      <div className="cc-board-error" role="status">
        Loading community posts…
      </div>
    )
  return null
}
