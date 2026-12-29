import { z } from 'zod'

// An allowlist for the optional stream link. There is deliberately no field for
// screenshots, account data, character or family names, or journal notes.
const amount = z.number().finite().min(-1e19).max(1e19)
const period = z.enum(['season', 'weekly', 'monthly'])
const count = z.int().nonnegative().max(1e9)
const label = z.string().trim().min(1).max(96)
const summaryRows = z.array(z.strictObject({ name: label, value: amount.nonnegative() })).max(3)
export const frameSchema = z.strictObject({
  elapsed: count,
  running: z.boolean(),
  accent: z.union([
    z.enum(['Amber', 'Jade', 'Frost', 'Rose', 'Pearl', 'Violet']),
    z.string().regex(/^#[a-fA-F0-9]{6}$/),
  ]),
  fullSilver: z.boolean(),
  spot: label.optional(),
  amounts: z.strictObject({ net: amount, trash: count }).optional(),
  drops: z
    .array(z.strictObject({ item: label, quantity: count }))
    .max(8)
    .optional(),
  goal: amount.nonnegative().optional(),
  goals: z
    .array(
      z.strictObject({
        label,
        kind: z.enum(['silver', 'item', 'junk', 'kills', 'minutes', 'exp']),
        value: amount.nonnegative(),
        target: amount.positive(),
        completed: count,
      }),
    )
    .max(8)
    .optional(),
  combat: z
    .strictObject({
      level: count.min(1).max(75),
      gained: z.number().min(0).max(100),
      current: z.number().min(0).max(100),
      kills: count,
    })
    .optional(),
  summary: z
    .strictObject({
      period: label,
      net: amount,
      runs: count,
      seconds: amount.nonnegative(),
      top: summaryRows,
      tracked: summaryRows,
    })
    .optional(),
  boss: z
    .strictObject({
      names: z.array(label).min(1).max(4),
      inSeconds: count,
      style: z.enum(['panel', 'art', 'pill']).optional(),
    })
    .optional(),
  world: z.strictObject({ format: z.enum(['12', '24']), style: z.enum(['row', 'pill']) }).optional(),
  league: z
    .strictObject({ rank: count, players: count, gap: amount.nonnegative().optional(), period: period.optional() })
    .optional(),
  chase: z
    .strictObject({
      rank: count.positive(),
      projected: count.positive(),
      players: count.positive(),
      period,
      board: z.enum(['region', 'rivals']),
      gap: amount.positive().optional(),
    })
    .refine((v) => v.rank <= v.players && v.projected <= v.players)
    .optional(),
})
export const maxAge = 3 * 60 * 1000
export const liveLimit = 12 * 60 * 60 * 1000
export const readId = /^[A-Za-z0-9_-]{32}$/
