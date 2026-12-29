import { Tabs } from 'radix-ui'
import { builderTabIcons } from './itemArtwork'
import { Tip } from './shared'

type Panel = keyof typeof builderTabIcons

export function BuilderTabs({ names, missing }: {
  names: readonly Panel[]
  missing: Partial<Record<Panel, boolean>>
}) {
  return (
    <Tabs.List className="gp-tabs" aria-label="Build editor">
      {names.map(name => (
        <Tip text={missing[name] ? name + ' · None selected' : name} key={name}>
          <Tabs.Trigger value={name} aria-label={name}>
            <span className="gp-tab-icon">
              <img alt="" src={builderTabIcons[name]} width={20} height={20} />
              {missing[name] && <i aria-hidden>!</i>}
            </span>
            <span className="gp-tab-label">{name}</span>
          </Tabs.Trigger>
        </Tip>
      ))}
    </Tabs.List>
  )
}
