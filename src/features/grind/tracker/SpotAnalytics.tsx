import type { ReactNode } from 'react'
import { FaChartColumn, FaChartPie, FaClock, FaCoins, FaGem } from 'react-icons/fa6'
import type { TrackerSpot, TrackerDrop } from './locations'
import type { Session } from '../session'
import type { SharedBreakdowns } from './sharedSpot'
import { averageDrop, spotAnalytics, timeBetween } from './analytics'
import { number } from './stats'
import { ItemArt, Sheet, Tip } from './controls'

function Breakdown({
  label,
  icon,
  copy,
  children,
}: {
  label: string
  icon: ReactNode
  copy: string
  children: ReactNode
}) {
  return (
    <section>
      <h3>
        {icon}
        {label}
      </h3>
      <div>
        <p>{copy}</p>
        {children}
      </div>
    </section>
  )
}
export default function SpotAnalytics({
  close,
  rows,
  spot,
  columns,
  shared,
}: {
  close: () => void
  rows: Session[]
  spot: TrackerSpot
  columns: TrackerDrop[]
  shared?: SharedBreakdowns
}) {
  const data = spotAnalytics(spot, rows, columns, shared)
  return (
    <Sheet
      title="Analytics"
      className={'gt-analytics' + (data.sampleSize ? ' is-filled' : '')}
      icon={<FaChartColumn color="var(--green)" />}
      close={close}
    >
      {!data.sampleSize ? (
        <div className="gt-empty">
          <FaChartPie size={36} />
          {shared ? 'No item breakdowns were shared.' : 'No data available'}
        </div>
      ) : (
        <>
          {shared && (
            <p className="gt-public-context">
              {data.sampleSize} of {rows.length} reports include a shared item breakdown. These charts use only those
              reports and their eligible Grind silver.
            </p>
          )}
          <div className="gt-analytics-top">
            <div className="gt-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th />
                    {data.list.map(({ drop }) => (
                      <th key={drop.key}>
                        <ItemArt item={drop} size={38} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Total</td>
                    {data.list.map(({ drop, quantity }) => (
                      <td key={drop.key}>{number(quantity)}</td>
                    ))}
                  </tr>
                  <tr>
                    <td>Hourly</td>
                    {data.list.map(({ drop, perHour }) => (
                      <td key={drop.key}>
                        <Tip text={number(perHour, 6)}>
                          <span>{averageDrop(perHour)}</span>
                        </Tip>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <div className="gt-analytics-grid">
            <Breakdown
              label="Loot disposition"
              icon={<FaCoins color="var(--yellow)" />}
              copy="Silver per hour breakdown by item"
            >
              {data.disposition.map(({ drop, hourly, percent }) => (
                <div key={drop.key}>
                  <ItemArt item={drop} />
                  <span>{drop.name}</span>
                  <small>{percent.toFixed(1)}%</small>
                  <b>{number(hourly)}</b>
                  <i style={{ width: Math.max(0, percent) + '%' }} />
                </div>
              ))}
            </Breakdown>
            <Breakdown label="Drop time" icon={<FaClock color="var(--blue)" />} copy="Average time between drops">
              {data.times.map(({ drop, interval }) => (
                <div key={drop.key}>
                  <ItemArt item={drop} />
                  <span>{drop.name}</span>
                  <b>{timeBetween(interval)}</b>
                </div>
              ))}
            </Breakdown>
            {!!data.rare.length && (
              <Breakdown label="Rare items" icon={<FaGem color="var(--purple)" />} copy="Average trash per rare drop">
                {data.rare.map(({ drop, perTrash }) => (
                  <div key={drop.key}>
                    <ItemArt item={drop} />
                    <span>{drop.name}</span>
                    <strong>{number(perTrash)}</strong>
                  </div>
                ))}
              </Breakdown>
            )}
          </div>
        </>
      )}
    </Sheet>
  )
}
