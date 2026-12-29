import { z } from 'zod'
export const cleanCode = (value: string) => value.toUpperCase().replace(/[\s-]/g, '')
export const suggestionSchema = z.object({
  code: z
    .string()
    .transform(cleanCode)
    .pipe(z.string().regex(/^[A-Z0-9]{6,20}$/)),
  source: z.string().trim().min(2).max(130),
  reward: z.string().trim().min(1).max(120),
  end: z.union([z.literal(''), z.iso.date()]),
})
export const videoTopics = [
  'Guide',
  'New Player',
  'Class',
  'PvP',
  'Grinding',
  'Life Skills',
  'Gear Progression',
  'Bosses',
  'News & Patch',
  'Events',
  'Montage',
  'Entertainment',
  'Trailer',
  'Developer Update',
  'General',
] as const
export const languages = [
  'English',
  'German',
  'French',
  'Spanish',
  'Portuguese',
  'Russian',
  'Korean',
  'Japanese',
  'Chinese',
  'Turkish',
  'Thai',
  'Indonesian',
  'Other',
] as const
export function youtubeId(input: string) {
  try {
    const url = new URL(input.trim())
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null
    const host = url.hostname.replace(/^(www\.|m\.)/, '')
    const parts = url.pathname.split('/').filter(Boolean)
    let id: string | null = null
    if (host === 'youtu.be' && parts.length === 1) id = parts[0]
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (url.pathname === '/watch') id = url.searchParams.get('v')
      else if (['embed', 'shorts', 'live'].includes(parts[0]) && parts.length === 2) id = parts[1]
    }
    return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null
  } catch {
    return null
  }
}
export const videoSchema = z.object({
  id: z.string().regex(/^[a-zA-Z0-9_-]{11}$/),
  title: z.string().trim().min(2).max(130),
  genre: z.enum(videoTopics),
  language: z.enum(languages),
  character: z.string().trim().max(35),
})
