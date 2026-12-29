import { AlarmClock, BellOff } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { Button } from '@/components/ui'
import { useNavigationLanguage } from '@/lib/navigation'
import { reminderOptions } from './conditions'
import { marketText } from './messages'

export function ReminderMenu({
  dueAt,
  schedule,
  disabled,
  item,
}: {
  dueAt?: number
  schedule: (minutes: number) => void
  disabled?: boolean
  item: string
}) {
  const { locale } = useNavigationLanguage()
  const format = (minutes: number) =>
    new Intl.NumberFormat(locale, {
      style: 'unit',
      unit: minutes < 60 ? 'minute' : minutes < 1440 ? 'hour' : 'day',
      unitDisplay: 'long',
    }).format(minutes < 60 ? minutes : minutes < 1440 ? minutes / 60 : 1)
  const action = marketText(locale).remind
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button size="sm" disabled={disabled} aria-label={action + ' · ' + item}>
          <AlarmClock size={15} />
          {action}
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="cc-menu mk-reminder-menu" align="end" sideOffset={5} aria-label={action}>
          {reminderOptions.map((minutes) => (
            <DropdownMenu.Item key={minutes} className="cc-menu-item" onSelect={() => schedule(minutes)}>
              {format(minutes)}
            </DropdownMenu.Item>
          ))}
          {dueAt && (
            <DropdownMenu.Item className="cc-menu-item" onSelect={() => schedule(0)}>
              <BellOff size={15} />
              Cancel reminder
            </DropdownMenu.Item>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
