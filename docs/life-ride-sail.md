# Horse training and barter

Checked 19 December 2026. Plans use the selected market region for storage.
Rates, sale quotes, voyage times and exchange totals come from the player.
These estimates cannot observe the game client or regional changes.

## Horse training and offers

- Use Mount EXP remaining to a target, with the current buffs reflected in
  the observed rate. The timed ride helper rounds EXP gained times 60 divided
  by minutes ridden to the nearest whole EXP/h. Only the applied rate is
  saved. Time rounds up to whole minutes. The local finish assumes a start
  now. No positive EXP or no pace means no estimate.
- [Pearl Abyss stable rules](https://www.sa.playblackdesert.com/pt-BR/Wiki?wikiNo=42)
  describe Training level adjustments and Imperial delivery at level 15+
  for eligible mounts. [BDO Nexus](https://bdonexus.info/wiki/training-level-and-horse-value/)
  records the 30% base tax. [BDO Foundry](https://www.blackdesertfoundry.com/mounts-guide/)
  confirms that Value Packs do not affect horse tax. The editable percentage
  is the total kept from a Horse Market listing, initially 70%. Round the
  proceeds down to whole silver. The Imperial offer already represents
  silver received. Subtract purchase and training costs from each route.
  Exclude sale delays and non-silver rewards such as seals.

## Barter

- [Pearl Abyss ship comparison](https://www.tw.playblackdesert.com/zh-TW/News/Detail?countryType=zh-TW&groupContentNo=2205)
  and the [Carrack table](https://grumpygreen.cricket/bdo-epheria-caravel-upgrade/)
  supply the base capacities below, cross-checked against the
  [ship upgrade table](https://bdo-foxtrading.com/en/guide/ship.html).
  Choosing a ship sets only the LT limit. Use the actual usable limit
  after gear and crew adjustments, or enter one directly.
- [Barter mechanics](https://grumpygreen.cricket/bdo-barter-sailing/)
  cover weight and parley. Each stop represents one group of exchanges.
  Unload first, load next, subtract the total parley spent. Use separate
  stops for intermediate changes. The first cargo and parley failures are
  independent. The initial cargo counts toward peak load. A negative load
  makes subsequent estimates provisional. Travel times move with the stop.
  Check the path, contents, slots and times in game after reordering.
- Net silver requires both total proceeds and total expenses, including
  the cost of goods. Enter 0 explicitly for no cost. Older saved voyages
  with no quotes retain all their stops and have unknown net silver.

## Artwork

All files in `public/bdo/life/ride-sail/` are original 44 x 44 Pearl
Abyss PNGs without edits. The numeric filenames match item IDs verified
against the [EU market catalog](https://api.arsha.io/v2/eu/market?lang=en)
for names only. Ship buttons use Ship License icons. The saddle and seal
identify sale methods without adding any equipment or rewards to estimates.

| Subject | Official source and local filename | Base LT |
| --- | --- | ---: |
| Epheria Sailboat | [49011.png](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/49011.png) | 5,000 |
| Epheria Frigate | [49009.png](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/49009.png) | 4,000 |
| Epheria Carrack - Advance | [49029.png](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/49029.png) | 16,500 |
| Epheria Carrack - Balance | [49030.png](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/49030.png) | 15,000 |
| Epheria Carrack - Volante | [49031.png](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/49031.png) | 13,500 |
| Epheria Carrack - Valor | [49032.png](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/49032.png) | 13,500 |
| Granverre Leather Saddle | [52706.png](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/52706.png) | - |
| Golden Seal - Imperial Training, [named in the announcement](https://blackdesert.pearlabyss.com/Console/en-US/News/Notice/Detail?_boardNo=12017) without ID | [seal.png](https://s1.pearlcdn.com/NAEU/Upload/News/696807f130420241106104234736.png) | - |

The finish estimate frames the existing `ember-steed.jpg` with CSS.
Its kit path and the [credit and reuse conditions](artwork.md) apply
here as well. If art fails, labels and controls remain available. Black
Desert and its artwork belong to Pearl Abyss. This is an independent,
noncommercial site under the [Fan Content Guidelines](https://account.pearlabyss.com/en-US/Policy/Policy?_policyNo=42).

When updating, check the source rows and patch notes for changes, update
the ships in `src/life/rideSail.ts` or base payout in `src/life/model.ts`,
and refresh this table and date. Verify each new icon against its named
entry and official URL. Run the life tests and repeat the two-stop
walkthrough from [the review brief](player-workflows.md).
