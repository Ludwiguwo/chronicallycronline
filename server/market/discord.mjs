import { language } from '../../src/lib/itemLanguages.ts'
import { alertMessage, marketText } from '../../src/features/market/messages.ts'
import { enhance } from '../../src/features/market/model.ts'
import { readLabels } from './labels.mjs'

const api = 'https://discord.com/api/v10/'
const snowflake = /^[1-9]\d{16,19}$/
export function deliveryConfig(env = process.env) {
  const { DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET, DISCORD_MARKET_BOT_TOKEN, PUBLIC_ORIGIN } = env
  if (!DISCORD_CLIENT_ID || !DISCORD_CLIENT_SECRET || !DISCORD_MARKET_BOT_TOKEN?.trim() || !PUBLIC_ORIGIN) return
  try {
    const url = new URL(PUBLIC_ORIGIN)
    if (url.protocol !== 'https:' || url.origin !== PUBLIC_ORIGIN) return
    return { origin: url.origin, token: DISCORD_MARKET_BOT_TOKEN.trim() }
  } catch {
    return
  }
}

// Never interpolate raw account or market names into a link or mention.
function label(text) {
  return String(text)
    .replace(/[\p{C}]/gu, ' ')
    .replace(/@/g, '＠')
    .replace(/[<>\[\]()\\*~|_\x60]/g, '\\$&')
    .slice(0, 170)
}
export async function discordMessage({ events, region, family, locale, origin }) {
  const selected = Object.hasOwn(language, locale) ? locale : 'en-US'
  const index = language[selected] ? await readLabels(language[selected]) : null
  const words = marketText(selected)
  const open = new URL('/market-alerts', origin)
  open.searchParams.set('delivery', region)
  const visible = events.slice(0, 5)
  const fields = visible.map(({ rule, match, reminder }) => {
    const item = label(index?.names[rule.id] ?? rule.name)
    const level = rule.sid ? enhance(rule.sid, undefined, rule.name) + ' ' : ''
    const text = alertMessage(rule, match, selected, true)
    return {
      name: (reminder ? words.reminder + ' · ' : '') + level + item,
      value: text.condition + ' · ' + text.result + '\n' + [text.observed, text.sale].filter(Boolean).join(' · '),
    }
  })
  const focus = new URL(open)
  focus.searchParams.set('remind', visible[0].eventId)
  const more = events.length > visible.length ? ' · +' + (events.length - visible.length) : ''
  const link = (title, url) => ({ type: 2, style: 5, label: title, url: url.href })
  return {
    allowed_mentions: { parse: [] },
    nonce: visible[0].dispatchId.replaceAll('-', '').slice(0, 24),
    enforce_nonce: true,
    embeds: [
      {
        title: 'ChronicallyCronline · PC ' + region + more,
        url: open.href,
        color: 0xf2bb64,
        fields,
        footer: { text: label(family) },
      },
    ],
    components: [{ type: 1, components: [link(words.remind, focus), link(words.manage, open)] }],
  }
}
function failure(reason, delay = 0) {
  return Object.assign(new Error('Discord delivery unavailable.'), { reason, delay })
}

// No guild access, webhooks, message history or user-supplied recipient IDs.
// Consent is checked again after Discord opens the direct-message channel.
export async function sendDiscord({ config, recipient, message, current, request = fetch }) {
  if (typeof recipient !== 'string' || !snowflake.test(recipient)) throw failure('blocked')
  async function post(path, data) {
    const response = await request(api + path, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(9000),
      headers: { 'Content-Type': 'application/json', Authorization: 'Bot ' + config.token },
      body: JSON.stringify(data),
    })
    if (response.ok) return response
    if (response.status === 429) {
      const rate = await response.json().catch(() => ({}))
      const delay = Math.ceil(Number(rate.retry_after) * 1000)
      throw failure('limited', Number.isSafeInteger(delay) && delay > 0 ? delay : 60_000)
    }
    await response.body?.cancel()
    if (response.status === 401) throw failure('configuration')
    if ([403, 404].includes(response.status)) throw failure('blocked')
    throw failure('retry')
  }
  if (!current()) return false
  const room = await (await post('users/@me/channels', { recipient_id: recipient })).json()
  if (
    room.type !== 1 ||
    typeof room.id !== 'string' ||
    !snowflake.test(room.id) ||
    !Array.isArray(room.recipients) ||
    room.recipients.length !== 1 ||
    room.recipients[0]?.id !== recipient
  )
    throw failure('blocked')
  if (!current()) return false
  const sent = await post('channels/' + room.id + '/messages', message)
  await sent.body?.cancel()
  return true
}
