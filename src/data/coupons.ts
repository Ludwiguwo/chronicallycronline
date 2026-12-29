export type Reward = { image: string; name: string; qty: number }
export type Coupon = {
  code: string
  release: string
  end: string
  maintenance: boolean
  source: string
  rewards: Reward[]
}
const notice = (id: number) =>
  'https://www.naeu.playblackdesert.com/en-US/News/Notice/Detail?groupContentNo=' + id + '&countryType=en-US'
const reward = (image: string, name: string, qty = 1) => ({ image, name, qty })
const calpheon = (code: string, rewards: Reward[], end = '2027-07-22'): Coupon => ({
  code,
  release: '2026-12-17',
  end,
  maintenance: true,
  source: notice(10943),
  rewards,
})
const trail = (code: string, gift: Reward): Coupon => ({
  code,
  release: '2026-12-17',
  end: '2026-12-31',
  maintenance: false,
  source: notice(10894),
  rewards: [gift],
})
const outfit = reward('outfit', 'Thankful Premium Outfit Box')
const old = (code: string, rewards: Reward[], end: string): Coupon => ({
  code,
  release: '2025-12-17',
  end,
  maintenance: false,
  source: 'https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=397',
  rewards,
})
export const coupons: Coupon[] = [
  {
    code: '26PLAYERSCHOICE',
    release: '2026-12-24',
    end: '2027-07-22',
    maintenance: true,
    source: notice(11023),
    rewards: [
      outfit,
      reward('drop', 'Item Collection Increase Scroll', 10),
      reward('florin', 'Secret Book of Florin', 10),
    ],
  },
  calpheon('26CALPHEONSCROLL', [reward('adventure-scroll', 'Great Adventure Scroll', 10)]),
  calpheon('26ULTIMATEHAMMER', [reward('ultimate', 'Choose Your Ultimate Hammer Box', 5)]),
  calpheon('RADIANTADVENTURE', [
    reward('cron', 'Cron Stone', 50000),
    reward('rare-box', 'Choose Your Rare Hammer Box', 5),
    reward('valks', 'Advice of Valks (+450)'),
    reward('valks-300', 'Advice of Valks (+300)', 5),
    reward('weapons', 'Weapon Exchange Coupon Box'),
  ]),
  calpheon('26DREAMFERRICA', [reward('orphys', 'Emblem of Dream Orphys (Male)')], '2027-02-04'),
  calpheon('26FERRICAEMBLEM', [reward('ferrica', 'Tier 8 Ferrica Emblem')], '2027-02-04'),
  trail('FINALCOUNTDOWN', reward('inventory', 'Inventory +8 Expansion Coupon')),
  trail('THEBALLISCOMING', reward('blessing', 'Elion’s Blessing', 10)),
  trail('FACEWHATREMAINS', reward('hunger', 'Dim Origin of Dark Hunger', 5)),
  trail('WHISPERSWITHIN', reward('cron', 'Blessing of Cron Stones (3 Days)')),
  trail('TOMORROWUNFOLDS', reward('oldmoon', 'Secret Book of Old Moon (7 Days)')),
  trail('BEYONDTHEVEIL', reward('kama', 'Blessing of Kamasylve (7 Days)')),
  trail('LOSTCHAPTER', reward('pack', 'Value Pack (7 Days)')),
  trail('AWAKENINGAGENT', outfit),
  old('THEDESERTTHNXYOU', [reward('cron', 'Cron Stone', 10000)], '2026-06-06'),
  old('SURPRISEBALLGIFT', [reward('cron', 'Cron Stone', 10000)], '2025-12-31'),
]
export const redemption = 'https://payment.naeu.playblackdesert.com/en-US/Shop/Coupon/'
export const validCode = (c: Coupon, now: number) => Date.parse(c.end + 'T23:59:59Z') >= now
export const rewardImages = new Set([
  'rare-box',
  'cron',
  'valks',
  'valks-300',
  'weapons',
  'ferrica',
  'orphys',
  'adventure-scroll',
  'ultimate',
  'primordial',
  'ancient',
  'causality',
  'popular',
  'outfit',
  'drop',
  'florin',
])
