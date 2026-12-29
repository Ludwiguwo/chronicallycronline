import { useRef } from 'react'
import { Dialog, Tooltip } from 'radix-ui'
import { X } from 'lucide-react'
import { Button, ItemIcon } from '@/components/ui'
import { masteryGroups, masteryIcon, masteryTotal, railMastery, railSkills, type RailSkill } from './railMastery'
import { usePlanner } from './shared'

function MasteryTable({ skill, total }: { skill: RailSkill; total: number }) {
  const current = useRef<HTMLTableRowElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const table = railMastery(skill, total)
  return (
    <Dialog.Content
      className="ui-modal gear-rail-mastery"
      data-skill={skill}
      aria-describedby={undefined}
      onOpenAutoFocus={(event) => {
        event.preventDefault()
        const viewport = scroll.current
        const row = current.current
        if (viewport && row) {
          viewport.focus({ preventScroll: true })
          if (row.offsetTop + row.offsetHeight > viewport.clientHeight)
            viewport.scrollTop = row.offsetTop - (viewport.clientHeight - row.offsetHeight) / 2
        }
      }}
    >
      <header>
        <span>
          <img src={masteryIcon(skill)} width={22} height={22} alt="" />
        </span>
        <div>
          <Dialog.Title className="gear-rail-label">{table.title}</Dialog.Title>
          <p>
            Mastery <strong>{total}</strong>
          </p>
        </div>
        <Dialog.Close asChild>
          <Button size="icon" variant="ghost" aria-label="Close">
            <X size={20} />
          </Button>
        </Dialog.Close>
      </header>
      <div
        tabIndex={0}
        ref={scroll}
        className="gear-rail-table"
        role="region"
        aria-label={table.title + ' mastery brackets'}
      >
        <table>
          <thead>
            {skill === 'gathering' && (
              <tr>
                <th aria-hidden />
                {masteryGroups.map((group) => (
                  <th key={group.title} colSpan={2} scope="colgroup">
                    <span>
                      <ItemIcon id={group.left} size={22} />
                      {group.title}
                      <ItemIcon id={group.right} size={22} />
                    </span>
                  </th>
                ))}
              </tr>
            )}
            <tr>
              <th scope="col">Mastery</th>
              {table.headings.map((label, i) => (
                <th scope="col" key={i}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map(({ minimum, active, values }) => (
              <tr key={minimum} ref={active ? current : undefined} aria-current={active || undefined}>
                <th scope="row">{minimum}</th>
                {values.map((cell, i) => (
                  <td key={i}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Dialog.Content>
  )
}

export default function RailMasteryMenu() {
  const { b, summary } = usePlanner()
  return (
    <div className="gear-rail-skills" role="group" aria-label="Life skill mastery">
      {railSkills.map((skill) => {
        const name = skill[0].toUpperCase() + skill.slice(1)
        return (
          <Dialog.Root key={skill}>
            <Tooltip.Root>
              <Tooltip.Trigger asChild>
                <Dialog.Trigger asChild>
                  <Button size="icon" aria-label={name}>
                    <img src={masteryIcon(skill)} width={16} height={16} alt="" />
                  </Button>
                </Dialog.Trigger>
              </Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content className="gear-rail-tip" sideOffset={5}>
                  {name}
                  <Tooltip.Arrow />
                </Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
            <Dialog.Portal>
              <Dialog.Overlay className="ui-overlay" />
              <MasteryTable skill={skill} total={masteryTotal(b, summary, skill)} />
            </Dialog.Portal>
          </Dialog.Root>
        )
      })}
    </div>
  )
}
