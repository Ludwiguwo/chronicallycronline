# Gear loadouts

Open [Gear Builder](https://garmoth.com/character/default) for the public desktop reference. In ChronicallyCronline, start at `/character/default`. The middle column holds saved crystal, consumable and skill add-on presets. Select an artifact or one of its sockets on the equipment wheel to edit the pair directly.

## Saving and equipping

- Choose a preset with the radio controls or use **Create New**. **None** and **Unlink preset** clear the corresponding selection from the build. They keep the saved copy.
- **Manage presets** opens the library. You can rename, duplicate, delete, import, export, reorder or copy a selection from another build. **Save** updates the saved copy. **Save & equip** also applies it to the active build. Closing a changed draft asks before discarding it.
- A build keeps its own copy of an equipped loadout. Editing or deleting a saved preset leaves equipped copies intact. A later manual edit appears under the current build name. Switching away saves that manual selection first. If the library is full, the switch stops until there is room.
- Each type holds up to 20 presets in `gear.loadouts.crystals.v1`, `gear.loadouts.consumables.v1` or `gear.loadouts.addons.v1`. The first visit provides an editable example. A deliberately emptied library stays empty. Build undo operates on equipped values. Library reordering and deletion are separate.
- A JSON export uses the validated version 1 `cronline-gear` format for a single part. It includes the preset name, selected duration overrides and any skill rotation notes for the exported part. It leaves out unit prices, inventory, the character name and build notes. PNG exports also omit rotation notes. Files are created locally.
- The drag handles support pointer and keyboard input. Focus a handle, press Space, move with the arrow keys and press Space again to drop. Escape cancels. In search menus use the arrow keys and Enter to choose. Right-click, Delete and Backspace clear a focused crystal, artifact, lightstone or compact skill row.

## Editors

| Standalone route                                                                                                                    | Inline component  | Direct editor      |
| ----------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ------------------ |
| [Crystal planner](../src/features/gear/CrystalPage.tsx) · `/crystal-planner/user`                                                   | `CrystalPanel`    | `CrystalEditor`    |
| [Consumable planner](../src/features/gear/ConsumablesPage.tsx) · `/consumable-planner/user`                                         | `ConsumablePanel` | `ConsumableEditor` |
| [Skill add-ons](../src/features/gear/AddonsPage.tsx) · `/skill-addon-planner/user`                                                  | `AddonPanel`      | `AddonEditor`      |
| [Artifacts](../src/features/gear/ArtifactsPage.tsx) · `/artifacts/combat/lightstone/sets` or `/artifacts/lifeskill/lightstone/sets` | `ArtifactPanel`   | `ArtifactPanel`    |

Every entry reads the shared `Planner` context. Direct editors skip the saved preset menu. The [preset manager](../src/features/gear/LoadoutPanel.tsx) supplies a nested context for an isolated draft. `ArtifactPanel` takes optional zero-based `slot` (0–1) and `socket` (0–3) props. [SetPicker](../src/features/gear/ArtifactEditor.tsx) also accepts optional `recipes`, `effects` and `selectedSet` props for the life builder. If only one recipe category is supplied the picker hides the category tabs.

### Crystals

The board holds 12 ordinary, two quest, two awakening weapon and one outfit socket, plus six Dawn sockets for matching Kharazad or Ekleta accessories. Switching between those two families keeps the socket and its effects active, including when a cup is applied. A locked crystal stays visible and priced. Its effects stay inactive until unlocked. Choosing a saved preset keeps the receiving character’s unlocks. **Save & equip** also applies unlock changes made in the draft.

Arena of Solare crystals live in equipment sockets. Hoom and Macalod grant their two-piece and four-piece bonuses once each across all equipped Arena items. Regular presets have separate counts, so a single Arena Hoom and a regular Hoom do not form a pair. Two Arena Corrupted Light Crystals grant 22% critical damage. [Focused checks](../tests/gear-rail.test.mjs) cover up to six crystals, mixed presets, item removal and the source breakdown.

The [catalog](../src/features/gear/crystals.ts) has 159 standard crystals, three Ancient Spirit crystals and 23 Dawn variants. Group caps include planned sockets. Replacing the current crystal frees its place before the limit check. Basic, HAN and Ultimate grades share a family’s two- and four-piece thresholds. Each threshold applies once. Ultimate pieces have a separate socket cap. Dawn AP costs affect hidden AP. Hidden damage reduction and evasion are included once in their corresponding totals.

### Consumables

Search names and effects, filter by replacement group, switch between the list and grid, or sort within a section. A selected item toggles off. A replacement identifies the affected selection before applying it. The combined church blessing replaces the three older individual blessings. [Replacement rules](../src/features/gear/consumables.ts) separate 422 groups across 17 families. Different elixirs can be combined. A draught replaces them, and a Cron meal replaces individual foods. The three mixed potions replace their corresponding ingredients. Armor replaces Defense and Will. Some similarly named food, books, scrolls and events can coexist. This describes what can be selected in the planner. Verify in-game stacking before purchasing supplies.

The [catalog](../src/features/gear/buffCatalog.ts) includes all 902 public entries and three older church blessings. The public selection includes 868 timed character or target effects, 22 instant items and 12 worker or sailor recovery items. Distinct versions of Book of Combat, Wise Housekeeper and Ready to Subjugate carry effect labels. Descriptive effects such as frostbite immunity appear in the summary even where the stat model has no corresponding number.

The full planner accepts 1–1,440 session minutes and whole-minute duration overrides. Clearing an override restores the exact default, including 20 seconds, 30 seconds or 5 minutes 30 seconds. The session charges a full dose at each start. Hourly cost is prorated. An instant item counts once with no scheduled refresh or recurring hourly cost. Companion accepts up to 24 choices and flags a partial import. Inventory reduces the quantity to buy. A unit price override, including zero, takes precedence over a fixed cost or market quote. An asterisk marks a partial subtotal. The schedule shows 100 refresh times at a time.

### Skill add-ons

Choose a class and style, open one of six rows, then pick a skill and two different effects. A named skill unlocks at level 50, 52, 54, 56, 58 or 60 according to position. Names differing only by rank, punctuation, case or diacritics count once, except for four distinct Witch Succession rows with separate popularity values. Repeating an effect on several skills contributes once. The total assumes simultaneous uptime. A saved rotation can be equipped only on a matching class and specialization.

The [compact picker](../src/features/gear/AddonPicker.tsx) shows 1,381 rows from 1,377 class and style entries across 32 classes. It preserves the observed order, usage percentages, popular selections and available effect pairs. Select an effect to advance to the second slot. Choosing the second effect saves the pair. Drakania’s stance-specific skills have distinct names. Agent has Main and Succession entries in the observed catalog. The standalone **Find skill** picker retains the older 749-entry [publisher patch index](../src/features/gear/skillCatalog.ts), cooldown evidence and manual names. A historical or custom name without verified artwork uses the class emblem. Earlier effect keys and templates remain readable.

### Artifacts and lightstones

The [builder catalog](../src/features/gear/builderLightstones.ts) uses 25 combat and 24 life artifacts, 85 stone choices and 165 recipes. Of those recipes, 83 have original and amplified combat previews and 82 are Lifeskill sets. **Guide values** in the standalone tool shows the [164 published recipes](../src/features/gear/combinations.ts) and 84 guide stones. The builder includes Disrupt and The Wild: Edania. Flora skill-specific EXP is 3% in the builder. Several [Lifeskill mastery bonuses](gear-lifeskill.md) also differ from the guide.

Each equipped artifact activates two sockets. Right-clicking an artifact on the wheel preserves the planned stones. Removing it in the editor clears that pair. **Pick Set** replaces all four slots and clears the fourth for a three-stone recipe. Amplified stones retain their base identity for matching. A four-stone match takes priority over a three-stone match. **Including Lightstone Effects** toggles the individual stone contributions in the preview. Favorites use `gear.lightstone-favorites.v1`.

## Catalog evidence and artwork

The December 29, 2026 reference pass used public [crystal](https://garmoth.com/crystal-planner/user), [consumable](https://garmoth.com/consumable-planner/user), [skill](https://garmoth.com/skill-addon-planner/user) and [artifact](https://garmoth.com/artifacts/combat/lightstone/sets) pickers. Positive market IDs match English names in the [market directory](../src/data/market-directory.json). The planner requests quotes for positive market IDs only. Negative IDs are local to the corresponding catalog.

- [Artwork helpers](../src/features/gear/loadoutArtwork.ts) resolve 884 distinct local skill WebPs and 149 WebPs for 183 nonmarket buff IDs. The 722 market consumables use the [item register](sources/item-sources.json). Rows 1418 and 1419 use Pearl Abyss market art because the public picker displayed a placeholder. Other item filenames follow the observed images even when the sprite number differs from the market ID.
- Bound crystal artwork uses `90_000_000 + Math.abs(id)`. The 46 bound and reformed artifact images use `91_000_001` through `91_000_046`. These artwork keys never become market requests.
- Pearl Abyss documents [crystal slots](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=319), [artifacts](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=250), [stone recipes](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=246) and [skill unlocks](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=187). BDO Codex supplies additional tooltip evidence for [Macalod](https://bdocodex.com/us/item/15666/), [Hoom](https://bdocodex.com/us/item/15667/), [Gervish](https://bdocodex.com/us/item/15665/), their [Ultimate](https://bdocodex.com/us/item/15252/) [grade](https://bdocodex.com/us/item/15253/) [variants](https://bdocodex.com/us/item/15251/) and [JIN Dawn](https://bdocodex.com/us/item/15270/).
- The public planner and Codex disagree on some bonuses. This catalog follows the planner for BON and WON Dawn accuracy (+50 each, with −18 and −16 AP), BON and WON Dawn evasion HP (+100 and +125) and [Sturdiness](https://bdocodex.com/us/item/15217/) (+10% grapple resistance). Check local tooltips for regional changes.
- For rows with no visible effect on the public planner, additional sources include [Mesima tea](https://bdocodex.com/us/item/9366/), [red bean porridge](https://bdocodex.com/us/item/820825/), [coconut pasta](https://bdocodex.com/us/item/9308/), [stir-fried vegetables](https://bdocodex.com/us/item/9241/), [Thorn](https://bdocodex.com/us/item/666/), [Sharp Thorn](https://bdocodex.com/us/item/667/), [the swamp ornament](https://bdocodex.com/us/item/3025/) and [Marking Reagent](https://bdocodex.com/us/item/761/). Sharp Thorn uses the planner’s 20-minute timer. Codex lists 15 minutes.
- Bleeding durations of 9, 15 and 27 seconds follow [tier 1](https://bdocodex.com/us/skill/7008/), [tier 2](https://bdocodex.com/us/skill/7021/) and [tier 3](https://bdocodex.com/us/skill/6844/) examples. [Stance descriptions](https://bdocodex.com/us/skill/7002/) distinguish Drakania skills. Target speed reductions retain the older 4, 7 and 10 second planning values. Other tooltip examples show 3, 4 and 5 seconds. Verify current values with a Skill Instructor.

Run `node --test tests/gear-loadout*.test.mjs tests/gear-builder-artifacts.test.mjs` to check catalog and artwork coverage, validation, preset persistence, sharing, totals and rendered planner controls.
