import { Select as RadixSelect } from 'radix-ui'
import { Check as CheckIcon, ChevronDown } from 'lucide-react'
import { lifeSkillUrl, lifeSkills, type LifeSkill } from './lifeGear'
import './lifeBuilder.css'

export function LifeSkillSelect({
  value,
  choose,
  label = 'Life skill',
  focusArmor = false,
}: {
  value: LifeSkill
  choose: (skill: LifeSkill) => void
  label?: string
  focusArmor?: boolean
}) {
  return (
    <RadixSelect.Root value={value} onValueChange={(v) => choose(v as LifeSkill)}>
      <RadixSelect.Trigger className="gp-life-skill" aria-label={label}>
        <img src={lifeSkillUrl(value)} alt="" />
        <RadixSelect.Value />
        <RadixSelect.Icon asChild>
          <ChevronDown size={16} />
        </RadixSelect.Icon>
      </RadixSelect.Trigger>
      <RadixSelect.Portal>
        <RadixSelect.Content
          className="gp-life-skills"
          position="popper"
          sideOffset={0}
          collisionPadding={8}
          onCloseAutoFocus={(event) => {
            if (!focusArmor) return
            // A new discipline can open the armor picker on the same render.
            // Restoring focus to the wheel would immediately dismiss that list.
            const search = document.querySelector<HTMLInputElement>(
              '.gp-select-content[aria-label="Armor choices"] input',
            )
            if (search) {
              event.preventDefault()
              search.focus({ preventScroll: true })
            }
          }}
        >
          <RadixSelect.Viewport>
            {lifeSkills.map((skill) => (
              <RadixSelect.Item key={skill} value={skill} textValue={skill} className="gp-life-skill-item">
                <img src={lifeSkillUrl(skill)} alt="" />
                <RadixSelect.ItemText>{skill}</RadixSelect.ItemText>
                <RadixSelect.ItemIndicator>
                  <CheckIcon size={13} />
                </RadixSelect.ItemIndicator>
              </RadixSelect.Item>
            ))}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  )
}
