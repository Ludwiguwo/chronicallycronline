import { useEffect, useState } from 'react'
import { CloudDownload, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui'

const prefix = 'cronline-public-'
const script = '/offline-worker.js'
const supported = () =>
  import.meta.env.PROD && window.isSecureContext && 'serviceWorker' in navigator && 'caches' in window
type Installed = { name: string; bytes: number; files: number }

function own(worker: ServiceWorker | null) {
  return worker && new URL(worker.scriptURL).pathname === script ? worker : null
}
async function status(worker: ServiceWorker) {
  const info = await new Promise<Installed>((resolve, reject) => {
    const channel = new MessageChannel()
    const timer = setTimeout(() => {
      channel.port1.close()
      reject(new Error('Could not check the offline download.'))
    }, 5000)
    channel.port1.onmessage = (e) => {
      clearTimeout(timer)
      channel.port1.close()
      resolve(e.data)
    }
    worker.postMessage('cronline-status', [channel.port2])
  })
  if (!info.name?.startsWith(prefix) || !(await caches.has(info.name))) return null
  const cache = await caches.open(info.name)
  if ((await cache.keys()).length !== info.files) return null
  return info
}
async function current() {
  const registration = await navigator.serviceWorker.getRegistration('/')
  const worker = own(registration?.active ?? null)
  return worker ? status(worker) : null
}
async function download() {
  const previous = await navigator.serviceWorker.getRegistration('/')
  const existing = previous?.active ?? previous?.waiting ?? previous?.installing
  if (existing && !own(existing)) throw new Error('Another app is already installed on this address.')
  const registration = await navigator.serviceWorker.register(script, { scope: '/', updateViaCache: 'none' })
  const worker = registration.installing ?? registration.waiting ?? registration.active
  if (!worker) throw new Error('The offline download could not start.')
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(
      () => finish('The download is taking longer than expected. Reopen Settings to check it.'),
      120000,
    )
    function finish(message?: string) {
      clearTimeout(timer)
      worker!.removeEventListener('statechange', update)
      if (message) reject(new Error(message))
      else resolve()
    }
    function update() {
      if (worker!.state === 'activated' || worker!.state === 'installed') finish()
      else if (worker!.state === 'redundant')
        finish('Could not download all files. Check your connection and free storage.')
    }
    worker.addEventListener('statechange', update)
    update()
  })
  const info = await status(worker)
  if (!info) throw new Error('The offline copy is incomplete. Remove it and try again.')
  return info
}
async function remove() {
  const registration = await navigator.serviceWorker.getRegistration('/')
  if (registration && own(registration.active ?? registration.waiting ?? registration.installing)) {
    if (!(await registration.unregister())) throw new Error('Close other tabs and try again.')
  }
  const names = await caches.keys()
  await Promise.all(names.filter((name) => name.startsWith(prefix)).map((name) => caches.delete(name)))
}

export function OfflineTools() {
  const [installed, store] = useState<Installed | null>(null)
  const [busy, working] = useState(true)
  const [error, warn] = useState('')
  const available = supported()
  useEffect(() => {
    if (!available) return
    let active = true
    current()
      .then((info) => {
        if (active) store(info)
      })
      .catch(() => {
        if (active) warn('Check that your browser allows website storage.')
      })
      .finally(() => {
        if (active) working(false)
      })
    return () => {
      active = false
    }
  }, [available])
  async function change() {
    working(true)
    warn('')
    try {
      if (installed) {
        await remove()
        store(null)
        toast.success('Offline tools removed. Your saved progress remains on this device.')
      } else {
        store(await download())
        toast.success('Offline tools are ready on this device.')
      }
    } catch (e) {
      warn(e instanceof Error ? e.message : 'Check your connection and try again.')
    } finally {
      working(false)
    }
  }
  if (!import.meta.env.PROD) return null
  return (
    <div className="st-row" id="offline-tools">
      <div>
        <h3>Offline tools</h3>
        <div className="cc-note">
          {!available
            ? 'Use a browser with offline storage on HTTPS or localhost.'
            : installed
              ? 'Saved on this device · ' +
                (installed.bytes / 1048576).toFixed(1) +
                ' MiB. Open the site normally when offline.'
              : 'Keep the planners, guides, regional schedules and guest journal available without a connection. Includes all planner icons. About 27 MB.'}
        </div>
        {available && (
          <div className="cc-note">
            After an offline reload you work as a guest. Prices, news, recognition, community posts and account sync
            require the server.
          </div>
        )}
        {error && (
          <p role="alert" className="cc-error">
            {error}
          </p>
        )}
      </div>
      {available && (
        <Button disabled={busy} loading={busy} onClick={change}>
          {installed ? (
            <>
              <Trash2 size={15} />
              Remove download
            </>
          ) : (
            <>
              <CloudDownload size={15} />
              Download tools
            </>
          )}
        </Button>
      )}
    </div>
  )
}
