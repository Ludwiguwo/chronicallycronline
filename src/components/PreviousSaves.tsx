import { useState } from 'react'
import { toast } from 'sonner'
import { download } from '@/lib/download'
import { previousSaves } from '@/lib/previousSite'
import { Button, Modal } from './ui'

function read() {
  try {
    return previousSaves(localStorage)
  } catch {
    return undefined
  }
}

export function PreviousSaves() {
  const [records, refresh] = useState(read)
  const [open, show] = useState(false)
  const [busy, setBusy] = useState('')
  if (!records) return null
  const { receipts, backup } = records
  const count = Object.keys(backup.data).length
  if (!count && !receipts.length) return null
  function save() {
    const value = read()?.backup
    if (!value || !Object.keys(value.data).length) return toast.error('The previous saves are no longer available.')
    download('chronicallycronline-previous-site.json', JSON.stringify(value))
  }
  async function withdraw(id: string, key: string) {
    setBusy(id)
    try {
      if (localStorage.getItem(id) === null) return
      const res = await fetch('/api/grind-pool', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key }),
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(12000),
      })
      if (!res.ok || (await res.json()).ok !== true) throw new Error()
      localStorage.removeItem(id)
      toast.success('Sample withdrawn')
    } catch {
      toast.error('Could not confirm withdrawal. Your receipt stays on this device.')
    } finally {
      refresh(read())
      setBusy('')
    }
  }
  return (
    <div className="st-row">
      <div>
        <h3>Previous site</h3>
        <div className="cc-note">
          Old saves stay in this browser. You can download a private copy in the previous format. This version can’t
          restore that file.
        </div>
      </div>
      <div className="row">
        {!!count && <Button onClick={save}>Download old saves</Button>}
        {!!receipts.length && <Button onClick={() => show(true)}>Previous samples ({receipts.length})</Button>}
      </div>
      <Modal
        open={open && receipts.length > 0}
        onOpenChange={show}
        title="Previous samples"
        description="Withdraw an anonymous grind sample shared from this browser. This sends only its removal key and leaves your journal unchanged."
      >
        <div className="st-record-list">
          {receipts.map(({ id, key, label }, index) => (
            <div key={id}>
              <span>
                {index + 1}. {label}
              </span>
              <Button
                size="sm"
                variant="danger"
                loading={busy === id}
                disabled={!!busy}
                onClick={() => void withdraw(id, key)}
              >
                Withdraw sample
              </Button>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  )
}
