import { useMemo, useRef, useLayoutEffect, useState, type CSSProperties } from 'react'
import { PiCrownSimpleFill, PiSwordBold, PiTwitchLogoFill, PiYoutubeLogoFill, PiLinkBold } from 'react-icons/pi'
import { classImage } from '@/lib/classes'
import { creatorChannel, type BoardEntry } from '../session'
import { tierNames, tierColors, type Result } from './competition'
import { abbreviated, number } from './stats'
import { ClassArt, Tip } from './controls'

const assets = '/tracker/league/'
export const amount = (n: number) => abbreviated(n, 2, true).replace(' ', '')
export const tierStyle = (level: number) =>
  ({ '--rank-color': tierColors[level], '--level': level + 1 }) as CSSProperties

export function LeagueBackground({ gold = false }: { gold?: boolean }) {
  return (
    <div className={'gt-scene' + (gold ? ' is-gold' : '')} aria-hidden="true">
      {!gold && <div className="gt-sun" />}
      {[1, 2, 3].map((layer) => (
        <img key={layer} alt="" src={assets + (gold ? 'leaderboard' : 'league') + '-back-' + layer + '.svg'} />
      ))}
      {[
        [6, 48],
        [18, 30],
        [54, 25],
        [74, 71],
        [31, 48],
        [62, 21],
        [92, 57],
        [22, 76],
        [49, 35],
        [96, 25],
      ].map(([x, y]) => (
        <i key={x} style={{ left: x + '%', top: y + '%' }} />
      ))}
    </div>
  )
}
export function Emblem({ level }: { level: number }) {
  return (
    <img alt={tierNames[level] + ' league'} className="gt-division" src={assets + 'league-' + (level + 1) + '.svg'} />
  )
}
export function Ladder({ own }: { own?: number }) {
  return (
    <ol className="gt-ladder">
      {tierNames.map((name, i) => (
        <li key={name} data-current={own === undefined ? undefined : own === i} style={tierStyle(i)}>
          <Emblem level={i} />
          <span>{name}</span>
        </li>
      ))}
    </ol>
  )
}
export function PlayerPortrait({ result }: { result: Result }) {
  return (
    <span className="gt-athlete" style={tierStyle(result.tier)} title={tierNames[result.tier] + ' · Grind League'}>
      <img alt="" src={classImage(result.className)} />
      {result.running && <i aria-label={result.archive ? 'Active in snapshot' : 'Session running'} />}
    </span>
  )
}
function Channel({ reports }: { reports: BoardEntry[] }) {
  const link = creatorChannel(reports.find((r) => r.data.creator)?.data.creator ?? '')
  if (!link) return null
  const Icon =
    link.platform === 'Twitch' ? PiTwitchLogoFill : link.platform === 'YouTube' ? PiYoutubeLogoFill : PiLinkBold
  return (
    <a
      className="gt-object-link"
      target="_blank"
      rel="noopener noreferrer nofollow"
      href={link.url}
      aria-label={link.platform}
    >
      <Icon />
    </a>
  )
}
export function Podium({ results, open }: { results: Result[]; open: (r: Result) => void }) {
  return (
    <ol className="gt-podium">
      {[1, 2, 3].map((place) => {
        const result = results[place - 1]
        return (
          <li key={place} data-place={place} style={tierStyle(result?.tier ?? 0)}>
            <div className="gt-podium-beam" aria-hidden />
            {place === 1 && <PiCrownSimpleFill className="gt-crown" />}
            {result ? (
              <>
                <button
                  type="button"
                  className="gt-podium-open"
                  aria-label={'#' + result.rank + ' ' + result.name}
                  onClick={() => open(result)}
                >
                  <PlayerPortrait result={result} />
                  <strong>{result.name}</strong>
                  <b title={number(result.total)}>{amount(result.total)}</b>
                  <span>
                    <PiSwordBold />
                    {amount(result.hourly)}/hr
                  </span>
                </button>
                <div className="gt-podium-channel">
                  <Channel reports={result.scores} />
                </div>
              </>
            ) : (
              <span className="gt-place-empty">Open</span>
            )}
            <div className="gt-plinth" style={{ backgroundImage: 'url(' + assets + 'podium-' + place + '.svg)' }}>
              {result?.rank ?? place}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

type Point = { p: Result; x: number; y: number; base: number }
const heightAt = (x: number) => 0.86 - 0.52 * Math.pow(x, 1.55)
/** The ridge is the score axis. Close players stack above each other so that
 * every point stays clickable, including ties on a narrow phone. */
export function climbLayout(players: Result[], width: number, height: number) {
  const rows = players.slice(0, width < 520 ? 10 : 25)
  const results: Point[] = []
  const min = rows.at(-1)?.total ?? 0
  const max = rows[0]?.total ?? 0
  const size = width < 520 ? 30 : 34,
    edge = width < 520 ? 26 : 46
  for (const [i, p] of rows.entries()) {
    const unit = max === min ? 1 - i / Math.max(1, rows.length - 1) : (p.total - min) / (max - min)
    let x = edge + unit * Math.max(0, width - 2 * edge)
    const base = height * heightAt(x / width)
    let y = base - size * 0.68
    for (let move = 0; move < rows.length; move++) {
      if (results.every((c) => Math.hypot(c.x - x, c.y - y) >= size + 1)) break
      y -= size + 4
      if (y < size / 2 + 4) {
        x = x > width * 0.52 ? x - size - 5 : x + size + 5
        y = height * heightAt(x / width) - size * 0.68
      }
    }
    results.push({ p, x, y, base })
  }
  return { results, min, max }
}
export function Race({ players, open }: { players: Result[]; open: (p: Result) => void }) {
  const plot = useRef<HTMLDivElement>(null)
  const [size, measure] = useState({ width: 1180, height: 400 })
  useLayoutEffect(() => {
    const el = plot.current
    if (!el) return
    const resize = () => {
      if (el.clientWidth) measure({ width: el.clientWidth, height: el.clientHeight })
    }
    const watch = new ResizeObserver(resize)
    watch.observe(el)
    resize()
    return () => watch.disconnect()
  }, [])
  const { width: w, height: h } = size
  const { results, min, max } = climbLayout(players, w, h)
  const ridge = useMemo(() => {
    const palettes = ['#8b713d', '#7d622e', '#6d5323', '#5c471f', '#48391b']
    const pts = Array.from({ length: 20 }, (_, i) => [(i / 19) * 1200, 400 * heightAt(i / 19)])
    const faces = Array.from({ length: 19 }, (_, i) => {
      const [x, y] = pts[i],
        [x2, y2] = pts[i + 1],
        m = x + (x2 - x) * (0.5 + 0.26 * Math.sin(i * 12)),
        n = y + (400 - y) * (0.32 + 0.14 * Math.cos(i * 13))
      const points = [
        [x, y],
        [x2, y2],
        [x2, 400],
        [x, 400],
      ]
      return (
        <g key={i}>
          {points.map(([u, v], k) => (
            <path
              key={k}
              d={'M' + u + ' ' + v + 'L' + points[(k + 1) % 4].join(' ') + 'L' + m + ' ' + n + 'Z'}
              fill={palettes[k === 0 ? i % 2 : k === 2 ? 3 + (i % 2) : (k + i) % 4]}
            />
          ))}
        </g>
      )
    })
    return (
      <svg viewBox="0 0 1200 400" preserveAspectRatio="none" aria-hidden>
        {faces}
        <polyline
          points={pts.map((p) => p.join(',')).join(' ')}
          stroke="#fff1c1"
          opacity=".8"
          strokeWidth="2"
          fill="none"
        />
      </svg>
    )
  }, [])
  if (!results.length) return null
  return (
    <section className="gt-race">
      <header>
        <h2>The race</h2>
        {players.some((p) => p.running) && (
          <small>
            <i />
            {players[0]?.archive ? 'Active in snapshot' : 'Session running'}
          </small>
        )}
      </header>
      <div
        ref={plot}
        className="gt-climb"
        style={{
          backgroundImage:
            'url(' +
            assets +
            'race-1.svg),radial-gradient(60% 90% at 88% 30%, #d9b25a7a,transparent),linear-gradient(#0d0e12,#503b16)',
        }}
      >
        {ridge}
        {results
          .filter(
            ({ p }, i, a) =>
              [1, 5, 10, 20].includes(p.rank) &&
              a.findIndex((r) => r.p.rank === p.rank) === i &&
              !a.slice(0, i).some((c) => [1, 5, 10, 20].includes(c.p.rank) && Math.abs(c.x - a[i].x) < 38),
          )
          .map(({ p, x, base }) => (
            <div key={p.id} className="gt-climb-mark" style={{ left: x, top: base }}>
              <span>#{p.rank}</span>
            </div>
          ))}
        {results.map(({ p, x, y }) => (
          <Tip text={'#' + p.rank + ' · ' + p.name + ' · ' + amount(p.total)} key={p.id}>
            <button
              className="gt-climber"
              aria-label={'Inspect rank ' + p.rank + ' · ' + p.name}
              type="button"
              style={{ left: x, top: y }}
              onClick={() => open(p)}
            >
              <PlayerPortrait result={p} />
            </button>
          </Tip>
        ))}
        <div className="gt-climb-scale">
          <span>{amount(min)}</span>
          <span>{amount(max)}</span>
        </div>
      </div>
    </section>
  )
}
export function StandingsList({
  players,
  view,
  own,
  weekly = false,
}: {
  players: Result[]
  view: (p: Result) => void
  own?: string
  weekly?: boolean
}) {
  const peak = players[0]?.total ?? 0
  return (
    <div className="gt-standings">
      <div className="gt-table-labels">
        <span />
        <span />
        <span>Player</span>
        <span>Class</span>
        <span>Grind silver</span>
        <span>Grind silver / hr</span>
      </div>
      {players.map((p) => (
        <div
          className="gt-stand-row"
          role="group"
          key={p.id}
          data-own={p.id === own}
          data-change={weekly ? p.change : undefined}
          style={tierStyle(p.tier)}
        >
          <span className="gt-score-fill" style={{ width: (100 * p.total) / (peak || 1) + '%' }} />
          <strong>{p.rank}</strong>
          <span className="gt-rank-delta" data-direction={Math.sign(weekly ? (p.change ?? 0) : p.delta)}>
            {weekly
              ? p.shield
                ? '◆'
                : p.cup
                  ? '★'
                  : p.change === 1
                    ? '▲'
                    : p.change === -1
                      ? '▼'
                      : ''
              : p.delta
                ? (p.delta > 0 ? '▲' : '▼') + Math.abs(p.delta)
                : ''}
          </span>
          <div className="gt-stand-user">
            <button type="button" onClick={() => view(p)} aria-label={'#' + p.rank + ' ' + p.name}>
              <PlayerPortrait result={p} />
              <strong>{p.name}</strong>
              {p.running && <small>Grinding</small>}
            </button>
            <Channel reports={p.scores} />
          </div>
          <span className="gt-stand-class" title={p.className}>
            <ClassArt name={p.className} size={20} />
            <span>{p.className}</span>
          </span>
          <strong title={number(p.total)}>{amount(p.total)}</strong>
          <span>{amount(p.hourly)}/hr</span>
        </div>
      ))}
    </div>
  )
}
