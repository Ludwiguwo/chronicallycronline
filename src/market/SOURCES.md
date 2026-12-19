# Central Market data

Verified 2026-12-19 against [Arsha v2](https://www.postman.com/bdomarket/arsha-io-bdo-market-api/collection/qpavrc8/bdo-market-api-v2)
and live EU PC responses. Market availability and freshness depend on the
selected Arsha region. Prices are observations, not guaranteed fills. Item
images load from Pearl Abyss's public trade market CDN.

Both runtimes serve `GET /api/market?region=eu` with these options.

- `&q=caphras&page=1` searches the regional English catalog for all supplied
  words or an exact ID, 20 results at a time. An empty query sorts by lifetime
  trades. Search stock spans listings. Select an item to see individual tiers.
  `main` and `sub` select numeric game categories. Each regional catalog
  returns its unfiltered group counts. Apply `stock=listed` or `stock=empty`
  and `sort=trades|price|stock|name` before pagination. Favorites reuse the
  backed-up regional watchlist and exact enhancement IDs.
- `&id=10010&sid=19` selects a listing. The returned variants preserve
  [combined enhancement levels](https://www.postman.com/bdomarket/arsha-io-bdo-market-api/request/bgmjqbv/getworldmarketsublist).
  The order book and UTC daily price series are nullable if the upstream
  request fails. An empty array indicates an empty response.
- `&ids=721003,16001` retrieves up to 16 item IDs for quotes. The local
  watchlist compares the base price of one exact listing with the saved
  inclusive threshold. Opening or refreshing the market checks the list.
  Saved observations include timestamps. There are no background alerts.

Arsha can cache observations for 30 minutes. The bounded in-memory cache adds
up to five minutes for the search catalog and one minute for listings. On
failure, a dated fallback can be served for up to 30 minutes from retrieval.
Otherwise the API returns 502. The cache is per process or Worker isolate.
Times in `fetchedAt` and history use Unix milliseconds. A listing's
`lastSoldTime` uses Unix seconds, as supplied by Arsha.

## Agent Awakening search

The [December update](https://blackdesert.pearlabyss.com/Asia/en-us/News/Notice/Detail?_boardNo=34962)
introduced Wraith Scythes. The [BDX item changes](https://bdx.gg/items/changes/)
identify the items. If the regional catalog lags, [market search](../../server/market.ts)
checks regional item details for Awakening (main 10) or, with no main
category, a matching English name query or exact numeric ID. It adds only
missing IDs with the expected English name and a positive SID 0 base price.
Existing catalog entries stay intact. Search uses Arsha's Wraith subcategory
when available. The fallback `WRAITH_GROUP` (100010) stays local and is
never sent to Arsha.

The [EU](https://api.arsha.io/v2/eu/item?id=731131,933202,933201,933203,933210,933211,747431&lang=en),
[NA](https://api.arsha.io/v2/na/item?id=731131,933202,933201,933203,933210,933211,747431&lang=en)
and [KR](https://api.arsha.io/v2/kr/item?id=731131,933202,933201,933203,933210,933211,747431&lang=en)
checks found separate +13 through PEN listings for Blackstar, Dandelion
and Wailing. Whispering, Dragon Slayer and Hughol's had only Base with a
positive reference price and no observed trades. Sovereign had a zero price
and is excluded. See the [equipment checks](../../docs/equipment-data.md#agent-awakening-on-pc).

## Estimating a preorder

The [Pearl Abyss guide](https://www.sa.playblackdesert.com/pt-BR/Wiki?wikiNo=47)
shows the category tree, search, price ladder and random matching at
the upper price. The 2026-12-19 [EU English catalog](https://api.arsha.io/v2/eu/market?lang=en)
contained 11,697 distinct item IDs in 18 groups and 188 group/subgroup pairs.
The browser pairs those IDs with English labels in Categories.tsx. Some labels
describe the contents because Arsha supplies IDs only. Unrecognized groups
remain browsable by number. Each category icon is its most traded EU item in
that sample. See the [art register](../../docs/artwork.md) for the unmodified
Pearl Abyss CDN URL pattern and terms. Item colors are available for
equipment whose name and ID both match the local Gear catalog.
[BDO Database](https://bdodb.wiki/items/kzarka-longsword) grades 0 through
5 correspond to white, green, blue, yellow, red and purple. Other items
keep neutral labels.

Compare [Kzarka listings](https://api.arsha.io/v2/eu/item?id=10010&lang=en),
[the base order book](https://api.arsha.io/v2/eu/orders?id=10010&sid=0&lang=en)
and [daily prices](https://api.arsha.io/v2/eu/history?id=10010&sid=0&lang=en).
The first gives cumulative trades by SID. The last contains prices only.
No documented Arsha volume series was found. On detail visits both SQLite
and D1 record the first fresh total per UTC hour by region, ID and SID.
Reads use at most 336 prior samples from the last 14 days. The current fresh
observation supplies the endpoint. Decreasing totals break the series.
Old rows are pruned in batches of 100 on observation. There is no background
catalog sweep. A single unenhanced listing can extend its short sample
from the regional outfit tracker's existing counters for the exact ID.
Grouped levels and items with multiple variants never use those counters.
Apply migration 0003_market.sql to a local Worker database
before testing persistence. A missing table leaves prices available.

An availability claim requires the sum of all ask quantities to match
the listing stock for this tier and the highest bid to be below the
lowest ask. Arsha can refresh them at different times. For example, on
19 December the [EU TET Deboreka Ring listing](https://api.arsha.io/v2/eu/item?id=12094&lang=en)
reported one unit while [its book](https://api.arsha.io/v2/eu/orders?id=12094&sid=4&lang=en)
showed two, one each at 19.1B and 19.2B. The UI shows both counts and
withholds the wait estimate until they agree.

For sold-out listings, model one unit at the best active bid, or base if
nobody is bidding. Estimate days as (bid units at that price + 1) divided
by daily unit sales at all prices in the same tier. A minimum six-hour span
limits the influence of upstream caching. Fewer than three readings, fewer
than ten trades or less than a day is a thin sample. A measured six-hour
window takes precedence even when no trades are recorded.

During warm-up only, at least 100 lifetime trades with a positive sale in
the last week can support a low-confidence scenario. Use the [outfit
tracker's shared supply estimate](../../shared/marketSupply.ts). Divide
lifetime units by 4,500 and apply a coarse activity weight of 100% up to
24 hours since the last sale, 85% through 72 hours and 60% through 168
hours. The shared minimum is 0.02 units per day. One update can represent
many units. Neither the last-sale gap nor the upstream cache interval
limits the number of units sold per day.

Test half to twice that pace, rounding outward to minutes, hours or days.
The market can shift between day and night, Arsha observations can lag
and the listing may be much newer than the assumed horizon. The interval
is a planning scenario with no measured probability coverage. Players
can enter an alternative rate separately when the book is available.
Higher bids, random matching at cap and bundled orders can materially
change the wait. Counts measure units and cannot identify a player's
place in a queue.

For a bulk example, the EU Potato counter rose from 5,573,211,344 in
[the regional catalog](https://api.arsha.io/v2/eu/market?lang=en) to
5,573,342,633 in [its only listing](https://api.arsha.io/v2/eu/item?id=7003&lang=en)
across requests about 57 minutes apart on 19 December. The 131,289-unit
difference illustrates how large a single update can be. Different
endpoints can have different cache ages, so these two values do not
establish an hourly rate. The [book](https://api.arsha.io/v2/eu/orders?id=7003&sid=0&lang=en)
showed 5,000 units bid at 3,000 silver. With the last sale inside 24 hours,
the warm-up model gives about 1.24 million units per day. At that depth the
one-unit scenario spans 2 to 12 minutes. Actual orders may fill outside it.

## Tax and proceeds

[Standard tax arithmetic](https://bdoatlas.com/market/tax-calculator/) uses
65% times 1 plus the sum of collection bonuses expressed as a fraction.
Value Pack contributes 30% at collection. The [Rich Merchant's Ring or
Old Moon Trade Pass](https://www.blackdesertfoundry.com/how-to-find-and-use-the-item-market-auction-house/)
contributes a single 5%. The ring preference is shared across tools. The
pass is specific to the current sale. Legacy saved combined toggles keep
their existing 5% via the ring field. [Family Fame](https://www.blackdesertfoundry.com/family-fame-guide/)
adds 0.5%, 1% or 1.5% at 1,000, 4,000 or 7,000 points respectively.
A legacy extra percentage retains its value. Remove any fame already
included there before entering points. Fame and extra share a 15% limit.

[Pearl Abyss](https://www.kr.playblackdesert.com/ko-kr/Adventure/History?_groupMasterNo=284)
identifies a T mark as exempt on the eligible first sale, and P as taxable.
[Event and random box provenance](https://www.sa.playblackdesert.com/es-MX/Wiki?wikiNo=47)
matters. A catalog ID alone cannot establish exemption. The player selects
the mark. We model 100% for T and 65% for P without collection bonuses.
These estimates assume a whole-silver floor once per batch, as individual
in-game rounding and regional exceptions have not been independently
verified. Minimum offer prices round up to whole silver. Limits and price
ticks are outside the calculation.

The receipt links carry the selected item ID, enhancement listing, regional
price and quantity. Choosing another listing in the receipt picker replaces
the current URL hash with the new listing, keeping the quantity and regional
quote data in the link. A price selected from the order book replaces the base
price. Recipe links can supply a whole batch cost so profit remains exact
when the cost per output is fractional. Otherwise the entered cost is per
item. In target mode, the calculator settles the minimum whole-silver unit
price, which can produce a slightly higher net than requested. Value Pack
impact is the difference between the two rounded payouts at that unit price.

The chart windows cover 7, 30 or 90 days ending at the last available
observation. Use the slider to inspect recorded dates, or open the full
daily table. Missing orders and history are reported separately.

## Purchase quotes

The [Gear handoff](../gear/SOURCES.md#quote-handoff) uses a regional
listing's base price. The lowest observed ask and highest active bid
describe the order book separately. A base price can differ from either.
An unavailable listing, failed refresh or cached fallback cannot issue a
new linked Gear price. Custom names need a manual match.

For [outfit extraction](../../docs/extraction-data.md), Market and Outfits
use the lowest ask and only the number of sellers' units at that price.
Catalog stock without a corresponding ask leaves availability at the
quoted price unknown. With no sellers, the preorder model uses the highest
active bid in the competitive band, then the last sale at or above base
or an estimated upper bid. Category-only rows use a 7.5% increase rounded
down to the 10M step used for these sets. Individual listing limits and
order book prices take precedence when available. These are estimates.
The regional tracker and a newly fetched listing can reflect different
observation times and levels of detail.
