import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { Download, ImageDown, ShieldCheck, ZoomIn, ZoomOut } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Check, Modal } from '@/components/ui'
import { download } from '@/lib/download'
import { cardHeight, cardWidth, paintCard } from './cardCanvas'
import { leagueCard, sessionCard, type CardSource, type Include, type RankingScope } from './cards'
import type { Score } from './leagueModel'

function options(source: CardSource): [keyof Include, string, boolean][] {
  if ('session' in source) {
    const s = source.session
    return [
      ['name', 'Character name', !!s.character],
      ['spot', 'Spot or route name', true],
      ['characterClass', 'Class and specialization', !!s.className],
      ['date', 'Session date', true],
      ['items', 'Item names, quantities and prices', !!(s.loot.length || s.trash || s.costs || s.silver)],
    ]
  }
  return [
    ['name', 'Public family name', true],
    ['spot', 'Most played spot', true],
    ['characterClass', 'Most played class and specialization', source.score.reports.some((r) => r.data.className)],
  ]
}

export default function CardReview({ source, close }: { source: CardSource; close: () => void }) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null)
  const [include, setInclude] = useState<Include>({})
  const [art, setArt] = useState<HTMLImageElement>()
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  const [zoom, setZoom] = useState(false)
  const card = useMemo(
    () =>
      'session' in source
        ? sessionCard(source.session, include)
        : leagueCard(source.score, source.region, source.scope, include),
    [source, include],
  )
  const session = card.kind === 'session'
  const height = cardHeight(card)
  const description = [
    card.title,
    card.subtitle,
    card.unit + ' ' + card.main,
    ...card.stats.map((s) => s.label + ' ' + s.value),
    ...card.details.map((d) => [d.label, d.calculation, d.value].filter(Boolean).join(' ')),
    card.footnote,
  ].join('. ')
  useEffect(() => {
    // Only the app's fixed, local wallpaper names are available to the renderer.
    const image = new Image()
    image.onload = () => setArt(image)
    image.src = '/images/art/' + card.art + '.webp'
    return () => {
      image.onload = null
    }
  }, [card.art])
  useLayoutEffect(() => {
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      setError(true)
      return
    }
    try {
      paintCard(ctx, card, art)
      setError(false)
    } catch {
      setError(true)
    }
  }, [canvas, card, art])
  function save() {
    if (!canvas || busy || error) return
    setBusy(true)
    const fail = () => {
      setBusy(false)
      toast.error('Could not create the PNG. Try again with fewer details.')
    }
    try {
      canvas.toBlob((blob) => {
        if (!blob) {
          fail()
          return
        }
        try {
          download(session ? 'grind-receipt.png' : 'grind-league.png', blob)
          setBusy(false)
        } catch {
          fail()
        }
      }, 'image/png')
    } catch {
      fail()
    }
  }
  return (
    <Modal
      open
      onOpenChange={(state) => !state && !busy && close()}
      className="gr-dialog gr-card-review"
      title={session ? 'Session receipt' : 'League card'}
      description="Review the image before downloading. The PNG is generated on this device and is never posted to the league."
    >
      <div className="stack">
        <div
          className={'gr-preview-scroll' + (zoom ? ' gr-full-size' : '')}
          role="region"
          aria-label="PNG preview"
          tabIndex={0}
        >
          <canvas ref={setCanvas} role="img" aria-label={description} width={cardWidth} height={height} />
        </div>
        {error && (
          <div className="gr-warning" role="alert">
            Your browser could not draw this preview. A browser with canvas support is required.
          </div>
        )}
        <div className="gr-privacy">
          <div className="gr-between">
            <h3>
              <ShieldCheck size={16} />
              Optional details
            </h3>
            <Button size="sm" variant="ghost" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>
              {zoom ? (
                <>
                  <ZoomOut size={15} />
                  Fit preview
                </>
              ) : (
                <>
                  <ZoomIn size={15} />
                  Actual size
                </>
              )}
            </Button>
          </div>
          <div className="gr-privacy-options">
            {options(source)
              .filter(([, , available]) => available)
              .map(([key, label]) => (
                <Check
                  key={key}
                  label={label}
                  disabled={busy}
                  checked={!!include[key]}
                  onChange={(v) => setInclude({ ...include, [key]: v })}
                />
              ))}
          </div>
          <p className="gr-caption">
            {session
              ? 'Notes, IDs and equipment are always omitted. Custom names may identify you.'
              : 'Creator links and account IDs are always omitted. A public rank and earnings may still identify a player.'}
          </p>
        </div>
        <div className="gr-between">
          <span className="gr-caption">
            {cardWidth} × {height} PNG
          </span>
          <div className="row">
            <Button variant="ghost" disabled={busy} onClick={close}>
              Cancel
            </Button>
            <Button variant="primary" loading={busy} disabled={error || !canvas} onClick={save}>
              <Download size={16} />
              Download PNG
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}

export function LeagueCardButton({ score, scope }: { score: Score; scope: RankingScope }) {
  const [review, setReview] = useState<CardSource>()
  return (
    <>
      <Button size="sm" onClick={() => setReview({ score, scope, region: score.reports[0].region })}>
        <ImageDown size={15} />
        League card
      </Button>
      {review && <CardReview source={review} close={() => setReview(undefined)} />}
    </>
  )
}
