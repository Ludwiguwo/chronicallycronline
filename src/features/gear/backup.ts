import { z } from 'zod'
import { initialLibrary, maxBuilds } from './build'
import { bracketInputsSchema, bracketKey } from './bracketInputs'
import { sorting } from './equipmentSelection'
import { loadoutKey, loadoutKinds, loadoutLimit, readShelf, saveShelf, type LoadoutKind } from './loadoutPresets'
import { librarySchema, scenarioSchema } from './validation'

const name = z.string().trim().min(1).max(190)
const favorites = z
  .array(name)
  .max(500)
  .refine((values) => new Set(values).size === values.length)
const id = z
  .string()
  .regex(/^[a-zA-Z0-9_-]{1,80}$/)
  .refine((value) => !Object.hasOwn(Object.prototype, value))

function shelfSchema(kind: LoadoutKind) {
  return z
    .strictObject({
      entries: z.array(z.strictObject({ id, doc: z.unknown() })).max(loadoutLimit),
      // Validate the original keys before the record parser discards reserved keys.
      links: z
        .unknown()
        .refine(
          (value) =>
            !!value &&
            typeof value === 'object' &&
            !Array.isArray(value) &&
            Object.keys(value).length <= maxBuilds &&
            !Object.hasOwn(value, '__proto__'),
        )
        .pipe(z.record(id, id)),
    })
    .transform((raw, ctx) => {
      // The usual reader salvages valid entries in a damaged local record.
      // During restore, never replace an existing shelf with a partial one.
      const shelf = readShelf(raw, kind, initialLibrary.builds[0])
      if (
        shelf.entries.length !== raw.entries.length ||
        Object.keys(shelf.links).length !== Object.keys(raw.links).length
      ) {
        ctx.addIssue({ code: 'custom', message: 'Invalid preset or missing preset link' })
        return z.NEVER
      }
      return saveShelf(shelf, kind)
    })
}

export const gearEntries: Record<string, z.ZodType> = {
  'gear.builds.v1': librarySchema,
  'gear.target.pve': scenarioSchema.refine((s) => !s.pvp),
  'gear.target.pvp': scenarioSchema.refine((s) => s.pvp),
  [bracketKey]: bracketInputsSchema,
  'gear.crystals.animation': z.boolean(),
  'gear.equipment.sort': z.enum(sorting),
  'gear.lightstone-favorites.v1': favorites,
  'gear.rail.favorites': favorites,
  'gear.stat-display.v1': z.strictObject({
    score: z.boolean(),
    species: z.enum(['none', 'kama', 'demi', 'human', 'edania']),
    adventure: z.boolean(),
  }),
  ...Object.fromEntries(loadoutKinds.map((kind) => [loadoutKey(kind), shelfSchema(kind)])),
}
