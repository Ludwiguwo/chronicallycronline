# Drop forecasts and shared samples

Checked December 19, 2026 for PC. Forecasts estimate an hour of loot before
supply costs. Logging a plan carries the selected buffs. Enter actual time
and counts separately. Forecasts never save a run or contribute a sample.

## Choosing the evidence

- **Reference** uses 84 historical Garmoth Average tables with 1,259 positive
  item rates across a catalog of 114 spots. See [loot filters and gaps](monster-drops.md)
  and [sample hours](../src/grind/data/averages.ts). The 89 independent
  silver/hour benchmarks (85 BDOGT Casual and four Garmoth) use different
  samples and never enter the calculation. Following the [December 17 patch](https://blackdesert.pearlabyss.com/Asia/en-us/News/Notice/Detail?_boardNo=34962),
  old projections are withheld for Gyfin Underground, Jade Starlight Forest,
  Honglim Base and Orzekea. Other historical samples can span balance changes.
- **My runs** uses this region's saved runs at the same spot with recorded
  buffs, positive time and positive trash. Each qualifying run contributes
  once to trash. A base item gets time only where counted. Repeated lines
  sum within a run. An explicit zero adds time, an omission adds nothing.
- **Community** uses complete groups of five runs under matching rules.
  Each item requires all five members of a group to have counted it.
  The displayed sample count and hours can therefore differ by item.
  Neither personal nor community gaps are filled from Reference.

For measured runs, divide summed units by the sum of each run's hours
multiplied by its applicable factor, then multiply by the planned factor.
The factor is 1 + bonus / 100. Use rate for chance drops, amount for
eligible junk and 1 for loose silver or unclassified items. Community
hours display to one decimal, normalized item rates use five decimals
and the server rounds normalized primary trash to whole units.
The proportional model applies the rate caps below and assumes the selected
buffs last the full run. It cannot reproduce per-monster quantity floors,
individual drop chance caps, changes in buff uptime or differences in clear
speed and rotation across self-reported runs.

For Reference, assume +100% rate, +100% amount and no Agris. Divide
affected counts by two before applying the planned factor. This is a
model assumption because individual contributors' buffs are unknown.
Round planned primary trash once to whole units. Keep fractional item
expectations. For example, [Zephyros Castle](https://garmoth.com/grind-tracker/best-grind-spots/194)
had 10,751 hours, 15,820 trash/hour and 4.65 Herald's Crystals/hour.
With only the gauge active, blue predicts 11,865 trash and gold 15,820.
Both yield 4.65 crystals. [BDOGT Casual](https://bdogt.com/spots/zephyrus-castle)
listed 16,187 trash/hour independently.

## Entering totals directly

Enter the effective drop rate bonus in half points from 0 to 500% and
the junk amount bonus in whole points from 0 to 350%. Each total replaces
its own calculation. Zero means no bonus. Restore either calculation to
use the selected buffs again, including eligible area effects. Tent luck
still costs silver when selected. The log carries the totals and sources
into the draft, saved run and regional backup. Counts stay as entered.

At Zephyros, +320% rate and +100% amount predict 15,820 trash and 9.765
Herald's Crystals per hour. A saved run contributes only measured quantities
to My runs. Optional community sharing still requires a supported amount
combination. Other whole amounts work locally.

## Buff assumptions

[The calculator](../src/grind/dropBuffs.ts) caps ordinary rate at +300%,
adds eligible exceptions, then caps total rate at +500% under the
[September 23 Pearl Abyss update](https://blackdesert.pearlabyss.com/Asia/en-US/News/Notice/Detail?_boardNo=19844).
Use the [older Foundry list](https://www.blackdesertfoundry.com/item-drop-rate-buff-list/)
for individual effects, with current patch limits.

- [Collection gauge](https://bdodb.wiki/items/item-collection-increase-scroll)
  I and II both add 100% rate and respectively 50% and 100% amount.
  Choose one rate scroll from Supreme Old Moon +50%, J's or Glorious
  +100%, or [Old Moon Fortune](https://bdodb.wiki/items/old-moon-fortune-scroll)
  +30%. Choose Tteok +50% or Traditional Tea +100% for the snack slot.
- Ordinary bonuses include tent luck +10% per level, Kamasylve +20%,
  OTP +5%, Girin +10%, family fame 7,000+ +10%, luck +2.5% per level,
  pet +1% per tier, [ecology](https://www.blackdesertfoundry.com/knowledge-energy-guide/)
  up to +30% and Choice & Focus +30%. Fortuna +20% or Generous +30%
  shares one slot. [Fortune's Guidance](https://garmoth.com/guides/post/new-guild-fame)
  adds +20% at 600,000 guild fame.
- Exceptions include [Arsha +50%, Thriving Earth +20% and node investment](https://blackdesert.pearlabyss.com/ASIA/en-us/News/Notice/Detail?_boardNo=3896)
  (+0.5% per level through level 20), [conquest](https://www.sa.playblackdesert.com/pt-br/News/Notice/Detail?groupContentNo=7892)
  +20/30/50% and [Edana](https://garmoth.com/guides/post/throne-of-edana)
  +100% for one hour in Edania. Node and Edana apply to one spot only.
  Editing shared buffs keeps those effects at the original spot. Choosing
  a node or Edana elsewhere replaces the previous spot's area effects.
- NA/EU [Calpheon Ball](https://www.naeu.playblackdesert.com/en-US/News/Detail?groupContentNo=10981)
  Hot Time runs December 17 through December 31 maintenance. Use the higher
  of +100% and manual Hot Time. [Dellus](https://steamcommunity.com/games/582660/announcements/detail/1850460852986636)
  adds +50% beyond the ordinary cap for one hour. Sales ended December 10,
  deletion is December 24 maintenance. Planning disables each on its end
  date at 00:00 UTC because maintenance times may vary. Saved runs keep
  their settings.
- [Agris Fever](https://www.tr.playblackdesert.com/en-Us/Wiki?wikiNo=186)
  adds +100% amount on eligible junk, rising to +150% after Volume 1,
  Chapter 5. Choose one additional blessing. Golden gives +100% amount,
  [Old Moon](https://bdodb.wiki/items/blessing-of-old-moon-scroll) +100%
  rate and amount, or [Golden Pig](https://bdodb.wiki/items/golden-pigs-blessing-special-items-variant-4)
  +50/60/70/80/85/90/100% amount by variant.

## Prices and missing values

The explorer requests a cached regional catalog, for example
`/api/market?region=eu&grind=prices`. While waiting or if unavailable,
it can use the [December 19 snapshot](../src/grind/data/prices.json)
with 188 prices each for EU, NA, SEA, KR, RU, SA and TH. Console has no
bundled fallback. Dated prices can affect rankings and are never saved
automatically to a session. To refresh, run `npx tsx scripts/loot-prices.ts` from
the repository root. To replay archived [Arsha catalogs](https://api.arsha.io/v2/eu/market?lang=en),
append the directory and YYYY-MM-DD capture date. Use filenames `arsha`
for EU and `arsha` plus the lowercase region code for the others.
The [script](../scripts/loot-prices.ts) checks names, IDs and positive prices.

Vendor loot uses full value. Market loot uses net proceeds per unit after
sale settings. A base price cannot guarantee a sale or available stock.
Missing counts and unpriced rows stay unknown and contribute no silver
to the subtotal. Missing primary trash yield or vendor price prevents a
total. Drop rows rank by expected silver/hour before display rounding,
highest first. A measured zero ranks ahead of an unknown contribution.
Ties keep catalog order.

[Session quotes](../src/grind/SOURCES.md) match the exact enhancement
tier (SID). A missing tier quote leaves the drop unpriced until a retry
succeeds or the player enters a manual price. The log lists all zone drops
after primary trash. When one price request times out, completed batches
remain available. Clearing a count leaves that row unmeasured, while
entering zero records a measured zero.

## Consent, retries and retention

Review one run and explicitly select **Share this one sample**. Confirm
unlisted base drops as zero only if all were counted. The anonymous POST
to `/api/grind-pool` sends a random 32-byte removal key and a rules v1
sample with region, spot, rounded whole minutes, effective rate, amount,
trash and counted base item ID/quantity pairs. No notes, names, prices,
build, play date, custom loot or enhanced items are sent. Requests omit
credentials and referrers. Network infrastructure still handles the request.

[Validation](../shared/pool.ts) limits bodies to 8,192 bytes, duration to
5-360 minutes, trash to 1 through the lesser of 1,000,000 and 3,000 per
minute, and items to 128 distinct allowed IDs with 0-200 units per minute
each. Rate accepts half points through +500% and amount accepts supported
combinations through +350%. The [API](../server/pool.ts) allows bursts of
30 submissions, 90 removals and 120 reads per minute per process or isolate.
These limits are shared across callers. Exact duplicate measurements are
suppressed. One player can contribute multiple distinct runs.

The browser saves the key under `cc.removal.v1.` outside profile backups
before sending. If saving fails, nothing is sent. An unconfirmed upload
can be retried with the same key or withdrawn. **Manage shared samples**
sends only the key on DELETE. Retry an unconfirmed withdrawal. A damaged
preview can still be withdrawn if the key survives. Clearing site data
loses that ability. Deleting a local run leaves the shared sample active.

[Storage rules](../migrations/0002_pool.sql) seal five runs of the same
region, spot and rules version. Removing one excludes the entire group
from future aggregates. Sealed groups never refill. Above 1,000 rows per
region and spot, rotation removes the oldest sealed group and obsolete
rules. There is no time-based expiry.

[Withdrawal](../migrations/0004_pool_withdrawals.sql) atomically removes
the active sample and records only the SHA-256 digest of its key, even
if the upload has yet to arrive. The latest 4,096 distinct withdrawal
digests are kept in insertion order without timestamps or sample data.
Delayed uploads using those keys are blocked. Protection ends after
eviction. A deliberate new share uses a fresh key. [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)
can retain earlier states for seven days on Free or 30 days on Paid.
