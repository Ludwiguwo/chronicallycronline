/** Milliseconds between the device and the site clock. Both directions use the same limit. */
export function outsideClockLimit(delta: number) {
  return Math.abs(delta) > 3 * 60_000
}

export function clockMessage(delta: number) {
  const minutes = Math.round(Math.abs(delta) / 60_000)
  const distance = minutes === 3 && outsideClockLimit(delta) ? 'over 3' : String(minutes)
  return 'This device is ' + distance + ' minutes ' + (delta < 0 ? 'behind' : 'ahead of') + ' the site server.'
}
