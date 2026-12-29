import { useEffect, useState } from 'react'
import { ClockAlert, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useDifference, checkClock } from '@/lib/siteClock'
import { outsideClockLimit, clockMessage } from '@/lib/clockSkew'
import { Button } from './ui'

export function ClockWarning() {
  const { delta } = useDifference()
  useEffect(() => {
    void checkClock()
    const id = setInterval(() => void checkClock(), 30 * 60 * 1000)
    const online = () => void checkClock()
    window.addEventListener('online', online)
    return () => {
      clearInterval(id)
      window.removeEventListener('online', online)
    }
  }, [])
  return delta !== undefined && outsideClockLimit(delta) ? (
    <div className="cc-clock-warning" role="status">
      <ClockAlert size={16} />
      {clockMessage(delta)} Timers may be off.
      <Link to="/settings?tab=preferences#clock">Check clock</Link>
    </div>
  ) : null
}
export function ClockStatus() {
  const { delta, error } = useDifference()
  const [busy, setBusy] = useState(false)
  return (
    <div id="clock" className="cc-clock-status">
      <div>
        <strong>Clock check</strong>
        <p>
          {delta === undefined
            ? error
              ? 'Unable to reach the site clock.'
              : 'Checking device time…'
            : !outsideClockLimit(delta)
              ? 'Device time is within three minutes of the site server.'
              : clockMessage(delta) + ' Enable automatic date and time in your system settings, then check again.'}
        </p>
      </div>
      <Button
        loading={busy}
        onClick={async () => {
          setBusy(true)
          await checkClock()
          setBusy(false)
        }}
      >
        <RefreshCw size={15} />
        Check now
      </Button>
    </div>
  )
}
