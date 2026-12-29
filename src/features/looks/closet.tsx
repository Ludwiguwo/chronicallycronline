import { useMemo, useState } from 'react'
import { Download, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui'
import { setSaved, useSaved } from '@/lib/state'
import { download, fileName, newId, sizeOf } from './common'
import { lookRecord, photosSchema, readLook, type Look, type LookRecord } from './lookModel'

const imageKey = (id: string) => 'looks:photos:' + id
export const albumRoot = '/beauty-album'
export const wardrobeRoot = '/dressing-room'
export const starterPath = (n: string) => n.toLowerCase().replaceAll(' ', '-')
export const starterArt = (n: string) => '/looks/' + starterPath(n) + '.webp'

export function usePhotos(id?: string) {
  const [images] = useSaved<string[]>(imageKey(id || 'none'), [])
  return useMemo(() => (id && photosSchema.safeParse(images).success ? images : []), [id, images])
}

export function useCloset() {
  const [value, set] = useSaved<LookRecord[]>('looks:closet', [])
  const records = useMemo(
    () => (Array.isArray(value) ? value.filter((r) => lookRecord.safeParse(r).success) : []),
    [value],
  )
  const save = (look: Look, replace?: string) => {
    const data = readLook(look)
    if (!data) {
      toast.error('Choose a name and a valid look with up to three photos.')
      return
    }
    const id = replace || newId()
    const item = { id, updated: Date.now(), look: { ...data, photos: [] } }
    const next = [item, ...records.filter((r) => r.id !== id)]
    if (sizeOf(next) > 445 * 1024) {
      toast.error('Your closet is full. Export and remove an older look first.')
      return
    }
    // Separate image records keep photos out of every edit to the closet index.
    setSaved(imageKey(id), data.photos)
    set(next)
    toast.success(replace ? 'Saved changes' : 'Added to My looks')
    return id
  }
  const remove = (id: string) => {
    set(records.filter((entry) => entry.id !== id))
    setSaved(imageKey(id), [])
    toast.success('Removed from My looks')
  }
  return { records, save, remove }
}

export function ImportLook({ onRead, onInvalid }: { onRead: (look: Look) => void; onInvalid?: () => void }) {
  const [busy, working] = useState(false)
  const read = async (file: File) => {
    working(true)
    try {
      if (file.size > 110 * 1024) throw new Error()
      const look = readLook(JSON.parse(await file.text()))
      if (!look) throw new Error()
      onRead(look)
    } catch {
      if (onInvalid) onInvalid()
      else toast.error('Choose a ChronicallyCronline look JSON file. Native game files cannot be rendered.')
    } finally {
      working(false)
    }
  }
  return (
    <Button asChild size="sm">
      <label className="lk-upload">
        <Upload />
        {busy ? 'Reading…' : 'Import JSON'}
        <input
          type="file"
          className="sr-only"
          aria-label="Import look JSON"
          disabled={busy}
          accept=".json,application/json"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void read(file)
            e.target.value = ''
          }}
        />
      </label>
    </Button>
  )
}
export function ExportLook({ look }: { look: Look }) {
  return (
    <Button
      size="sm"
      disabled={!look.title.trim()}
      onClick={() =>
        download(
          new Blob([JSON.stringify(look, null, 2)], { type: 'application/json' }),
          fileName(look.title) + '.look.json',
        )
      }
    >
      <Download />
      Export JSON
    </Button>
  )
}

// Normalize image metadata, dimensions and format before persisting a photo.
// Reserve enough room for two more images and the complete preset on a board.
export function compressPhoto(source: HTMLCanvasElement | ImageBitmap) {
  const canvas = document.createElement('canvas')
  const ratio = Math.min(1, 930 / Math.max(source.width, source.height))
  for (let size = ratio; size >= ratio * 0.23; size *= 0.76) {
    canvas.width = Math.max(1, Math.round(source.width * size))
    canvas.height = Math.max(1, Math.round(source.height * size))
    const ctx = canvas.getContext('2d')
    if (!ctx) break
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
    for (const quality of [0.91, 0.79, 0.64, 0.48]) {
      const url = canvas.toDataURL('image/webp', quality)
      if (url.startsWith('data:image/webp;base64,') && url.length <= 31000) return url
    }
  }
  throw new Error('Cannot encode image')
}
export async function uploadPhoto(file: File) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024)
    throw new Error('Unsupported file')
  const bitmap = await createImageBitmap(file)
  try {
    if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > 24000000)
      throw new Error('Unsupported dimensions')
    return compressPhoto(bitmap)
  } finally {
    bitmap.close()
  }
}
