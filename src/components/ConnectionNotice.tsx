import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CloudOff, GitCompareArrows, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui'
import { initialize, syncAccount, useAuth } from '@/lib/state'
import { errorMessage } from '@/lib/api'

export function ConnectionNotice() {
  const { offline, profile, conflict } = useAuth()
  const [connected, setConnected] = useState(navigator.onLine)
  const [busy, working] = useState(false)
  useEffect(() => {
    function update() {
      setConnected(navigator.onLine)
    }
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  async function retry() {
    working(true)
    try {
      if (profile) await syncAccount()
      else await initialize()
      if (useAuth.getState().offline) toast.error('Could not reach the server. Your local entries are still here.')
      else toast.success('Connected. Live tools are available again.')
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      working(false)
    }
  }
  if (conflict && connected)
    return (
      <div className="cc-connection" role="status">
        <div className="cc-shell">
          <GitCompareArrows size={16} />
          <span>Sync paused. Another device saved changes.</span>
          <Button size="sm" asChild>
            <Link to="/settings">Compare in Settings</Link>
          </Button>
        </div>
      </div>
    )
  if (!offline && connected) return null
  return (
    <div className="cc-connection" role="status">
      <div className="cc-shell">
        <CloudOff size={16} />
        <span>
          {profile
            ? 'Offline · Account changes stay on this device until sync resumes.'
            : 'Offline · Using guest data on this device. Live tools need a connection.'}
        </span>
        {connected && (
          <Button size="sm" onClick={retry} loading={busy}>
            <RefreshCw size={14} />
            Reconnect
          </Button>
        )}
      </div>
    </div>
  )
}
