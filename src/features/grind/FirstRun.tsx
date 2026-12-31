import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, FileSpreadsheet, Timer } from 'lucide-react'
import { Button } from '@/components/ui'
import { tracker } from './common'
import { activeActivity, type Activity } from './session'

const art: Record<Activity, string> = {
  life: 'meals',
  scrolls: 'scroll',
  dungeon: 'dungeon',
  bosses: 'dragon',
  pve: 'grind',
}

export default function FirstRun({
  mode,
  pinned,
  openCSV,
  children,
}: {
  mode: Activity
  pinned: boolean
  openCSV: () => void
  children: ReactNode
}) {
  return (
    <div className="gr-first-run">
      <div
        className="panel gr-first-art"
        style={{
          backgroundImage:
            "linear-gradient(90deg, #12151bf7 0%, #13161cdb 33%, #11141a57 70%, #11141a20),url('/images/art/" +
            art[mode] +
            ".webp')",
        }}
      >
        <div>
          <h2>{mode === 'life' ? 'Track your next life skill session' : 'Record your first run'}</h2>
          <p>Enter a run or import your history to compare earnings after fees.</p>
          <div className="row">
            {!activeActivity(mode) && (
              <Button asChild>
                <Link to={'/grind-timer?mode=' + mode}>
                  <Timer size={16} />
                  Open timer
                </Link>
              </Button>
            )}
            <Button variant="primary" onClick={openCSV}>
              <FileSpreadsheet size={16} />
              Import CSV
            </Button>
          </div>
        </div>
      </div>
      <section className="panel gr-quick-log">
        <div className="gr-between">
          <h3>{pinned ? 'Favorite spots' : 'Quick log'}</h3>
          {mode === 'pve' && (
            <Button asChild size="sm" variant="ghost">
              <Link to={tracker + '/best-grind-spots'}>
                Compare spots
                <ArrowRight size={14} />
              </Link>
            </Button>
          )}
          {mode === 'life' && (
            <Button asChild size="sm" variant="ghost">
              <Link to={tracker + '/user/life/create'}>
                Create spot <ArrowRight size={14} />
              </Link>
            </Button>
          )}
        </div>
        {children}
      </section>
    </div>
  )
}
