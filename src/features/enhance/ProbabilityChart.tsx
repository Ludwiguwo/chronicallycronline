import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { cumulativeText } from './shared'
import type { forecast } from './simulation'

type Rows = ReturnType<typeof forecast>['rows']

export default function ProbabilityChart({ rows, goal, target }: { rows: Rows; goal: number; target?: Rows[number] }) {
  return (
    <div className="enh-chart">
      <ResponsiveContainer width="100%" height={180}>
        <AreaChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: -20 }}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis
            type="number"
            domain={[1, 'dataMax']}
            dataKey="attempt"
            allowDecimals={false}
            minTickGap={22}
            tickLine={false}
            stroke="var(--muted)"
            fontSize={11}
          />
          <YAxis
            domain={[0, 100]}
            ticks={[0, 25, 50, 75, 100]}
            tickFormatter={(v) => v + '%'}
            tickLine={false}
            axisLine={false}
            stroke="var(--muted)"
            fontSize={11}
          />
          <Tooltip
            formatter={(_value, _name, item) => cumulativeText(item.payload)}
            labelFormatter={(v) => 'Attempt ' + v}
            contentStyle={{
              background: 'var(--surface-2)',
              border: '1px solid var(--border)',
              borderRadius: 8,
              fontSize: 12,
            }}
          />
          <ReferenceLine y={goal} stroke="var(--blue)" strokeDasharray="4 4" />
          <Area
            type="linear"
            dataKey="cumulative"
            name="Success by this roll"
            stroke="var(--gold)"
            strokeWidth={2}
            fill="var(--gold)"
            fillOpacity={0.1}
            isAnimationActive={false}
          />
          {target && (
            <ReferenceDot x={target.attempt} y={target.cumulative} r={4} fill="var(--blue)" stroke="var(--surface)" />
          )}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
