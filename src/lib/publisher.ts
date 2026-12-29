import { useSaved } from './state'

export const publisherLocales = ['en-US', 'de-DE', 'fr-FR', 'es-ES'] as const
export type PublisherLocale = (typeof publisherLocales)[number]
export const publisherNames: Record<PublisherLocale, string> = {
  'en-US': 'English',
  'de-DE': 'Deutsch',
  'fr-FR': 'Français',
  'es-ES': 'Español',
}
export const publisherVideoLanguages = {
  'en-US': 'English',
  'de-DE': 'German',
  'fr-FR': 'French',
  'es-ES': 'Spanish',
} as const
export function usePublisherLocale() {
  const [raw, setLocale] = useSaved<string>('publisher.locale', 'en-US')
  const locale = publisherLocales.find((v) => v === raw) ?? 'en-US'
  return { locale, setLocale }
}
