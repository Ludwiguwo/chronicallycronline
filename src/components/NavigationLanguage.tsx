import { Check, ChevronDown, Languages } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { navigationLocales, navigationLanguages, useNavigationLanguage } from '@/lib/navigation'
import { Select } from './ui'

const options = navigationLocales.map((value) => ({ value, label: navigationLanguages[value] }))
export function NavigationLanguage({ setting = false }: { setting?: boolean }) {
  const { locale, choose, t } = useNavigationLanguage()
  if (setting)
    return <Select aria-label={t('Navigation language')} options={options} value={locale} onChange={choose} />
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        className="cc-lang-trigger"
        title={t('Navigation language')}
        aria-label={t('Navigation language') + ', ' + navigationLanguages[locale]}
      >
        <Languages size={14} />
        <span>{navigationLanguages[locale]}</span>
        <ChevronDown size={12} />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content sideOffset={7} align="end" collisionPadding={14} className="cc-menu cc-language-list">
          <DropdownMenu.Label className="cc-menu-label">
            <Languages size={15} />
            {t('Navigation language')}
          </DropdownMenu.Label>
          <DropdownMenu.RadioGroup value={locale} onValueChange={choose}>
            {options.map(({ value, label }) => (
              <DropdownMenu.RadioItem key={value} value={value} className="cc-menu-item" lang={value}>
                {label}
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
