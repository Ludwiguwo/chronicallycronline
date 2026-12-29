import { useEffect, useState } from 'react'
/** Always read wall time so suspended tabs don't accumulate missed ticks. */
export function useNow(every = 1000) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    function tick() {
      setNow(Date.now())
    }
    const interval = window.setInterval(tick, every)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [every])
  return now
}
export function localTime(when: number, zone?: string) {
  return new Date(when).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: zone })
}
export function dayLabel(when: number, now: number, zone?: string) {
  const format = (time: number) => new Date(time).toLocaleDateString('en-GB', { timeZone: zone })
  return format(when) === format(now)
    ? 'Today'
    : format(when) === format(now + 86400000)
      ? 'Tomorrow'
      : new Date(when).toLocaleDateString('en-US', { weekday: 'short', timeZone: zone })
}
