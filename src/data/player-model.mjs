import { z } from 'zod'
import { classNames } from '../lib/classes.ts'
import { creatorChannel } from '../lib/channels.mjs'

export const maxFeatured = 12
export const playerHandle = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^(?=.{3,30}$)[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use 3–30 letters a–z or digits with single hyphens between words.')
export const featuredKinds = {
  guides: 'Guide',
  'class-tiers': 'Tier list',
  'beauty-album': 'Beauty album',
  'grind-spots': 'Grind spot',
}
const text = z
  .string()
  .trim()
  .regex(/^[^\x00-\x1F\x7F-\x9F\u202A-\u202E\u2066-\u2069]*$/, 'Use plain text without control characters.')
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/)
export const featuredPost = z.strictObject({
  id,
  kind: z.enum(Object.keys(featuredKinds)),
  title: text.min(1).max(100),
  region: z.string().min(2).max(5),
  created: z.int().positive(),
})
export const playerFields = z.strictObject({
  handle: playerHandle,
  className: z.enum(['', ...classNames]),
  bio: text.max(240, 'Keep the introduction under 241 characters.'),
  channel: z
    .string()
    .trim()
    .max(200)
    .refine(
      (url) => !url || !!creatorChannel(url),
      'Enter a direct Twitch, YouTube or CHZZK channel link without a query or fragment.',
    )
    .transform((url) => creatorChannel(url)?.url ?? ''),
})
export const publishPlayer = playerFields.extend({
  userId: z.uuid(),
  family: z.string().min(1).max(40),
  revision: z.uuid().nullable(),
  confirm: z.literal('publish'),
  picks: z
    .array(featuredPost.pick({ id: true, created: true }))
    .max(maxFeatured)
    .refine((rows) => new Set(rows.map((p) => p.id)).size === rows.length, 'Select each post only once.'),
})
export const unpublishPlayer = z.strictObject({
  userId: z.uuid(),
  revision: z.uuid(),
  confirm: z.literal('unpublish'),
})
