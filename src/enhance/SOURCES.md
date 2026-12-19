# Enhancement inputs

Checked 19 December 2026. For the equipment picker, failstack calculation,
family rules, price lookups and return to Gear, see
[Enhancement decisions](../../docs/enhancement-decisions.md). The manual
calculator presets below are PC references. Confirm the selected
region and platform in the game client, especially on console.

- [Pearl Abyss Ancient Anvil](https://www.sa.playblackdesert.com/pt-BR/Wiki?wikiNo=395)
  describes one essence per failure, including protected failures. At the
  threshold the next attempt succeeds and still costs the regular materials.
- The [Blackstar weapon](https://bdodb.wiki/items/blackstar-amulet?level=20),
  [Sovereign weapon](https://bdodb.wiki/items/sovereign-longsword?level=10)
  and [Kharazad necklace](https://bdodb.wiki/items/kharazad-necklace?level=10)
  listings supply Cron counts and essence limits by target tier. The Blackstar
  PEN limit of 15 also matches the [2025 reduction](https://www.blackdesertfoundry.com/global-lab-updates-21st-february-2025/).
- [Cron cost and extraction table](https://www.blackdesertfoundry.com/cron-stone-cost-list/)
  gives the 3,000,000 silver vendor rate, 993 for premium outfits, 801 for classic
  outfits, and individual piece counts. The armor set combines helmet, chest,
  gloves and shoes. The awakening preset adds the awakening weapon.
  Market and Outfits share the [listing rules](../../docs/extraction-data.md).
  Links preserve explicit counts. Unknown or exceptional sets require player
  confirmation of the pieces or yield, even for an older saved count.
- [Caphras by level](https://www.blackdesertfoundry.com/caphras-stones/)
  supplies the PEN boss armor, main, sub and awakening stone counts. Use the
  standard boss armor row for Dim Tree after the
  [cost equalization](https://garmoth.com/guides/post/complete-gearing-guide).
  Custom mode accepts any remaining stone count.

The manual forecast models repeated attempts at one level, with optional
linear chance growth in percentage points per failure. Each attempt costs
materials multiplied by the probability of reaching it. Protection applies
only to uncertain attempts. Each failure also incurs the entered recovery
cost, which can include a regrade estimate. The model omits stack soft caps,
other enhancement levels, hammer inventory, events and resale. This manual mode
uses the player's prices. Linked quotes stay in preview until saved or applied.
The enhancement rate uses the cheaper replenishment source per stone. The
Cron purchase comparison separately minimizes cash outlay over whole boxes
and vendor top-ups after deducting owned stones. Stored inputs are per region.

When there is no linked or saved price override, Caphras requests the
regional [Arsha](https://api.arsha.io/) quote via the site's market API
for 721003, sub-ID 0. The UI shows the retrieval time and flags cached
fallbacks. A missing or invalid quote leaves purchase cost unknown unless
inventory already covers the upgrade. Enter a manual price to override it.

The four set presets select the seven component switches by slot.
Gloves and shoes both contribute 87 stones and stay distinct in backups.
Manual yields remain available. A 2.5B premium set yields 993 stones. For
3,670 stones with none owned, three sets and 691 at 3M each cost 9.573B.
The corresponding enhancement rate is 2,517,623 per stone rounded. Toggling
protection off preserves the preset's stone count. Setting an expected
silver goal with omitted costs requires acknowledging the exclusion.

[Illustration register](../../docs/enhance-art.md)

The Cron calculator requests the selected region's existing outfit feed.
An unpriced set previews a matching ranked quote without saving it. The
listing and the feed must agree on the yield, including verified event
boxes for the classic preset. Steady ordering
prefers available stock, then shorter reliable fill time (or expected
time), then lifetime sales. The price uses the lowest ask or a preorder
estimate. The time describes the order book, item or regional sync, in
that order. Failed syncs and quotes older than 30 minutes are labeled stale.
Changing a known linked set or yield removes the linked price, name and ID.
Uncertain sets retain the price while the player checks the contents.
A player-entered price remains editable independently. Missing offers
leave manual pricing and the vendor route available.
