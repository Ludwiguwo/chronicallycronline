import { useState, type ChangeEvent } from 'react'
import { Download, FileUp, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Input, Modal } from '@/components/ui'
import { classNames } from '@/lib/classes'
import { silver } from '@/lib/format'
import { exportCSV, importCSV, totals, type Session } from './session'
import { useGrind } from './state'
import { dateLabel } from './common'

function download(name: string, data: string) {
  const blob = new Blob([data], { type: 'text/csv;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = 'grind-' + name + '.csv'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
export default function CsvDialog({ visible, close }: { visible: Session[]; close: () => void }) {
  const { region, sessions, save } = useGrind()
  const [preview, setPreview] = useState<ReturnType<typeof importCSV>>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    setError('')
    setPreview(undefined)
    if (!file) return
    if (file.size > 6000000) {
      setError('Use a CSV file no larger than 6 MB.')
      return
    }
    setBusy(true)
    try {
      setPreview(importCSV(await file.text(), region, sessions, classNames))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The file could not be read.')
    } finally {
      setBusy(false)
    }
  }
  function apply() {
    if (!preview?.sessions.length) return
    const ids = new Set(sessions.map((s) => s.id))
    const incoming = preview.sessions.filter((s) => !ids.has(s.id))
    if (!incoming.length) {
      setError('These sessions already exist.')
      return
    }
    if (!save(incoming)) return
    toast.success('Imported ' + incoming.length + ' session' + (incoming.length === 1 ? '' : 's') + '.', {
      description: 'Choose the matching region and date range to view them.',
    })
    close()
  }
  return (
    <Modal
      open
      onOpenChange={(state) => !state && close()}
      className="gr-dialog gr-detail"
      title="Import & export sessions"
      description="Back up your journal, or merge sessions from a CSV file. Imported rows never replace an existing ID."
    >
      <div className="stack">
        <div className="row">
          <Button disabled={!visible.length} onClick={() => download('filtered', exportCSV(visible))}>
            <Download size={15} />
            Current view ({visible.length})
          </Button>
          <Button disabled={!sessions.length} onClick={() => download('all', exportCSV(sessions))}>
            <Download size={15} />
            All regions ({sessions.length})
          </Button>
          <Button variant="ghost" onClick={() => download('template', exportCSV([]))}>
            CSV template
          </Button>
        </div>
        <hr />
        <Input type="file" accept=".csv,text/csv" label="Import CSV (up to 6 MB)" onChange={pick} disabled={busy} />
        <p className="gr-caption">
          Include <code>date</code> (YYYY-MM-DD or ISO timestamp), <code>spot</code> and <code>seconds</code> or{' '}
          <code>minutes</code>. Optional columns include <code>trash</code>, <code>price</code> per unit,{' '}
          <code>silver</code>, <code>costs</code> and <code>notes</code>. Blank region and activity default to {region}{' '}
          and grinding. Without an ID each import creates a new entry.
        </p>
        {error && (
          <p className="gr-loss" role="alert">
            {error}
          </p>
        )}
        {preview && (
          <>
            <div className="gr-between">
              <h3>
                <FileUp size={17} /> Import preview
              </h3>
              <span>
                {preview.sessions.length} new · {preview.duplicates} existing · {preview.errors.length} invalid
              </span>
            </div>
            {!!preview.errors.length && (
              <div role="alert" className="gr-warning">
                {preview.errors.slice(0, 4).map((msg) => (
                  <p key={msg}>{msg}</p>
                ))}
                {preview.errors.length > 4 && <span>and {preview.errors.length - 4} more</span>}
              </div>
            )}
            {!!preview.sessions.length && (
              <div className="table-scroll">
                <table className="data-table gr-table">
                  <thead>
                    <tr>
                      <th>First 5 new sessions</th>
                      <th>Date</th>
                      <th>Region</th>
                      <th>Net silver</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.sessions.slice(0, 5).map((s) => (
                      <tr key={s.id}>
                        <td>{s.spot}</td>
                        <td>{dateLabel(s.date)}</td>
                        <td>{s.region}</td>
                        <td>{silver(totals(s).net)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
        <div className="row">
          <Button onClick={apply} loading={busy} disabled={!preview?.sessions.length} variant="primary">
            <Upload size={15} />
            Import {preview?.sessions.length ?? ''} valid {preview?.sessions.length === 1 ? 'session' : 'sessions'}
          </Button>
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
        </div>
      </div>
    </Modal>
  )
}
