# Central Market data

Verified 2026-12-19 against [Arsha v2](https://www.postman.com/bdomarket/arsha-io-bdo-market-api/collection/qpavrc8/bdo-market-api-v2)
and live EU PC responses. Market availability and freshness depend on the
selected Arsha region. Prices are observations, not guaranteed fills. Item
images load from Pearl Abyss's public trade market CDN.

Both runtimes serve `GET /api/market?region=eu` with these options.

- `&q=caphras&page=1` searches the regional English catalog for all supplied
  words or an exact ID, 20 results at a time. The default puts the largest
  lifetime trade counts first. Search stock spans listings. Select an item to see individual tiers.
  `main` and `sub` select numeric game categories. Each regional catalog
  returns its unfiltered group counts. Apply `stock=listed` or `stock=empty`
  and `sort=trades|price|stock|name` with `dir=asc|desc` before pagination.
  Equal values use ascending numeric ID. Without direction, name and price
  ascend, while trades and stock descend. Tax and Central Market add
  `match=exactFirst` for nonempty searches without a selected sort to
  prioritize an exact numeric ID, exact name and then all whole words before
  substring matches. This places Deboreka Ring above Deboreka Earring even
  when Earring has more trades. An explicit `sort` or `dir` overrides
  relevance across all pages, even on a saved link. Favorites reuse the
  backed-up regional watchlist and exact enhancement IDs.
- `&id=10010&sid=19` selects a listing. The returned variants preserve
  [combined enhancement levels](https://www.postman.com/bdomarket/arsha-io-bdo-market-api/request/bgmjqbv/getworldmarketsublist).
  The response SID identifies the tier for orders, history and volume.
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
Market uses only listing counters. Category, catalog and outfit counters
can have different cache ages or groupings even for a single listing.

Both runtimes also sample one region per five-minute tick, rotating through
nine regions. The [collector](../../server/market.ts) reads the newest 1,024
rows across regions via the hour index, looking back up to 24 hourly
intervals. Each item and SID pair gets one place based on its most recent
observation. The oldest of these goes first. A successful sample moves
the pair to the back. Skip pairs already recorded in the current UTC hour.
A busy region can push another region's observations outside this global
window, so a return visit can still be necessary.

For each PC region four of the 16 slots rotate among the 32 most traded
items from its December 19 [catalog](https://api.arsha.io/v2/eu/market?lang=en).
To refresh, substitute each PC region code in that URL, order the full
catalog by descending totalTrades and take the first 32 distinct IDs.
Use only SID 0 from live regional listings. This covers all 32 over eight
successful regional ticks (six hours). These base listings also fill spare
capacity. Other tiers compete for the ordinary visit slots. Console has
no archived ranking and uses all 16 for observed pairs. Each tick takes
at most one Arsha item batch, one indexed read, one bulk insert and one
prune of up to 16 expired records. Visits prune up to 100. Upstream
availability, cache age and scheduling affect the next reading.
Apply migration 0003_market.sql to a local Worker database
before testing persistence. A missing table leaves prices available.

An availability claim requires the sum of all ask quantities to match
the listing stock for this tier and the highest bid to be below the
lowest ask. Arsha can refresh them at different times. For example, on
19 December the [EU TET Deboreka Ring listing](https://api.arsha.io/v2/eu/item?id=12094&lang=en)
reported one unit while [its book](https://api.arsha.io/v2/eu/orders?id=12094&sid=4&lang=en)
showed two, one each at 19.1B and 19.2B. The UI shows both counts and
withholds the wait estimate until they agree.

The [order model](preorderModel.ts) counts offers at or below the selected
price toward the requested quantity, taking the cheapest eligible offers
first. Compare the next higher offer that can improve the fill with the
lowest price that covers the entire request. Each total uses the quantity
taken at each seller price. If stock runs out, only partial costs are known.
Costs beyond safe whole-silver precision are withheld. A price below
the cheapest offer or a sale from the last 24 hours can require a seller
to accept less. For the remainder, add all units bid
higher and at the same price. Divide that demand by measured daily sales
across the entire tier. A lower bid may never match if the market stays
above it. New bids and changes to replenishment can alter the result.
For [EU Teff Flour Dough](https://api.arsha.io/v2/eu/orders?id=7206&sid=0&lang=en)
on December 19 a bid at 4,490 faced 10,000 units higher and 5,000 equal.
For [Carrack Advance](https://api.arsha.io/v2/eu/orders?id=49029&sid=0&lang=en)
two of three units were offered at 46.1 billion or below. Raising the price
to 46.4 billion covered all three for 138.6 billion silver. A request
for five needed a 48.3 billion limit and cost 234.9 billion across all four
offer levels. Measured tier sales remain visible for immediate fills.

Require two observations at least 30 minutes apart. This avoids projecting
sub-minute counter jumps over a full day. Caching still affects the result.
Fewer than three readings, fewer than ten traded units or less than a day
is a thin sample. A flat counter gives no positive pace. Last sale time
cannot establish bundle size.

The [Pearl Abyss patch notes](https://blackdesert.pearlabyss.com/Asia/en-US/News/Notice/Detail?_boardNo=1113)
and [Steam announcement](https://store.steampowered.com/news/posts/?enddate=1566414191&feed=steam_community_announcements)
give a standard price band of 7.5% either side of base. The permitted
steps and the hard price limits can narrow that range. Only observed
ladder prices and the listing base are selectable. The
[official guide](https://www.sa.playblackdesert.com/PT-BR/Wiki?wikiNo=47)
and [maximum-price explanation](https://grumpygreen.cricket/bdo-central-market/)
describe random selection on contested maximum bids. The app warns when
there are competing units at the listing's absolute priceMax. For EU
Teff Flour Dough, base was 4,190 and the ceiling was 4,500. A top bid below
the ceiling still follows ordinary matching. The turnover calculation
describes the time to trade an equivalent volume. It cannot resolve an
individual's lottery odds or queue position.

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

Applying a picker price requires one matching regional item and SID with
a positive base price. A failed refresh or snapshot over 30 minutes old
requires a new quote. Existing receipts and manual amounts remain editable.

The [buyer comparison](tax.ts) uses the highest bid for that same region,
item and SID. Compare net proceeds at the bid and the listing base using
the same tax treatment and the smaller of requested quantity and bid depth.
For example, the EU Carrack Advance book had a single unit bid at 41.7
billion. At 30% collection bonus the bid nets 35,236,500,000, compared
with 38,025,000,000 at the 45 billion base. Neither price guarantees a sale.
A partial bid leaves the receipt unchanged. When the bid covers all units
the player can apply its price or undo it without changing quantity or bonuses.
Stale, missing, crossed or contradictory books cannot supply a bid comparison.

The receipt links carry the selected item ID, enhancement listing, regional
price and quantity. Choosing another listing in the receipt picker replaces
the current URL hash with the new listing, keeping the quantity and regional
quote data in the link. A price selected from the order book replaces the base
price. Recipe links can supply a whole batch cost so profit remains exact
when the cost per output is fractional. Otherwise the entered cost is per
item. In target mode, the calculator settles the minimum whole-silver unit
price, which can produce a slightly higher net than requested. Value Pack
impact is the difference between the two rounded payouts at that unit price.

The weekly movement compares the latest dated price with a price exactly
seven days earlier. Both must be positive and the latest must be within
48 hours of retrieval. The [EU Herald's Crystal history](https://api.arsha.io/v2/eu/history?id=821250&sid=0&lang=en)
on December 19 ended on December 18 UTC, with 12,500,000 on both December 11
and December 18. This is a measured 0% change. Missing endpoints, invalid
dates, future prices or stale data suppress the comparison.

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
