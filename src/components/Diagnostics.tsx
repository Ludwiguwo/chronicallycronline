import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Copy, Info, MonitorCheck, RefreshCw, ScanText } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Collapsible } from 'radix-ui'
import { Button } from './ui'
import { copyText } from '@/lib/clipboard'
import { useRegion } from '@/lib/state'
import { TextReader } from '@/companion/ocr'

type Check = { title: string; label: string; help: string; supported: boolean }
function available(title: string, enabled: unknown, help: string, fallback = 'Unavailable'): Check {
  return { title, label: enabled ? 'Supported' : fallback, help, supported: !!enabled }
}
function browserChecks() {
  let storage = false
  try {
    storage = typeof window.localStorage?.getItem === 'function'
  } catch {
    /* disabled by browser policy */
  }
  const permission = typeof Notification === 'undefined' ? 'unavailable' : Notification.permission
  const notification =
    permission === 'granted'
      ? 'Allowed'
      : permission === 'denied'
        ? 'Blocked'
        : permission === 'default'
          ? 'Not requested'
          : 'Unavailable'
  return {
    display: { width: window.innerWidth, height: window.innerHeight, pixelRatio: window.devicePixelRatio },
    capabilities: [
      available(
        'Secure context',
        window.isSecureContext,
        'Use HTTPS or localhost for features that require a secure origin.',
      ),
      available(
        'Window capture',
        navigator.mediaDevices?.getDisplayMedia,
        'Use a screenshot or paste text when sharing is unavailable.',
      ),
      available(
        'Pinned overlay',
        'documentPictureInPicture' in window,
        'Allow pop-ups to use the standard floating window.',
        'Use pop-up',
      ),
      {
        title: 'Desktop notifications',
        label: notification,
        supported: permission === 'granted',
        help: 'Choose alerts in Boss Timer or Companion. Check site permissions if blocked.',
      },
      available(
        'Screen wake lock',
        navigator.wakeLock?.request,
        'A visible Companion tab can request this during a timed session.',
      ),
      available('Audio alerts', window.AudioContext, 'Interact with the page once to allow playback.'),
      available(
        'Spoken alerts',
        'speechSynthesis' in window,
        'An installed English voice is needed for spoken alerts.',
      ),
      available(
        'Browser storage',
        storage,
        'A private window or storage limit may prevent saves. Export backups regularly.',
      ),
      available(
        'Offline tools',
        'serviceWorker' in navigator && 'caches' in window,
        'Download the production version in Account & data.',
      ),
      available(
        'Clipboard',
        navigator.clipboard?.writeText,
        'Select and copy text manually when the browser blocks clipboard access.',
      ),
    ],
  }
}
type TestState = 'Not tested' | 'Testing' | 'Passed' | 'Check connection' | 'Unclear result'
export function Diagnostics() {
  const [checks, refresh] = useState(browserChecks)
  const [state, setState] = useState<TestState>('Not tested')
  const [report, show] = useState(false)
  const reader = useRef<TextReader | undefined>(undefined)
  const region = useRegion()
  const pending = state === 'Testing'
  const { display, capabilities } = checks
  const data = JSON.stringify(
    {
      application: 'ChronicallyCronline',
      platform: 'PC',
      region,
      display,
      capabilities: Object.fromEntries(capabilities.map((item) => [item.title, item.label])),
      englishTextSample: state,
    },
    null,
    2,
  )
  useEffect(
    () => () => {
      reader.current?.close()
      reader.current = undefined
    },
    [],
  )
  async function run() {
    if (pending) return
    setState('Testing')
    const text = 'Black Stone x45'
    const canvas = document.createElement('canvas')
    canvas.width = 680
    canvas.height = 120
    const context = canvas.getContext('2d')
    if (!context) {
      setState('Unclear result')
      return
    }
    context.fillStyle = 'white'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.fillStyle = 'black'
    context.font = '50px Arial'
    context.fillText(text, 36, 77)
    const worker = new TextReader()
    reader.current = worker
    const timer = window.setTimeout(() => {
      if (reader.current !== worker) return
      reader.current = undefined
      worker.close()
      setState('Check connection')
    }, 45000)
    try {
      const result = await worker.recognize(canvas, () => {})
      if (reader.current === worker) setState(result.text === text ? 'Passed' : 'Unclear result')
    } catch {
      if (reader.current === worker) setState('Check connection')
    } finally {
      clearTimeout(timer)
      if (reader.current === worker) reader.current = undefined
      worker.close()
    }
  }
  return (
    <div className="stack st-diagnostics">
      <section className="st-section panel">
        <h2>
          <MonitorCheck size={18} />
          Desktop tools
          <Button size="sm" onClick={() => refresh(browserChecks())}>
            <RefreshCw size={14} />
            Check again
          </Button>
        </h2>
        <div className="st-row">
          <div>
            <h3>
              PC · {region} · {display.width} × {display.height} · {display.pixelRatio}×
            </h3>
            <p className="cc-note">
              Browser window size and pixel ratio. Checking support does not request permissions or open a game window.
            </p>
          </div>
          <Button asChild>
            <Link to="/app">Open Companion</Link>
          </Button>
        </div>
        <div className="st-diagnostic-grid">
          {capabilities.map((c) => (
            <div key={c.title}>
              <div>
                <h3>{c.title}</h3>
                <small data-ok={c.supported}>
                  {c.supported ? <CheckCircle2 size={14} /> : <Info size={14} />}
                  {c.label}
                </small>
              </div>
              <p className="cc-note">{c.help}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="st-section panel">
        <h2>
          <ScanText size={18} />
          Text recognition
        </h2>
        <div className="st-row">
          <div>
            <h3>English sample</h3>
            <p className="cc-note">
              Read “Black Stone x45” on a generated image. The first run downloads the local OCR engine and language
              file. Nothing is captured or uploaded.
            </p>
          </div>
          <div className="row">
            <span className="cc-note" role="status">
              {state}
            </span>
            <Button loading={pending} onClick={run}>
              Test reader
            </Button>
          </div>
        </div>
      </section>
      <Collapsible.Root open={report} onOpenChange={show} className="st-section panel">
        <div className="st-row">
          <div>
            <h3>System info</h3>
            <p className="cc-note">
              Review the report before sharing. It includes the selected region, display size and check results. Account
              details, saved data and links are excluded.
            </p>
          </div>
          <div className="row">
            <Collapsible.Trigger asChild>
              <Button>{report ? 'Hide report' : 'View report'}</Button>
            </Collapsible.Trigger>
            <Button
              onClick={async () => {
                if (!(await copyText(data, 'System info copied'))) show(true)
              }}
            >
              <Copy size={15} />
              Copy system info
            </Button>
          </div>
        </div>
        <Collapsible.Content>
          <pre aria-label="System info" tabIndex={0}>
            {data}
          </pre>
        </Collapsible.Content>
      </Collapsible.Root>
    </div>
  )
}
