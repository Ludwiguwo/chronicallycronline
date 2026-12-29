import {
  fieldData,
  fieldFreshness,
  fieldKey,
  fieldNames,
  fieldTargets,
  type FieldReport,
  type FieldTarget,
  type FieldData,
} from './reports'

export const bannerLifetime = 120_000
export const bannerTextLimit = 240
export const minBannerConfidence = 75
export type BannerSource = 'text' | 'screenshot' | 'window'
export type Banner = {
  target: FieldTarget
  mentionedArea?: string
  source: BannerSource
  at: number
  confidence?: number
}

type Signal =
  { kind: 'appeared' | 'ended'; target: FieldTarget; mentionedArea?: string } | { kind: 'unknown' | 'uncertain' }

// These are deliberately narrow English patterns, not an official string table.
// Match the entire crop so a name in chat, loot or a second message can't be
// paired with an unrelated verb. A location can corroborate a match, never
// choose the public report's channel, route or landmark.
const announcement =
  /^(?:(?:system|notice|notification) )?(?:(?:field boss|hunting|boss) )?(?:a |the )?([a-z ]+?) ((?:has (?:just )?)?(?:appeared|surfaced|spawned|disappeared|despawned|fled)|(?:has been|was) (?:spotted|sighted|defeated|killed))(?: (?:near|by|in|at|around|off|on) (?:the )?([a-z ]+))?$/
const departing = /(?:disappeared|despawned|fled|defeated|killed)$/

function knownPlace(target: FieldTarget, place: string) {
  return fieldTargets[target].find((area) => {
    const name = area.toLowerCase()
    if (name.split(' / ').includes(place)) return true
    if (target !== 'Blue Whale') return false
    const coast = name.replace(/ sea$/, '')
    return [coast, 'coast of ' + coast, 'sea near ' + coast, 'waters of ' + coast].includes(place)
  })
}

export function parseBanner(text: string, confidence?: number): Signal {
  if (text.length > bannerTextLimit || !text.trim()) return { kind: 'unknown' }
  if (confidence !== undefined && !(confidence >= minBannerConfidence && confidence <= 100)) {
    return { kind: 'uncertain' }
  }
  const phrase = text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\[\]<>(),:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/ *[!.]+$/, '')
  const match = announcement.exec(phrase)
  if (!match) return { kind: 'unknown' }
  const [, subject, action, place] = match
  const target = fieldNames.find((name) => name.toLowerCase() === subject)
  if (!target) return { kind: 'unknown' }
  const mentionedArea = place ? knownPlace(target, place) : undefined
  if (place && !mentionedArea) return { kind: 'unknown' }
  return { kind: departing.test(action) ? 'ended' : 'appeared', target, mentionedArea }
}

export type BannerInbox = {
  pending: Banner[]
  seen: Partial<Record<FieldTarget, number>>
  visible?: FieldTarget
  note: string
}
export const emptyInbox: BannerInbox = { pending: [], seen: {}, note: '' }
export type BannerAction =
  | { type: 'clear' }
  | { type: 'expire'; now: number }
  | { type: 'dismiss'; item: Banner }
  | {
      type: 'read'
      signal: Signal
      source: BannerSource
      at: number
      now: number
      confidence?: number
      baseline?: boolean
    }

export function freshBanner(at: number, now: number) {
  return at <= now && now - at < bannerLifetime
}

