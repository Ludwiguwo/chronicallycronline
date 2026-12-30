import type { Piece, Gear } from './equipment'
import { socketChoices, socketValues, selectedSocket } from './socketSelection'
import { ArtTile } from './ArtTile'
import { SocketPreview } from './ItemPreview'
import { ItemSelector, type ItemChoice } from './ItemSelector'
import { Effects, Section } from './EquipmentStats'
import { describe } from './stats'

const none = { key: 'none', name: 'None' }
export function EquipmentSockets({ piece, item, save }: { piece: Piece; item: Gear; save: (p: Piece) => void }) {
  const arena = item.family === 'Arena of Solare'
  const values = socketValues(item, piece)
  const rows = values.map((value, i) => {
    const choices = socketChoices(item, values, i)
    const options: ItemChoice[] = choices.map(({ id, name, icon, stats }) => ({
      key: String(id),
      name,
      icon,
      grade: 5,
      keywords: describe(stats),
      tooltip: <SocketPreview id={id} arena={arena} replaces={value} />,
    }))
    const index = choices.findIndex((o) => o.id === value)
    return { options: [...options, none], current: options[index], stats: choices[index]?.stats }
  })
  return (
    <Section title="Crystal Slot" right={values.filter((n) => n !== undefined).length + ' / ' + values.length}>
      <div className="gp-sockets">
        {rows.map(({ options, current }, i) => (
          <ItemSelector
            key={i}
            small
            current={current}
            label={'Crystal Slot ' + (i + 1)}
            options={options}
            onChange={(v) => save(selectedSocket(item, piece, i, v === 'none' ? undefined : Number(v)))}
            onRemove={() => save(selectedSocket(item, piece, i))}
            artwork={<ArtTile id={current?.icon} name={current?.name ?? 'Empty socket'} grade={current?.grade} />}
          />
        ))}
      </div>
      <div className="gp-socket-effects">
        {rows.map(
          ({ stats }, i) =>
            stats && (
              <div className="gp-socket-effect" key={i}>
                <span>Crystal Slot {i + 1}</span>
                <Effects stats={stats} />
              </div>
            ),
        )}
      </div>
    </Section>
  )
}
