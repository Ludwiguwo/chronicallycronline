# Central Market data

Verified 2026-12-19 against [Arsha v2](https://www.postman.com/bdomarket/arsha-io-bdo-market-api/collection/qpavrc8/bdo-market-api-v2)
and live EU PC responses. Market availability and freshness depend on the
selected Arsha region. Prices are observations, not guaranteed fills. Item
images load from Pearl Abyss's public trade market CDN.

Both runtimes serve `GET /api/market?region=eu` with these options.

- `&q=caphras&page=1` searches the regional English catalog for all supplied
  words or an exact ID, 20 results at a time. An empty query sorts by lifetime
  trades. Search stock spans listings. Select an item to see individual tiers.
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

[Standard tax arithmetic](https://bdoatlas.com/market/tax-calculator/) uses
65% times 1 plus the sum of collection bonuses expressed as a fraction.
Value Pack contributes 30%, and either a ring or trade pass contributes 5%.
Other bonuses are editable from 0 to 15%. Net proceeds round down once per
batch. Minimum offer prices round up to the next whole silver. These estimates
exclude game price ticks, legal price ranges and Pearl Shop exemptions.

The receipt links carry the selected item ID, enhancement listing, regional
price and quantity. A price selected from the order book replaces the base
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
