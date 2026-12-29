import { z } from 'zod'
import { accents } from '../lib/display'
const original = ['earnings', 'boss', 'loot', 'goals', 'buffs'] as const
export const widgets = [...original, 'league', 'combat', 'world', 'summary', 'chase'] as const
export { accents }
export const widgetNames = {
  earnings: 'Earnings',
  boss: 'Next boss',
  loot: 'Loot',
  goals: 'Goals',
  buffs: 'Buff timers',
  league: 'League rank',
  combat: 'Combat & EXP',
  world: 'Game time',
  summary: 'Recent summary',
  chase: 'League chase',
}
export const periods = ['1', '3', '7', '14', '30', 'since'] as const
const list = z
  .array(z.enum(widgets))
  .max(widgets.length)
  .refine((a) => a.length === new Set(a).size)
export const canvasSize = { width: 1200, height: 675 }
export const minPanel = { width: 235, height: 88 }
const hex = z.string().regex(/^#[0-9a-f]{6}$/i)
const int = z.int().nonnegative()
export const placementSchema = z
  .object({
    x: int,
    y: int,
    width: int.min(minPanel.width),
    height: int.min(minPanel.height),
    locked: z.boolean(),
    fade: z.boolean(),
    pinned: z.boolean().default(false),
    tint: hex.optional(),
    group: z.enum(['none', 'one', 'two', 'three']),
  })
  .refine((row) => row.x + row.width <= canvasSize.width && row.y + row.height <= canvasSize.height)
export type Placement = z.infer<typeof placementSchema>
export const overlaySchema = z
  .object({
    layout: z.enum(['list', 'board']).default('list'),
    panels: z.partialRecord(z.enum(widgets), placementSchema).default({}),
    snap: z.boolean().default(true),
    radius: int.max(24).default(10),
    proximity: int.max(100).default(12),
    color: hex.optional(),
    order: list.refine((a) => original.every((w) => a.includes(w))),
    hidden: list.refine((a) => a.length < widgets.length),
    accent: z.enum(['Amber', 'Jade', 'Frost', 'Rose', 'Pearl', 'Violet']),
    bossStyle: z.enum(['panel', 'art', 'pill', 'ledger']).default('panel'),
    followedBosses: z.boolean().default(false),
    clockStyle: z.enum(['row', 'pill']).default('row'),
    clockFormat: z.enum(['24', '12']).default('24'),
    rankPeriod: z.enum(['season', 'weekly', 'monthly']).default('season'),
    chaseBoard: z.enum(['region', 'rivals']).default('region'),
    chaseInSession: z.boolean().default(false),
    chaseCue: z.boolean().default(false),
    leagueStyle: z.enum(['compact', 'crest', 'strip']).default('compact'),
    fullSilver: z.boolean().default(false),
    inSession: z.boolean().default(false),
    summaryInSession: z.boolean().default(false),
    period: z.enum(periods).default('7'),
    since: z.union([z.literal(''), z.iso.date()]).default(''),
  })
  .refine((value) => value.order.some((w) => !value.hidden.includes(w)))
  .transform((value) => {
    // Keep custom ordering and visibility intact when a newer client introduces
    // more widgets. New ones start hidden until the player switches them on.
    const added = widgets.filter((w) => !value.order.includes(w))
    return { ...value, order: [...value.order, ...added], hidden: [...new Set([...value.hidden, ...added])] }
  })
export type OverlaySettings = z.infer<typeof overlaySchema>
export type Widget = (typeof widgets)[number]
export const defaultOverlay = overlaySchema.parse({ order: [...original], hidden: [], accent: 'Amber' })

export const overlayAccent = (v: OverlaySettings) => v.color ?? accents[v.accent]
const initial: Record<Widget, [number, number, number, number]> = {
  earnings: [25, 25, 350, 120],
  boss: [825, 25, 350, 150],
  loot: [25, 295, 350, 205],
  chase: [25, 520, 350, 130],
  goals: [825, 200, 350, 200],
  buffs: [825, 425, 350, 225],
  league: [425, 25, 350, 140],
  combat: [25, 165, 350, 115],
  world: [425, 550, 350, 100],
  summary: [425, 200, 350, 315],
}
export function geometry(o: OverlaySettings, key: Widget): Placement {
  const [x, y, width, height] = initial[key]
  return o.panels[key] ?? { x, y, width, height, locked: false, fade: false, pinned: false, group: 'none' }
}
export function setPanel(options: OverlaySettings, key: Widget, changes: Partial<Placement>): OverlaySettings {
  return { ...options, panels: { ...options.panels, [key]: { ...geometry(options, key), ...changes } } }
}
export function visibleWidgets(options: OverlaySettings) {
  return options.order.filter((key) => !options.hidden.includes(key))
}
export function setVisibility(options: OverlaySettings, key: Widget, visible: boolean) {
  const hidden = options.hidden.filter((k) => k !== key)
  if (!visible) hidden.push(key)
  return hidden.length === widgets.length ? options : { ...options, hidden }
}
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
function snap(v: number, active: boolean) {
  return active ? Math.round(v / 10) * 10 : Math.round(v)
}
// Every visible member of a linked group moves by exactly the same distance.
// A locked member or a board edge stops the group before a panel can go offscreen.
export function movePanel(o: OverlaySettings, key: Widget, dx: number, dy: number) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return o
  const anchor = geometry(o, key)
  const keys = visibleWidgets(o).filter(
    (k) => k === key || (anchor.group !== 'none' && geometry(o, k).group === anchor.group),
  )
  if (!keys.includes(key)) return o
  const rows = keys.map((k) => geometry(o, k))
  if (rows.some((r) => r.locked)) return o
  const x = clamp(
    snap(dx, o.snap),
    -Math.min(...rows.map((r) => r.x)),
    canvasSize.width - Math.max(...rows.map((r) => r.x + r.width)),
  )
  const y = clamp(
    snap(dy, o.snap),
    -Math.min(...rows.map((r) => r.y)),
    canvasSize.height - Math.max(...rows.map((r) => r.y + r.height)),
  )
  const panels = { ...o.panels }
  keys.forEach((k, i) => {
    const r = rows[i]
    panels[k] = { ...r, x: r.x + x, y: r.y + y }
  })
  return { ...o, panels }
}
export function resizePanel(o: OverlaySettings, key: Widget, dw: number, dh: number) {
  const item = geometry(o, key)
  if (item.locked || !Number.isFinite(dw) || !Number.isFinite(dh)) return o
  const width = clamp(item.width + snap(dw, o.snap), minPanel.width, canvasSize.width - item.x)
  const height = clamp(item.height + snap(dh, o.snap), minPanel.height, canvasSize.height - item.y)
  return setPanel(o, key, { width, height })
}
export function nearPanel(item: Placement, at: { x: number; y: number } | null, distance: number) {
  return !!(
    at &&
    item.fade &&
    at.x >= item.x - distance &&
    at.x <= item.x + item.width + distance &&
    at.y >= item.y - distance &&
    at.y <= item.y + item.height + distance
  )
}
