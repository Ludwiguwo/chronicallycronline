import { publisherLocales, publisherNames, usePublisherLocale } from '@/lib/publisher'
import { useNavigationLanguage } from '@/lib/navigation'
import { Select } from './ui'

const options = publisherLocales.map((value) => ({ value, label: publisherNames[value] }))
export function PublisherLanguage({ onChange }: { onChange?: () => void }) {
  const { locale, setLocale } = usePublisherLocale()
  const { t } = useNavigationLanguage()
  return (
    <Select
      aria-label={t('Publisher language')}
      options={options}
      value={locale}
      onChange={(v) => {
        if (v !== locale) {
          setLocale(v)
          onChange?.()
        }
      }}
    />
  )
}
