import { useState } from 'react'
import { Accordion } from 'radix-ui'
import { ChevronDown, Download, GitCompareArrows } from 'lucide-react'
import { toast } from 'sonner'
import { errorMessage } from '@/lib/api'
import { download } from '@/lib/download'
import { resolveConflict, type SaveConflict } from '@/lib/state'
import { Button, Modal } from './ui'

function displayKey(key: string) {
  const labels: Record<string, string> = {
    'grind.timer.v1': 'Session timer',
    'looks:closet': 'Saved characters',
    region: 'PC region',
    'gear.builds.v1': 'Saved builds',
    'home.shortcuts': 'Quick tools',
  }
  if (Object.hasOwn(labels, key)) return labels[key]
  return key
    .replace(/^companion\.draft\./, 'Draft · ')
    .replace(/^companion\.unfinished\./, 'Unfinished runs · ')
    .replace(/^grind\.sessions\./, 'Journal · ')
    .replace(/[.:]/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
}

function preview(value: unknown) {
  if (value === undefined) return 'No saved entry'
  const text = JSON.stringify(value, null, 2)
  return text.length > 3500 ? text.slice(0, 3500) + '\n… Download both copies to see the rest.' : text
}

export function ConflictReview({ conflict }: { conflict: SaveConflict }) {
  const [open, show] = useState(false)
  const [choice, choose] = useState<'local' | 'server'>()
  const [busy, saving] = useState(false)
  const { local, server } = conflict
  const close = () => {
    show(false)
    choose(undefined)
  }
  function exportCopies() {
    const data = { exportedAt: new Date().toISOString(), device: local, account: server }
    download('cronline-comparison.json', JSON.stringify(data, null, 2))
  }
  async function confirm() {
    if (!choice || busy) return
    saving(true)
    try {
      await resolveConflict(conflict, choice)
      toast.success('Account synced')
      close()
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      saving(false)
    }
  }
  return (
    <>
      <Button onClick={() => show(true)}>
        <GitCompareArrows size={16} />
        Review changes
      </Button>
      <Modal
        open={open}
        onOpenChange={(v) => !v && !busy && close()}
        className="st-compare"
        title="Choose which changes to keep"
        description="Another device saved changes. Compare the entries first. Your choice applies to every entry shown here."
      >
        <div className="stack">
          <div className="st-compare-columns">
            <strong>This device</strong>
            <strong>Account</strong>
          </div>
          <Accordion.Root type="multiple" className="st-conflict-list" defaultValue={[local[0].key]}>
            {local.map((entry, i) => (
              <Accordion.Item key={entry.key} value={entry.key}>
                <Accordion.Header>
                  <Accordion.Trigger>
                    {displayKey(entry.key)}
                    <ChevronDown size={16} />
                  </Accordion.Trigger>
                </Accordion.Header>
                <Accordion.Content className="st-compare-columns">
                  <pre tabIndex={0} aria-label="This device">
                    {preview(entry.value)}
                  </pre>
                  <pre tabIndex={0} aria-label="Account copy">
                    {preview(server[i].value)}
                  </pre>
                </Accordion.Content>
              </Accordion.Item>
            ))}
          </Accordion.Root>
          <div className="row">
            <Button variant="ghost" size="sm" onClick={exportCopies}>
              <Download size={15} />
              Download both copies
            </Button>
            <span className="cc-note">The comparison file may contain private notes.</span>
          </div>
          {choice ? (
            <>
              <p role="status">
                {choice === 'local'
                  ? 'Replace these account entries with this device’s changes?'
                  : 'Replace these local changes with the account copy?'}{' '}
                The other copy will be discarded.
              </p>
              <div className="row cc-actions-end">
                <Button disabled={busy} onClick={() => choose(undefined)}>
                  Back
                </Button>
                <Button variant="danger" loading={busy} onClick={confirm}>
                  {choice === 'local' ? 'Replace account entries' : 'Replace local entries'}
                </Button>
              </div>
            </>
          ) : (
            <div className="row cc-actions-end">
              <Button variant="ghost" onClick={close}>
                Decide later
              </Button>
              <Button onClick={() => choose('local')}>Keep this device</Button>
              <Button onClick={() => choose('server')}>Keep account copy</Button>
            </div>
          )}
        </div>
      </Modal>
    </>
  )
}
