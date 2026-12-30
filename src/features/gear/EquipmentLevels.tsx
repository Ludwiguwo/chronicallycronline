import type { ReactNode } from 'react'
import { ToggleGroup } from 'radix-ui'
import { Section } from './EquipmentStats'
import { Tip } from './shared'
import type { LevelChange } from './levelChanges'

export function LevelSelector({
  title,
  levels,
  value,
  pick,
  format,
  tooltip,
  changes,
  right,
}: {
  title: string
  levels: number[]
  value: number
  pick: (n: number) => void
  format: (n: number) => string
  tooltip: (n: number) => string
  changes: (n: number) => LevelChange[]
  right?: ReactNode
}) {
  return (
    <Section title={title} right={right}>
      <ToggleGroup.Root
        className="gp-levels"
        type="single"
        aria-label={title}
        value={String(value)}
        onValueChange={(n) => {
          if (n !== '') pick(+n)
        }}
      >
        {levels.map((n) => {
          const rows = changes(n)
          const details = rows.length ? (
            <div className="gp-level-change">
              {rows.map((row) => (
                <div key={row.label} data-material={row.material}>
                  <span>{row.label}:</span>
                  <b className={row.material ? undefined : row.value > 0 ? 'gp-rise' : 'gp-drop'}>
                    {row.text}
                  </b>
                </div>
              ))}
            </div>
          ) : null
          return (
            <Tip item text={details} key={n}>
              <ToggleGroup.Item value={String(n)} aria-label={tooltip(n)}>
                {format(n)}
              </ToggleGroup.Item>
            </Tip>
          )
        })}
      </ToggleGroup.Root>
    </Section>
  )
}