// Store only the canonical target and local capture metadata. Repeated frames
// extend suppression without refreshing an item's age or reopening a dismissal.
export function bannerInbox(state: BannerInbox, action: BannerAction): BannerInbox {
  if (action.type === 'clear') return emptyInbox
  if (action.type === 'dismiss') {
    return { ...state, pending: state.pending.filter((row) => row !== action.item), note: '' }
  }
  if (action.type === 'expire') {
    const pending = state.pending.filter((item) => freshBanner(item.at, action.now))
    return pending.length === state.pending.length
      ? state
      : { ...state, pending, note: 'A review expired. Check for a fresh announcement.' }
  }
  const { signal, at, now, source, confidence, baseline } = action
  const pending = state.pending.filter((item) => freshBanner(item.at, now))
  const watching = baseline !== undefined
  const next = {
    ...state,
    pending,
    visible: watching && signal.kind === 'appeared' ? signal.target : undefined,
  }
  if (!freshBanner(at, now)) return { ...next, note: 'This input expired. Use a fresh banner.' }
  if (!('target' in signal)) {
    const note =
      signal.kind === 'uncertain'
        ? 'Low OCR confidence. Try a tighter crop or switch the text color.'
        : 'No clear appearance. Use a single English banner with a target and an event.'
    return { ...next, note: watching && signal.kind === 'unknown' ? 'Watching for new appearances.' : note }
  }
  const { target, mentionedArea } = signal
  const previous = state.seen[target]
  if (previous !== undefined && at < previous) return next
  next.seen = { ...state.seen, [target]: at }
  if (signal.kind === 'ended') {
    return {
      ...next,
      pending: pending.filter((item) => item.target !== target),
      note: 'End announcement for ' + target + '. No sighting queued.',
    }
  }
  if (baseline) return { ...next, note: 'Skipped the banner already on screen. Watching for new appearances.' }
  const prior = pending.find((item) => item.target === target)
  if (prior?.mentionedArea && mentionedArea && prior.mentionedArea !== mentionedArea) {
    return {
      ...next,
      pending: pending.filter((item) => item !== prior),
      note: 'Conflicting locations for ' + target + '. Check the game and use a manual report.',
    }
  }
  if ((watching && state.visible === target) || (previous !== undefined && freshBanner(previous, at))) {
    return { ...next, note: 'Repeated ' + target + ' banner skipped.' }
  }
  const item: Banner = { target, mentionedArea, at, source, confidence }
  return { ...next, pending: [item, ...pending], note: target + ' added for review.' }
}

type Sightings = { entries: FieldReport[]; checked: number; error: string | null }
export function needsBannerRefresh(item: Banner, board: Sightings, now: number) {
  return (
    !!board.error || !board.checked || board.checked < item.at || board.checked > now || now - board.checked > 60_000
  )
}

export function bannerIssue(
  item: Banner,
  active: boolean,
  channel: string,
  area: string,
  board: Sightings,
  now: number,
) {
  if (!active || !freshBanner(item.at, now)) return 'This banner expired or was cleared. Check the game again.'
  if (needsBannerRefresh(item, board, now)) {
    return 'Refresh field sightings before posting to check for duplicates.'
  }
  if (area && item.mentionedArea && area !== item.mentionedArea) {
    return 'This banner mentions ' + item.mentionedArea + '. Verify the location or use a manual report.'
  }
  if (!channel.trim() || !area) return null
  const key = fieldKey({ target: item.target, channel, area, status: 'alive', hp: null })
  if (board.entries.some((row) => now - row.createdAt < fieldFreshness && fieldKey(row.data) === key)) {
    return 'This encounter was reported recently. Check its history or update it manually.'
  }
  return null
}

// The same public payload for manual and reviewed reports. No source text,
// image, confidence, captured time or review metadata enters the request.
export function fieldSubmission(
  input: Omit<FieldData, 'status'> & { status: string },
  review?: { item: Banner; active: boolean; verified: boolean; board: Sightings; now: number },
): { data: FieldData } | { error: string } {
  const { target, channel, area, status, landmark, hp } = input
  if (review) {
    const { item, active, verified, board, now } = review
    const issue = bannerIssue(item, active, channel, area, board, now)
    if (issue) return { error: issue }
    if (!verified || item.target !== target || status !== 'alive') {
      return { error: 'Verify the appearance, channel and location first.' }
    }
  }
  const result = fieldData.safeParse({
    target,
    channel,
    area,
    status,
    landmark: landmark?.trim() || undefined,
    hp,
  })
  return result.success
    ? { data: result.data }
    : { error: 'Check the channel, location and HP. Use plain text for the landmark.' }
}
