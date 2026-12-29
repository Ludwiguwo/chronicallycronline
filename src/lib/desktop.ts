import { create } from 'zustand'

export const launchPages = [
  { value: '/app', label: 'Companion' },
  { value: '/', label: 'Home' },
  { value: '/boss-timer', label: 'Boss Timer' },
  { value: '/market', label: 'Central Market' },
  { value: '/character/default', label: 'Gear Planner' },
  { value: '/grind-tracker/user/summary', label: 'Grind Tracker' },
]
const key = 'cronline.launch-page'
const knownPage = (input: string | null) => launchPages.find(({ value }) => value === input)?.value
function readLaunchPage() {
  try {
    return knownPage(localStorage.getItem(key)) ?? launchPages[0].value
  } catch {
    return launchPages[0].value
  }
}

type InstallOffer = Event & {
  prompt: () => Promise<unknown>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
type Status = 'manual' | 'ready' | 'prompting' | 'accepted' | 'dismissed' | 'installed' | 'standalone' | 'failed'
export const useDesktop = create<{ status: Status; page: string }>(() => ({
  status: 'manual',
  page: launchPages[0].value,
}))
let offer: InstallOffer | undefined

export function chooseLaunchPage(page: string) {
  if (!knownPage(page)) return false
  try {
    localStorage.setItem(key, page)
    useDesktop.setState({ page })
    return true
  } catch {
    return false
  }
}

export function initializeDesktop() {
  const page = readLaunchPage()
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches
  // Only the manifest launch may use a preference. Leave explicit links, callbacks and ordinary tabs alone.
  if (standalone && location.pathname === '/' && location.search === '?launch=desktop' && !location.hash) {
    history.replaceState(history.state, '', page)
  }
  useDesktop.setState({ page, status: standalone ? 'standalone' : 'manual' })
  window.addEventListener('storage', (event) => {
    if (event.key === key || event.key === null) useDesktop.setState({ page: readLaunchPage() })
  })
  if (standalone) return
  window.addEventListener('beforeinstallprompt', (event) => {
    const next = event as InstallOffer
    if (typeof next.prompt !== 'function' || !next.userChoice) return
    event.preventDefault()
    offer = next
    useDesktop.setState({ status: 'ready' })
  })
  window.addEventListener('appinstalled', () => {
    offer = undefined
    useDesktop.setState({ status: 'installed' })
  })
}

export async function requestInstall() {
  if (!offer) return
  // A browser offer can be consumed only once, and only from a user gesture.
  const current = offer
  offer = undefined
  useDesktop.setState({ status: 'prompting' })
  let status: Status
  try {
    await current.prompt()
    status = (await current.userChoice).outcome
  } catch {
    status = 'failed'
  }
  // appinstalled or a fresh offer can arrive before userChoice settles.
  if (useDesktop.getState().status === 'prompting') useDesktop.setState({ status })
}
