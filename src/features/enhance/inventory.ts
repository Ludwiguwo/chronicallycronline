import { z } from 'zod'
import { equipmentById, itemStages, weaponInfo } from './equipment'
import type { Attempt, Settings } from './simulation'

export const INVENTORY_LIMIT = 48
export const LABEL_LIMIT = 64
const pieceSchema = z
  .strictObject({
    id: z.string().regex(/^[A-Za-z0-9_-]{1,90}$/),
    gear: z.string().max(80),
    stage: z.int().min(-15).max(10),
    label: z
      .string()
      .trim()
      .min(1)
      .max(LABEL_LIMIT)
      .regex(/^[^\x00-\x1f\x7f]+$/),
    cls: z.string().min(1).max(50).optional(),
  })
  .refine((value) => {
    const piece = equipmentById.get(value.gear)
    if (!piece || !itemStages(piece).includes(value.stage)) return false
    return !value.cls || !!weaponInfo(piece)?.classes.includes(value.cls)
  })
export type KeptPiece = z.infer<typeof pieceSchema>
export const inventorySchema = z
  .array(pieceSchema)
  .max(INVENTORY_LIMIT)
  .refine((rows) => new Set(rows.map((item) => item.id)).size === rows.length)

let serial = 0
export function newCopyId() {
  return globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '_' + (++serial).toString(36)
}

/** A save, edit or deletion is limited to one known copy. Do not silently
 * overwrite that copy if a different tab changed it during an edit. */
export function editInventory(items: KeptPiece[], original?: KeptPiece, update?: KeptPiece) {
  if (!original) {
    if (!update || items.length >= INVENTORY_LIMIT || items.some((item) => item.id === update.id)) return
    const added = pieceSchema.safeParse(update)
    if (added.success) return [added.data, ...items]
    return
  }
  const index = items.findIndex((item) => item.id === original.id)
  const current = items[index]
  if (
    !current ||
    current.gear !== original.gear ||
    current.stage !== original.stage ||
    current.label !== original.label ||
    current.cls !== original.cls
  )
    return
  if (!update) return items.filter((item) => item.id !== original.id)
  if (update.id !== original.id || update.gear !== original.gear) return
  const parsed = pieceSchema.safeParse(update)
  if (!parsed.success) return
  const next = [...items]
  next[index] = parsed.data
  return next
}

export function nextStep(item: Pick<KeptPiece, 'gear' | 'stage'>) {
  return equipmentById.get(item.gear)?.steps.find((s) => s.target === item.stage + 1)
}

/** Inventory is about the actual tier. Failstacks, repair rules, Agris and
 * historical costs stay in the simulator. Per-tier overrides never travel
 * from a preceding tier to a new one. */
export function loadPiece(item: KeptPiece, settings: Settings): Settings | undefined {
  const step = nextStep(item)
  if (!step) return
  if (item.gear === settings.gear && step.target === settings.rank) return { ...settings }
  return {
    gear: item.gear,
    rank: step.target,
    stack: settings.stack,
    cron: settings.cron,
    artisan: settings.artisan,
    limit: settings.limit,
  }
}

export function attainedStage(rank: number, roll: Pick<Attempt, 'success' | 'drop'>) {
  return roll.success ? rank : roll.drop ? rank - 2 : rank - 1
}

export function advancePiece(
  item: KeptPiece,
  settings: Settings,
  roll: Pick<Attempt, 'success' | 'drop' | 'stackAfter'>,
) {
  if (item.gear !== settings.gear || nextStep(item)?.target !== settings.rank) return
  const after = { ...item, stage: attainedStage(settings.rank, roll) }
  const next = loadPiece(after, { ...settings, stack: roll.stackAfter })
  return { before: item, after, next }
}
export type PieceChange = NonNullable<ReturnType<typeof advancePiece>>
