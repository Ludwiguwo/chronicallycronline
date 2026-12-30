import { useState, type ReactNode } from 'react'
import { FaCirclePlay, FaYoutube } from 'react-icons/fa6'
import { Button } from '@/components/ui'
import { Sheet } from './controls'
import './video.css'

export function PreviewVideo({
  id,
  children,
  title,
  play,
}: {
  id: string
  children?: ReactNode
  title: string
  play: (v: string) => void
}) {
  const [failed, fail] = useState(false)
  return (
    <Button variant="ghost" className="gt-video-preview" aria-label={'Watch ' + title} onClick={() => play(id)}>
      {!failed && (
        <img
          loading="lazy"
          referrerPolicy="no-referrer"
          alt=""
          src={'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg'}
          onError={() => fail(true)}
        />
      )}
      <FaCirclePlay />
      {children}
    </Button>
  )
}
export function WatchVideo({ id, title, close }: { id: string; title: string; close: () => void }) {
  return (
    <Sheet title={title} close={close} className="gt-video-sheet">
      <iframe
        title={title}
        src={'https://www.youtube-nocookie.com/embed/' + id}
        allow="fullscreen; picture-in-picture"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
      <a target="_blank" rel="noopener noreferrer" href={'https://youtu.be/' + id}>
        <FaYoutube />
        Watch on YouTube
      </a>
    </Sheet>
  )
}
