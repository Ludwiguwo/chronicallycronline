import { z } from 'zod'
import { tierSchema } from './tierModel'

export type CreatorLinks = { youtube?: string; discord?: string }

// Match the complete input before constructing a new URL on a fixed origin.
// URL parsing alone would normalize stray slashes, escapes and dot segments.
const channel =
  /^https:\/\/(?:www\.)?youtube\.com\/(@[A-Za-z0-9][A-Za-z0-9._-]{1,28}[A-Za-z0-9]|channel\/UC[A-Za-z0-9_-]{22})\/?$/
const profile = /^https:\/\/discord\.com\/users\/([1-9][0-9]{16,19})\/?$/
export function readCreatorLinks(input: unknown): CreatorLinks | undefined {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return
  const { youtube, discord } = input as Record<string, unknown>
  const path = typeof youtube === 'string' && channel.exec(youtube)?.[1]
  const user = typeof discord === 'string' && profile.exec(discord)?.[1]
  if (!path && !user) return
  const links: CreatorLinks = {}
  if (path) links.youtube = 'https://www.youtube.com/' + path
  if (user) links.discord = 'https://discord.com/users/' + user
  return links
}

// External links belong to a specific publication. The local tier schema
// deliberately strips them when saving copies, importing or sharing snapshots.
export const publishedTierSchema = tierSchema.safeExtend({
  creatorLinks: z.unknown().transform(readCreatorLinks).optional(),
})
