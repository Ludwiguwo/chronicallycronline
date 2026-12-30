import type { z } from 'zod'
import type { featuredPost, playerFields } from '@/data/player-model.mjs'

export type PlayerFields = z.infer<typeof playerFields>
export type FeaturedPost = z.infer<typeof featuredPost>
export type Showcase = {
  userId: string
  family: string
  profile: (PlayerFields & { revision: string }) | null
  ids: string[]
  choices: FeaturedPost[]
}
export type PlayerPage = PlayerFields & { family: string; posts: FeaturedPost[]; mine: boolean; workshop?: string }

export const playerPath = (handle: string) => '/player/' + encodeURIComponent(handle)
export function featuredPath({ kind, id }: { kind: string; id: string }) {
  const post = encodeURIComponent(id)
  if (kind === 'guides') return '/guides/post/' + post
  if (kind === 'class-tiers') return '/tier-list/view/' + post
  if (kind === 'beauty-album') return '/beauty-album/preset/post-' + post
  if (kind === 'grind-spots') return '/grind-tracker/discover?spot=' + post
  return null
}
