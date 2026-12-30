/** Evenly spaced labels that also cover fractional and negative rates. */
export function linearTicks(min: number, max: number, intervals = 4) {
  const low = Math.min(min, 0)
  const high = Math.max(max, 0)
  const raw = (high - low || 1) / intervals
  const scale = 10 ** Math.floor(Math.log10(raw))
  const step = ([1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => s >= raw / scale) ?? 10) * scale
  const first = Math.floor(low / step),
    last = Math.max(first + 1, Math.ceil(high / step))
  return Array.from({ length: last - first + 1 }, (_, i) => Number(((i + first) * step).toPrecision(8)))
}
export function hourTicks(hours: number[]) {
  const min = Math.min(...hours),
    max = Math.max(...hours)
  if (min > 0 && max / min > 25) {
    const first = Math.floor(Math.log10(min))
    const ticks = Array.from({ length: Math.ceil(Math.log10(max)) - first + 1 }, (_, i) => 10 ** (i + first))
    return { scale: 'log' as const, ticks }
  }
  return { scale: 'linear' as const, ticks: linearTicks(0, max, 5) }
}
