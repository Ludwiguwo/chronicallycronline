import { Check, ChevronDown, Globe2, Monitor } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { useRegion, regionNames, regions, setSaved } from '@/lib/state'
import { toast } from 'sonner'
export function RegionMenu() {
  const region = useRegion()
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        className="region-trigger"
        aria-label={'PC region, ' + regionNames[region]}
        title="Change region"
      >
        <Globe2 size={17} />
        {region}
        <ChevronDown size={14} />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="cc-menu region-list" align="end" sideOffset={10} collisionPadding={14}>
          <DropdownMenu.Label className="cc-menu-label">
            <Monitor size={14} />
            PC region
          </DropdownMenu.Label>
          <DropdownMenu.RadioGroup
            value={region}
            onValueChange={(v) => {
              if (region === v) return
              setSaved('region', v)
              toast.success('Switched to ' + regionNames[v as keyof typeof regionNames])
            }}
          >
            {regions.map((code) => (
              <DropdownMenu.RadioItem value={code} key={code} className="cc-menu-item">
                <span className="region-code">{code}</span>
                {regionNames[code]}
                <DropdownMenu.ItemIndicator>
                  <Check size={16} />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
