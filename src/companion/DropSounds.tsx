import { lazy, Suspense, useState } from 'react'
import { Volume2 } from 'lucide-react'
import { Button, Modal } from '@/components/ui'
import { useProfile } from '@/lib/state'
import { stopSound, unlockSound } from '@/lib/soundLibrary'
import { useDropConfig } from './dropAlerts'

const Options = lazy(() => import('./SoundOptions'))
export function DropSounds({ compact = false }: { compact?: boolean }) {
  const { settings } = useDropConfig()
  const [open, show] = useState(false)
  const owner = useProfile()?.id ?? 'guest'
  const n = settings.rules.filter((r) => r.enabled).length + Number(settings.live && settings.flash.enabled)
  return (
    <>
      <Button
        size={compact ? 'sm' : 'md'}
        onClick={() => {
          unlockSound()
          show(true)
        }}
        aria-label="Drop sounds"
      >
        <Volume2 size={15} /> Drop sounds{settings.enabled && n ? ' · ' + n : ''}
      </Button>
      {open && (
        <Modal
          open
          title="Drop sounds"
          className="cr-sounds"
          onOpenChange={(v) => {
            if (!v) stopSound(owner)
            show(v)
          }}
          description="The first matching rule plays once per batch in Companion. Editing quantities or prices stays silent."
        >
          <Suspense fallback={<p role="status">Opening sound settings…</p>}>
            <Options key={owner} owner={owner} />
          </Suspense>
        </Modal>
      )}
    </>
  )
}
