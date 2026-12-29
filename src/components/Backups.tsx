import { useRef, useState } from 'react'
import { Download, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { backupData, moveSaved, useAuth, useProfile } from '@/lib/state'
import { download } from '@/lib/download'
import { shortDate } from '@/lib/format'
import { Button, Check, Modal } from './ui'
import type { RestorePlan } from '@/lib/backup'

type Review = {
  plan: RestorePlan
  source: unknown
  replace: boolean
  original: Record<string, unknown>
  planRestore: typeof import('@/lib/backup').planRestore
}
const records = (n: number) => n + (n === 1 ? ' record' : ' records')
function exportBackup() {
  const backup = backupData()
  download('cronline-' + backup.exportedAt.slice(0, 10) + '.json', JSON.stringify(backup, null, 2))
}
export function Backups() {
  const input = useRef<HTMLInputElement>(null)
  const [loading, setLoading] = useState(false)
  const owner = useProfile()?.id ?? 'guest'
  const [review, setReview] = useState<Review>()
  const [changed, setChanged] = useState(false)
  const { source, plan, replace = false } = review ?? {}
  const revision = useRef(0)
  async function prepare(file: File | undefined, overwrite = false) {
    const version = ++revision.current
    setLoading(true)
    try {
      if (file && file.size > 30 * 1024 * 1024) throw new Error('The file is larger than 30 MB.')
      const { planRestore } = await import('@/lib/backup')
      const raw = file ? JSON.parse(await file.text()) : source
      if (version !== revision.current || owner !== (useAuth.getState().profile?.id ?? 'guest')) return
      const original = backupData().data
      const next = planRestore(raw, original, overwrite, owner)
      setReview({ source: raw, plan: next, replace: overwrite, original, planRestore })
      setChanged(false)
    } catch (e) {
      toast.error(
        e instanceof SyntaxError
          ? 'The file isn’t valid JSON.'
          : e instanceof Error
            ? e.message
            : 'Couldn’t open this backup.',
      )
    } finally {
      if (version === revision.current) setLoading(false)
    }
  }
  const close = () => {
    revision.current++
    setLoading(false)
    setReview(undefined)
    setChanged(false)
  }
  function restore() {
    if (!review || !plan || loading || plan.owner !== (useAuth.getState().profile?.id ?? 'guest')) return
    try {
      const current = backupData().data
      const next = review.planRestore(source, current, replace, owner)
      // Another tab can create a matching record, change an overwrite target,
      // or add a new bucket to the journal while this dialog is open.
      if (
        next.ready.length !== plan.ready.length ||
        plan.ready.some(
          ([key], i) =>
            next.ready[i][0] !== key || JSON.stringify(current[key]) !== JSON.stringify(review.original[key]),
        )
      ) {
        setReview({ ...review, plan: next, original: current })
        setChanged(true)
        return
      }
      if (replace) exportBackup()
      if (!moveSaved(next.ready, 'Unable to restore the backup.')) return
      toast.success('Restored ' + records(next.ready.length))
      close()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to review the current saves.')
    }
  }
  return (
    <>
      <div className="row">
        <Button onClick={exportBackup}>
          <Download size={15} />
          Export backup
        </Button>
        <Button loading={loading} onClick={() => input.current?.click()}>
          <Upload size={15} />
          Restore
        </Button>
      </div>
      <input
        type="file"
        accept=".json,application/json"
        hidden
        ref={input}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void prepare(file)
        }}
      />
      <Modal
        open={!!plan && plan.owner === owner}
        onOpenChange={(v) => !v && close()}
        title="Review backup"
        description={
          plan ? 'Saved ' + shortDate(plan.date, true) + ' · ' + records(plan.ready.length) + ' ready to restore.' : ''
        }
      >
        {plan && (
          <div className="stack">
            <p className="cc-note">
              Restores supported builds, sessions, favorites, checklists and preferences. Live timers, public posts,
              incompatible settings and conflict copies stay out of the import.
            </p>
            <Check
              label="Replace matching saves and download the current backup first"
              disabled={loading}
              checked={replace}
              onChange={(value) => void prepare(undefined, value)}
            />
            {changed && (
              <p role="alert" className="cc-error">
                Your saves changed during review. No records were restored. Check the updated list before continuing.
              </p>
            )}
            <div className="st-record-list">
              {plan.ready.map(([key]) => (
                <div key={key}>
                  <span>{key}</span>
                  <b>Restore</b>
                </div>
              ))}
              {plan.existing.map((key) => (
                <div key={key}>
                  <span>{key}</span>Keep current
                </div>
              ))}
              {plan.skipped.map((key) => (
                <div key={key}>
                  <span>{key}</span>Unsupported or invalid
                </div>
              ))}
            </div>
            {replace && <p className="cc-note">A restored grind journal replaces the entire journal across regions.</p>}
            <div className="row cc-actions-end">
              <Button onClick={close}>Cancel</Button>
              <Button variant="primary" loading={loading} disabled={!plan.ready.length} onClick={restore}>
                Restore {records(plan.ready.length)}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  )
}
