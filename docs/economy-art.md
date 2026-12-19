# Market, outfit and production artwork

Checked 19 December 2026. The [artwork register](artwork.md) covers Pearl
Abyss terms, attribution and use conditions. No new raster files ship with
these views. Item icons load unmodified from the NA/EU Central Market CDN
using [the shared URL builder](../shared/itemIcon.ts). CSS controls size.

| Browse choice | Pictured item | Original |
| --- | --- | --- |
| Caphras Stone | Caphras Stone | [721003](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/721003.png) |
| Black Stone | Black Stone | [16001](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/16001.png) |
| Blackstar | Blackstar Armor | [719902](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/719902.png) |
| Meals | Valencia Meal | [9609](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/9609.png) |
| Elixirs | Elixir of Frenzy | [672](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/672.png) |
| Ores | Iron Ore | [4001](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/4001.png) |

Market search, watchlist, outfits, recent sales and linked receipts use the
regional item's numeric ID, independent of enhancement level. Cron actions
and the generic market sale reuse [the registered tool art](tool-art.md).

The [recipe catalog](../src/craft/catalog.ts) pairs every marketable
ingredient, product and box ingredient with its English name and market ID.
Each pair matched the EU listing from the [market API](../src/market/SOURCES.md)
on the check date. For example, [9202](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/9202.png)
identifies Pickled Vegetables in the recipe picker, packing comparison and
tax receipt. To recheck, request catalog IDs in groups of up to 16 using
`/api/market?region=eu&ids=9202,9213` and compare the returned names.

Failed images retain the item name and a neutral unavailable-image glyph.
The six [shop ingredients](https://bdodb.wiki/npcs/nerasabi-alom) have no
verified Central Market image. Salt, Sugar, Leavening Agent, Deep Frying
Oil, Cooking Wine and Mineral Water use a store glyph and text. Custom
ingredients retain the player's labels.
