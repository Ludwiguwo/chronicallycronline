import { lazy, Suspense } from 'react'
import { useLocation } from 'react-router-dom'
import { useProfile } from '@/lib/state'
import './common.css'

const Album = lazy(() => import('./album'))
const Wardrobe = lazy(() => import('./wardrobe'))
const Tiers = lazy(() => import('./tiers'))
const Patches = lazy(() => import('./patches'))

export default function Looks() {
  const section = useLocation().pathname.split('/')[1]
  const profile = useProfile()
  const Feature =
    section === 'tier-list'
      ? Tiers
      : section === 'patch-notes'
        ? Patches
        : section === 'dressing-room'
          ? Wardrobe
          : Album
  return (
    <Suspense
      fallback={
        <p className="muted" role="status">
          Loading…
        </p>
      }
    >
      <Feature key={profile?.id || 'guest'} />
    </Suspense>
  )
}
