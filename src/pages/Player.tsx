import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Copy, Pencil } from 'lucide-react'
import { Button, Empty } from '@/components/ui'
import { PlayerCard } from '@/components/PlayerCard'
import { api, ApiError, errorMessage } from '@/lib/api'
import { copyText } from '@/lib/clipboard'
import { useProfile } from '@/lib/state'
import { playerPath, type PlayerPage } from '@/lib/player'
import { playerHandle } from '@/data/player-model.mjs'
import { useNavigationLanguage } from '@/lib/navigation'

export default function Player() {
  const { handle = '' } = useParams()
  const profile = useProfile()
  return <PublishedPlayer key={handle + ':' + (profile?.id ?? 'guest')} handle={handle} />
}
function PublishedPlayer({ handle }: { handle: string }) {
  const [player, setPlayer] = useState<PlayerPage>()
  const [error, setError] = useState('')
  const [revision, retry] = useState(0)
  const { t } = useNavigationLanguage()
  useEffect(() => {
    const key = playerHandle.safeParse(handle)
    if (!key.success) {
      setError('missing')
      return
    }
    let active = true
    setError('')
    api<PlayerPage>('/api/players/' + encodeURIComponent(key.data))
      .then((result) => {
        if (active) setPlayer(result)
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError && err.status === 404 ? 'missing' : errorMessage(err))
      })
    return () => {
      active = false
    }
  }, [handle, revision])
  useEffect(() => {
    if (player) document.title = player.family + ' · ' + t('Public profile') + ' · ChronicallyCronline'
  }, [player, t])
  if (error === 'missing')
    return (
      <Empty
        title="Profile unavailable"
        description="This address may have changed or the player may have unpublished their profile."
      >
        <Button asChild>
          <Link to="/tools">Browse all tools</Link>
        </Button>
      </Empty>
    )
  if (error)
    return (
      <Empty title="Couldn’t load the profile" description={error}>
        <Button onClick={() => retry((n) => n + 1)}>Try again</Button>
      </Empty>
    )
  if (!player)
    return (
      <div role="status" className="cc-loading">
        <span />
        <span />
        <div className="sr-only">Loading profile…</div>
      </div>
    )
  return (
    <div className="cc-doc-column pp-public stack">
      <div className="row pp-tools">
        <span className="muted">{t('Public profile')}</span>
        <div className="row">
          <Button
            size="sm"
            onClick={() => void copyText(location.origin + playerPath(player.handle), 'Profile link copied')}
          >
            <Copy size={15} />
            Copy profile link
          </Button>
          {player.workshop && (
            <Button asChild size="sm">
              <Link to={'/enhancing-simulator/workshop/shared/' + player.workshop}>Enhancement Workshop</Link>
            </Button>
          )}
          {player.mine && (
            <Button asChild size="sm">
              <Link to="/settings?tab=profile">
                <Pencil size={15} />
                Edit profile
              </Link>
            </Button>
          )}
        </div>
      </div>
      <PlayerCard family={player.family} fields={player} posts={player.posts} />
    </div>
  )
}
