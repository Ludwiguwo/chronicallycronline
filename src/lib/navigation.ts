import labels from '@/data/navigation.json' with { type: 'json' }
import { useSaved } from './state'

export const navigationLocales = [
  'en-US',
  'de-DE',
  'fr-FR',
  'es-ES',
  'es-419',
  'ru-RU',
  'pt-BR',
  'ja-JP',
  'ko-KR',
  'th-TH',
  'zh-CN',
  'zh-TW',
  'tr-TR',
] as const
export type NavLocale = (typeof navigationLocales)[number]
export const navigationLanguages: Record<NavLocale, string> = {
  'en-US': 'English',
  'de-DE': 'Deutsch',
  'fr-FR': 'Français',
  'es-ES': 'Español (EU)',
  'es-419': 'Español (SA)',
  'ru-RU': 'Русский',
  'pt-BR': 'Português (SA)',
  'ja-JP': '日本語',
  'ko-KR': '한국어',
  'th-TH': 'ภาษาไทย',
  'zh-CN': '简体中文',
  'zh-TW': '繁體中文',
  'tr-TR': 'Türkçe',
}
const dictionaries: Partial<Record<NavLocale, Record<string, string>>> = {
  ...labels,
  'es-419': {
    ...labels['es-ES'],
    Videos: 'Videos',
    'Latest Videos': 'Últimos videos',
    'Cron Stone Cost': 'Costo de piedras de Cron',
    Settings: 'Configuración',
    'Dressing Room': 'Vestidor',
    'Exchanges Library': 'Lista de intercambios',
    'Log in': 'Ingresar',
  },
}
const aliases: Record<string, string> = { 'Grind timer': 'Grind Timer', 'All Tools': 'All tools' }
const names = new Map(Object.keys(labels['de-DE']).map((name) => [name.toLowerCase(), name]))
export function translate(locale: NavLocale, label: string) {
  const dictionary = dictionaries[locale]
  if (!dictionary) return label
  const key = (Object.hasOwn(aliases, label) ? aliases[label] : names.get(label.toLowerCase())) ?? label
  return Object.hasOwn(dictionary, key) ? dictionary[key] : label
}
export { localTerms } from './text.mjs'
export function useNavigationLanguage() {
  const [raw, choose] = useSaved<string>('navigation.locale', 'en-US')
  const locale = navigationLocales.find((v) => v === raw) ?? 'en-US'
  const t = (label: string) => translate(locale, label)
  return { locale, choose, t }
}
