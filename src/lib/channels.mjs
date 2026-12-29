/** Accept direct channel locations only. Reconstruct the link from the matched
 * path so a URL from a public board cannot carry a query, redirect or credentials.
 * @param {string} input
 */
export function creatorChannel(input) {
  const raw = input.trim()
  if (raw.length > 200) return null
  const twitch = raw.match(/^https:\/\/(?:www\.)?twitch\.tv\/([a-z0-9_]{3,25})\/?$/i)
  if (
    twitch &&
    !/^(?:login|logout|signup|downloads|friends|settings|directory|videos|subscriptions|search|wallet|jobs|turbo|inventory|drops|payments|oauth2|redirect|store|about|messages|activate)$/i.test(
      twitch[1],
    )
  ) {
    return { platform: 'Twitch', url: 'https://www.twitch.tv/' + twitch[1].toLowerCase() }
  }
  const youtube = raw.match(
    /^https:\/\/(?:www\.)?youtube\.com\/(@[\p{L}\p{N}](?:[\p{L}\p{M}\p{N}_.-]{0,28}[\p{L}\p{N}])?|channel\/UC[\w-]{22})\/?$/u,
  )
  if (youtube) return { platform: 'YouTube', url: 'https://www.youtube.com/' + youtube[1] }
  const chzzk = raw.match(/^https:\/\/chzzk\.naver\.com\/([a-f0-9]{32})\/?$/i)
  if (chzzk) return { platform: 'CHZZK', url: 'https://chzzk.naver.com/' + chzzk[1].toLowerCase() }
  return null
}
