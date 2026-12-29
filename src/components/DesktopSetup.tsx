import { useState } from 'react'
import { AppWindow, Download } from 'lucide-react'
import { Button, Modal, Select } from '@/components/ui'
import { useDesktop, chooseLaunchPage, launchPages, requestInstall } from '@/lib/desktop'

const messages = {
  standalone: 'You’re already using the desktop app.',
  installed: 'Installed. Open ChronicallyCronline from your applications.',
  accepted: 'Finish installing in your browser, then open ChronicallyCronline from your applications.',
  dismissed: 'Installation canceled. You can try again from your browser menu.',
  failed: 'The install prompt couldn’t open. Try your browser menu.',
  prompting: 'Confirm the installation in your browser.',
  manual: '',
  ready: '',
}
export function DesktopSetup() {
  const [open, show] = useState(false)
  const [problem, warn] = useState(false)
  const { status, page } = useDesktop()
  const manual = ['manual', 'dismissed', 'failed'].includes(status)
  const ready = status === 'ready' || status === 'prompting'
  return (
    <>
      <Button
        onClick={() => {
          warn(false)
          show(true)
        }}
      >
        <AppWindow size={16} />
        Desktop app
      </Button>
      <Modal
        open={open}
        onOpenChange={show}
        title="Desktop app"
        description="Open ChronicallyCronline in its own window. Choose where to start when you launch it from your applications."
      >
        <div className="stack">
          <Select label="Start page" value={page} options={launchPages} onChange={(v) => warn(!chooseLaunchPage(v))} />
          {problem && (
            <div className="cc-error" role="alert">
              Allow site storage to save a start page.
            </div>
          )}
          <div className="cc-note">
            Saved in this browser for all profiles. Bookmarks and shared links still open their own pages.
          </div>
          {messages[status] && <div role="status">{messages[status]}</div>}
          {manual && (
            <div className="stack">
              <div>
                <h3>Chrome or Edge</h3>
                <p className="cc-note">
                  Use the install icon in the address bar or look for Install in the browser menu. If it’s missing,
                  check your installed apps.
                </p>
              </div>
              <div>
                <h3>Safari on macOS Sonoma or later</h3>
                <p className="cc-note">
                  Choose File → Add to Dock. Set your start page again inside the app if Safari uses separate storage.
                </p>
              </div>
            </div>
          )}
          <div className="cc-note">
            The app needs a connection for live data. Offline tools are a separate download in Settings → Account &amp;
            data on the production site.
          </div>
          <div className="row cc-actions-end">
            <Button onClick={() => show(false)} variant={ready ? 'ghost' : 'primary'}>
              Done
            </Button>
            {ready && (
              <Button variant="primary" loading={status === 'prompting'} onClick={requestInstall}>
                {status === 'ready' && <Download size={16} />}Install app
              </Button>
            )}
          </div>
        </div>
      </Modal>
    </>
  )
}
