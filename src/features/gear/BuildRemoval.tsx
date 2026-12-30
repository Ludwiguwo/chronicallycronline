import { Button, Modal } from '@/components/ui'
import { usePlanner } from './shared'

export function BuildRemoval({ id, temporary = false, close }: { id: string; temporary?: boolean; close: () => void }) {
  const { library, remove } = usePlanner()
  const build = library.builds.find((row) => row.id === id)
  const detail = !build
    ? 'This build is no longer available.'
    : [
        temporary
          ? 'Remove ' + build.name + ' from the comparison? Your saved builds will stay unchanged.'
          : 'This permanently deletes ' + build.name + ' from your saved builds. Saved presets stay in the library.',
        library.builds.length === 1 ? 'An empty build will take its place.' : '',
      ]
        .join(' ')
        .trim()
  return (
    <Modal open onOpenChange={(open) => !open && close()} title="Delete build?" description={detail}>
      <div className="gear-actions">
        <Button onClick={close}>Cancel</Button>
        <Button
          variant="danger"
          disabled={!build}
          onClick={() => {
            if (remove(id) !== false) close()
          }}
        >
          Delete build
        </Button>
      </div>
    </Modal>
  )
}
