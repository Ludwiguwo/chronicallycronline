import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Tooltip } from 'radix-ui'
import { Toaster } from 'sonner'
import './styles/base.css'
import './styles/shell.css'
import { initialize } from '@/lib/state'
import { initializeDesktop } from '@/lib/desktop'
import App from './App'
import { previousRoute } from '@/lib/previousSite'

if (location.pathname === '/' && !location.search) {
  const destination = previousRoute(location.hash)
  if (destination) history.replaceState(history.state, '', destination)
}

const root = createRoot(document.getElementById('root')!)
if (location.pathname.replace(/\/$/, '') === '/overlay') {
  document.documentElement.classList.add('obs')
  void import('@/companion/Stream').then(({ BrowserSource }) => root.render(<BrowserSource />))
} else {
  initializeDesktop()
  void initialize()
  root.render(
    <BrowserRouter>
      <Tooltip.Provider delayDuration={350}>
        <App />
        <Toaster
          theme="dark"
          position="bottom-right"
          closeButton
          visibleToasts={4}
          toastOptions={{ style: { fontFamily: 'var(--font)' } }}
        />
      </Tooltip.Provider>
    </BrowserRouter>,
  )
}
