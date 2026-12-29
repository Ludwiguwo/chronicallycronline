import { useRef, useState } from 'react'
import ReactCrop, { type PercentCrop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'
import { Crop, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Modal, Tabs } from '@/components/ui'
import { compressPhoto } from './closet'
import { photosSchema, type Look } from './lookModel'
import { cropPixels, initialCrop } from './photoModel'

const shapes = [
  { value: 'cover', label: 'Cover · 5×6', aspect: 5 / 6 },
  { value: 'square', label: 'Square', aspect: 1 },
  { value: 'free', label: 'Free', aspect: undefined },
]

export function PhotoCrop({ look, index, edit }: { look: Look; index: number; edit: (l: Look) => void }) {
  const [open, show] = useState(false)
  const image = useRef<HTMLImageElement>(null)
  const [area, crop] = useState<PercentCrop>()
  const [shape, choose] = useState('cover')
  const aspect = shapes.find((s) => s.value === shape)?.aspect
  const reset = (value = shape) => {
    choose(value)
    const img = image.current
    if (img?.naturalWidth)
      crop(initialCrop(img.naturalWidth, img.naturalHeight, shapes.find((s) => s.value === value)?.aspect))
  }
  function apply() {
    try {
      const img = image.current
      if (!img || !area) return
      const box = cropPixels(img.naturalWidth, img.naturalHeight, area)
      if (!box) return toast.error('Choose a larger crop.')
      const canvas = document.createElement('canvas')
      canvas.width = box.width
      canvas.height = box.height
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error()
      ctx.drawImage(img, box.x, box.y, box.width, box.height, 0, 0, box.width, box.height)
      const photos = [...look.photos]
      photos[index] = compressPhoto(canvas)
      if (!photosSchema.safeParse(photos).success) return toast.error('Choose a smaller crop or remove a photo first.')
      edit({ ...look, photos })
      show(false)
    } catch {
      toast.error('Could not crop this photo.')
    }
  }
  return (
    <>
      <Button
        size="sm"
        onClick={() => {
          crop(undefined)
          show(true)
        }}
        aria-label={'Crop photo ' + (index + 1)}
      >
        <Crop />
        Crop
      </Button>
      <Modal
        open={open}
        onOpenChange={show}
        className="lk-crop-modal"
        title={'Crop photo ' + (index + 1)}
        description="Adjust the selection to frame this photo. Cropping updates this look only. You can undo it in the editor."
      >
        <div className="stack">
          <Tabs value={shape} onChange={reset} options={shapes} aria-label="Crop ratio" />
          <div className="lk-crop-stage">
            <ReactCrop
              crop={area}
              onChange={(_, percent) => crop(percent)}
              minHeight={12}
              minWidth={12}
              keepSelection
              aspect={aspect}
              ruleOfThirds
            >
              <img src={look.photos[index]} ref={image} alt={'Gallery photo ' + (index + 1)} onLoad={() => reset()} />
            </ReactCrop>
          </div>
          <div className="row lk-between">
            <Button size="sm" variant="ghost" onClick={() => reset()}>
              <RotateCcw />
              Reset selection
            </Button>
            <div className="row">
              <Button onClick={() => show(false)}>Cancel</Button>
              <Button variant="primary" onClick={apply} disabled={!area}>
                Apply crop
              </Button>
            </div>
          </div>
        </div>
      </Modal>
    </>
  )
}
