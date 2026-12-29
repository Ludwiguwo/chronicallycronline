export const options = (values: readonly string[], all?: string) => [
  ...(all !== undefined ? [{ value: '', label: all }] : []),
  ...values.map((value) => ({ value, label: value })),
]
const shortDate = new Intl.DateTimeFormat('en-GB', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const longDate = new Intl.DateTimeFormat('en-GB', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})
export const dateLabel = (time: number | string, year = true) => (year ? longDate : shortDate).format(new Date(time))
export const idPattern = /^[a-zA-Z0-9_-]{1,100}$/
export const timestamp = (n: unknown): n is number =>
  typeof n === 'number' && Number.isSafeInteger(n) && n > 0 && n < 8640000000000000
export const newId = () =>
  crypto.randomUUID?.() ??
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
export const sizeOf = (value: unknown) => new Blob([JSON.stringify(value)]).size
export const includesQuery = (text: string, query: string) =>
  query
    .toLocaleLowerCase()
    .trim()
    .split(/\s+/)
    .every((word) => text.toLocaleLowerCase().includes(word))
export function download(blob: Blob, name: string) {
  const href = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.download = name
  link.href = href
  link.click()
  setTimeout(() => URL.revokeObjectURL(href), 30000)
}
export const fileName = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'look'
