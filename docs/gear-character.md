# Character, family progress and treasures

These pages share the selected [gear build](gear.md). Full build links include the character name, notes, family progress, mastery, passives and treasure checklist. Use separate builds to compare different progress.

## Builds on one character

**Create New Build** and **Clone** keep the same character unless you choose **Use a separate character**. Class, specialization, name, level, fitness, mastery ranks, journals, blessings, passives, fame and treasures update together. Each build retains its equipment, crystals, consumables, rotation, adjustments and build notes. A class change checks the other builds for incompatible weapons and skill rotations. One undo restores every affected build.

**Character Info** shows the number of builds sharing progress. **Separate this build** keeps a copy of the current values for independent edits. Older libraries, imports and templates start independently. The [library model](../src/features/gear/characterBuilds.ts) records links by build ID so renaming or reordering a build cannot break the group. Sharing a build never exports the links.

## Character Info

Open `/character/default/character-info` to change the character name, level, class or specialization. Search for a class by name. When a change would reset a loadout, review the confirmation before proceeding. Class changes clear class passives and skill add-ons, keep guild passives and remove incompatible weapons. The Shai awakening slot uses the planner’s Sol conversion. Changing class selects Awakening for Archer, Scholar and Wukong. All other classes start in Succession on a class change. The initial blank Warrior starts in Awakening. Shai, Archer, Scholar, Deadeye, Wukong and Seraph have one available style. A saved legacy choice is retained until edited.

- **Fitness** accepts Breath, Strength and Health through level 50. New edits apply their measured bonuses. Older builds with nonzero fitness start with **Apply bonuses** off because their gains may already be included in manual adjustments. Check those adjustments before switching it on. The last confirmed weight bonus is +40 LT through Strength 49. The reference showed a nonnumeric value at 50, so the planner keeps +40 LT and displays a note.
- **Mastery** accepts a grade and level for all eleven life skills. **Manual** edits the original baseline directly. The second number includes bonuses from equipment, guild fame and the active build. Guru 50 through Guru 100 share the same 800 baseline. The optional `lifeRanks` array retains the selected levels, including Beginner 1 at zero mastery. A raw baseline that differs from its stored rank takes precedence. A manual baseline remains separate from an explicit grade. All Mastery bonuses apply to every skill except Bartering.
- **Combat details** gives the combat type, class group, Super Armor reduction and level bonuses. **Build notes** accepts 500 characters. Older notes of up to 800 characters stay readable.

In Stats, **Fort Repair Time Reduction** combines all eleven skill ranks. Each Professional skill contributes −1, Artisan −2, Master −3 and Guru −4. The maximum reduction is −44. The tooltip shows a separate line and icon for every contributing skill. Manual mastery and equipment alone confer no rank.

The [progress calculations](../src/features/gear/characterProgress.ts) use public UI measurements taken with the same build at fitness levels 0 through 50, plus [56 rank combinations](sources/gear-life-builds.json) covering levels 1 through 180. The [checks](../tests/gear-life-stages.test.mjs) include all eleven skills at Guru 100, each skill individually, and mixed ranks. Empty fields contribute zero. Existing fitness values over 50 remain readable and grant at most the verified level 50 bonuses. See the [publisher’s character guide](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=8).

### Weapons on a class change

Changing class updates each build on the character. The [weapon table](../src/features/gear/catalog/weaponTransfers.json) matches equipment by its position in the class picker, including entries with identical names. Review the confirmation when a weapon has no matching replacement. The list identifies items that will be unequipped. A change of class removes the two-handed Trina axe. Undo brings it back.

Compatible weapons keep their enhancement, Caphras level, reforge positions and Arena crystals. A manual price stays with the same item and grade. For example, a Kutum Shield keeps its price on a switch from Warrior to Valkyrie. Changing to Ranger replaces it with a dagger and clears the override. Switching between Ninja and Kunoichi picks the first matching offhand, usually a Kunai. **Clone** on a single item keeps the exact Kunai or Shuriken where the receiving class supports it.

Shai’s ungraded Primordial Artina Sol carries a previous Sovereign enhancement for the return trip. A newly equipped Primordial Sol converts to a base Sovereign awakening weapon. Dandelion Caphras remain visible on Artina Sol but add no stats or Silver until you switch back. Agent’s Combatant’s Tuvala Hexround stops at PEN. Switching from a DEC Combatant’s Tuvala Shield uses PEN on Agent and restores DEC on Warrior. Selecting a different grade clears the stored level. Cloning the Hexround to Warrior copies the displayed PEN grade.

In the public guest builder, some class changes left a weapon at a grade the new class could not equip and the stats panel stopped displaying results. The [local conversion](../src/features/gear/weaponTransfer.ts) uses the highest supported grade up to the saved level, so the build remains editable. The [recorded comparisons](sources/gear-weapon-switches.json) cover results that could be read from the guest builder. The [additional checks](../tests/gear-weapon-switches.test.mjs) exercise returning from a capped class, linked builds, importing and undoing changes.

## Journals

The Gear Builder tab, Character Info and `/character/default/journals` use the same [JournalPanel](../src/features/gear/CharacterJournalsPanel.tsx). It reads `usePlanner()` and is a named export of [CharacterPage](../src/features/gear/CharacterPage.tsx). Click a page, a chapter check, a section check or **Enable All**. Arrow keys move between page buttons. Gold indicates partial completion and green means complete. Hover or focus a numbered page to read its reward.

| Selection                     | AP and AAP | DP and DR |    HP | Stamina | Accuracy | Evasion | Weight | Inventory |
| ----------------------------- | ---------: | --------: | ----: | ------: | -------: | ------: | -----: | --------: |
| 15 Bartali chapters, 71 pages |          6 |         6 |   877 |     438 |       29 |       8 |  28 LT |         4 |
| 6 quest rows, 10 rewards      |          4 |         4 |   123 |       0 |        0 |       0 |      0 |         0 |
| All 81                        |         10 |        10 | 1,000 |     438 |       29 |       8 |  28 LT |         4 |

Inventory slots appear in the journal summary. The [December 17, 2026 update](https://www.naeu.playblackdesert.com/en-US/News/Detail?groupContentNo=10989&countryType=en-US) moved the two regional AP and DP unlocks to Olvia Academy. Use A Gift for Papu, Mother’s Warning, Ruler of Taebaek and Dokkebi’s Gift for those four rewards, each counted once. Set Vials of Battle Fortune separately on the crystal planner after using them.

The summary lists each reward at the first selected page that grants it, in chapter order. Changing the order of your clicks leaves the summary unchanged. The [journal observations](sources/gear-journal-checks.json) and [tests](../tests/gear-journals.test.mjs) cover all 81 individual pages, 162 additions and removals, 42 chapter and quest checkbox changes and 14 selections made out of order.

The [journal model](../src/features/gear/characterJournals.ts) preserves earlier full-series tokens and their recorded bonuses from the [family progression overview](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=262). These differ from individual page totals, including the HP on Barrier of Infestation. Editing a series expands only that series into its individual page keys. A visible notice identifies older totals. Validation rejects duplicates and a full-series token alongside pages from the same series. See also [Adventure Logs](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=328) and the [publisher’s earlier progression guide](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=313).

## Passives and guild fame

At `/character/default/skill-passives`, select a guild rank or a class rank, or use the plus and minus controls. Click a class skill image to learn the next available rank. Hover or focus the image for the cumulative bonus and a rank dot for its own increment and required level. Select a Guild Fame threshold to enable every tier through that threshold. Select the same threshold again to clear the bonuses. Arrow keys move through ranks, including locked ranks. Red indicates a level requirement. Switching to Awakening clears the learned Succession ranks. Returning to Succession leaves those ranks at zero. Lowering the character level keeps existing ranks and their bonuses. You can step down one rank at a time, but the new level limits training. **Enable All** sets each skill with an eligible rank to the highest available rank and leaves fully locked skills unchanged.

The [rank observations](sources/gear-passive-ranks.json) and [tests](../tests/gear-passive-ranks.test.mjs) cover 1,183 rank tooltips across all 32 classes, 920 cumulative tooltips from untrained through fully trained, 25 guild ranks and ten fame thresholds. The [level 75 comparisons](../tests/gear-rail-sequence.test.mjs) cover all 58 available class and specialization combinations, including the selected skill names, artwork keys, ranks and the complete Stats panel. The [character regression tests](../tests/gear-character-model.test.mjs) cover the effect of switching styles and reducing a trained Warrior to levels 57 and 15.

The [passive definitions](../src/features/gear/characterPassives.ts) cover five guild passives, three common skills and all 32 classes. The `passives` map records rank counts by illustration stem. A shared icon can have different effects by class, as with Wizard and Witch. Hidden evasion and damage reduction are included once in the totals and recorded as subsets for the stat breakdown. Attack speed and casting speed stay separate. The ten [guild fame](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=59) thresholds are cumulative. Skills with no permanent bonus show **None**. The exact fame field and manual stat editor remain available for adjustments.

## Treasure Tracker

The [treasure checks](sources/gear-treasure-checks.json) cover 18 cards, 56 images, all guide links and 105 changes in the public tracker. The piece tooltips show short location hints. Open the treasure for full enemy names, material numbers and market links.

At `/character/default/treasures`, use the filters and **Hide collected** to narrow the list. The total counts six PvE, six Life and one PvP treasure. The five **Other** entries are separate. TET and PEN for the Trina axe are mutually exclusive. Open an image or title to inspect item IDs, mark pieces, find a guide or update the additional checklists. Quantity badges indicate the full amount needed. Mark each piece when you have its required amount.

The [tracker](../src/features/gear/characterTreasures.ts) keeps each existing `treasureIndex-pieceIndex` key, including the original potion materials, gemstones and quest milestones. New rows were appended to [the saved order](../src/features/gear/character.ts). Changing the order on screen leaves the saved meanings intact. Additional steps are independent of the displayed piece counter. Marking or clearing a finished treasure affects the visible pieces and preserves those steps.

The two potion prices use regional market IDs 40770 and 40771. Atanis’s Shining Bowl opens the [Jar of Plenty comparison](../src/features/gear/bowl.ts) for 5,000 Organic Feed or 8,000 Good Feed with four required ingredients. Bound drops have no market price. A missing quote leaves that recipe unpriced. See the [publisher’s treasure guide](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=159) and [December 10, 2026 Shining Bowl update](https://www.naeu.playblackdesert.com/en-US/News/Detail?groupContentNo=10931&countryType=en-US).

## Artwork and sources

Checked the signed-out public [Character Info](https://garmoth.com/character/default/character-info), [Gear Builder](https://garmoth.com/character/default), [Passives and Fame](https://garmoth.com/character/default/skill-passives) and [Treasure Tracker](https://garmoth.com/character/default/treasures) on December 29–30, 2026. Used visible controls, item labels, images, level requirements, stat changes and reward tooltips. The layout references are [Character Info](https://garmoth.com/character/default/character-info), [passives](https://garmoth.com/character/default/skill-passives), [treasures](https://garmoth.com/character/default/treasures) and [the builder](https://garmoth.com/character/default).

Black Desert game artwork belongs to Pearl Abyss. The [character item index](../src/features/gear/characterItems.ts) records all 56 tile and piece IDs, names and observed illustration filenames. The source root for `iconFile` is `https://assets.garmoth.com/img/new_icon/`. Potions 40770 and 40771 use illustrations 40712 and 40713. The Dream Horses group uses Krogdalo’s Origin Stone 50801. The four equipment sets use the corresponding barding. The shared `ItemIcon` loads bundled images through `gearItemUrl`. The detail panels use the same loader for six Jar ingredients and the following eleven additional materials.

| Reference                                                                                                                          | Item IDs in name order                                                                        | Illustration source                                                               |
| ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| [HP potion crafting table](https://garmoth.com/guides/post/the-infinite-hp-potion)                                                 | Sherekhan’s Panacea 40764, Ash Halfmoon Kagtunak 752251, Ron’s Tintinnabulum 752250           | `https://assets.garmoth.com/items/{id}.png`                                       |
| [MP potion crafting table](https://garmoth.com/guides/post/the-infinite-mp-potion)                                                 | Narc’s Crimson Tear 40766, Markthanan’s Gland 40769, Valtarra’s Clairvoyance 40765            | `https://assets.garmoth.com/items/{id}.png`                                       |
| [Map guide](https://garmoth.com/guides/post/archaeologists-map) and [Star Diamond listing](https://garmoth.com/market/item/4465/0) | Blood Ruby 4453, Ocean Sapphire 4456, Gold Topaz 4459, Forest Emerald 4462, Star Diamond 4465 | `https://assets.garmoth.com/img/new_icon/03_etc/07_productmaterial/0000{id}.webp` |

The [102 passive images](../public/gear/abilities/) are stored as PNGs at the source dimensions, 44 × 44 except for `common_skill_18705` at 42 × 42. The five guild images came from `https://assets.garmoth.com/icons/guildpassives/{stem}.png`, with stems `dr`, `hp`, `hap`, `hev`, `acc`. The other 97 came from `https://assets.garmoth.com/img/new_icon/04_pc_skill/01_pc_skill/{directory}/{stem}.webp`. The original numeric suffix identifies the source illustration. Several classes share art. Each local filename is `{stem}.png`.

| Directory       | Source stems                                                                                                                 |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `00_common`     | `common_skill_1702`, `common_skill_18705`                                                                                    |
| `01_phm_skill`  | `phm_skill_0591`, `phm_skill_0716`, `phm_skill_4071`                                                                         |
| `02_phw_skill`  | `phw_skill_0044`, `phw_skill_0346`, `phw_skill_4586`, `phw_skill_4591`                                                       |
| `03_pew_skill`  | `pew_skill_0344`, `pew_skill_1001`, `pew_skill_4108`, `pew_skill_4109`                                                       |
| `04_pgm_skill`  | `pgm_skill_0345`, `pgm_skill_0267`, `pgm_skill_5412`, `pgm_skill_5413`                                                       |
| `05_pbw_skill`  | `pbw_skill_0244`, `pbw_skill_4863`, `pbw_skill_4478`                                                                         |
| `06_pkm_skill`  | `pkm_skill_2072`, `pkm_skill_0001`, `pkm_skill_0407`, `pkm_skill_1327`, `pkm_skill_4735`, `pkm_skill_4171`, `pkm_skill_4176` |
| `07_pvw_skill`  | `pvw_skill_0717`, `pvw_skill_4136`, `pvw_skill_4141`                                                                         |
| `08_pwm_skill`  | `pwm_skill_0797`, `pwm_skill_0817`, `pwm_skill_4936`, `pwm_skill_4937`, `pwm_skill_4938`, `pwm_skill_4939`                   |
| `09_pem_skill`  | `pem_skill_3381`, `pem_skill_3414`                                                                                           |
| `11_pgw_skill`  | `pgw_skill_5016`, `pgw_skill_5216`, `pgw_skill_5221`                                                                         |
| `13_pnw_skill`  | `pnw_skill_1629`, `pnw_skill_1649`, `pnw_skill_4632`, `pnw_skill_4633`, `pnw_skill_4693`, `pnw_skill_4695`                   |
| `14_plw_skill`  | `plw_skill_4154`, `plw_skill_4159`                                                                                           |
| `15_pdew_skill` | `pdew_skill_2306`, `pdew_skill_3299`, `pdew_skill_4782`, `pdew_skill_4783`                                                   |
| `16_pcm_skill`  | `pcm_skill_2453`, `pcm_skill_2473`, `pcm_skill_5331`                                                                         |
| `16_pcw_skill`  | `pcw_skill_2592`, `pcw_skill_2665`, `pcw_skill_5376`, `pcw_skill_5377`                                                       |
| `17_psw_skill`  | `psw_skill_3234`, `psw_skill_3254`, `psw_skill_4886`, `psw_skill_4888`                                                       |
| `18_pam_skill`  | `pam_skill_5569`, `pam_skill_5579`, `pam_skill_5659`, `pam_skill_5660`                                                       |
| `20_pjkd_skill` | `pjkd_skill_9600`, `pjkd_skill_9580`                                                                                         |
| `21_ppw_skill`  | `ppw_skill_5839`, `ppw_skill_5861`, `ppw_skill_5942`                                                                         |
| `23_ppm_skill`  | `ppm_skill_6231`, `ppm_skill_6252`, `ppm_skill_6264`                                                                         |
| `24_pfw_skill`  | `pfw_skill_6526`, `pfw_skill_6597`, `pfw_skill_6619`                                                                         |
| `25_pqw_skill`  | `pqw_skill_6934`, `pqw_skill_6954`                                                                                           |
| `27_pkow_skill` | `pkow_skill_7256`, `pkow_skill_7276`, `pkow_skill_7307`                                                                      |
| `28_pmyf_skill` | `pmyf_skill_7635`, `pmyf_skill_7655`, `pmyf_skill_7657`                                                                      |
| `29_pnyw_skill` | `pnyw_skill_8101`, `pnyw_skill_8121`                                                                                         |
| `31_prsa_skill` | `prsa_skill_8687`, `prsa_skill_8707`, `prsa_skill_8740`                                                                      |
| `32_pwge_skill` | `pwge_skill_8969`                                                                                                            |
| `33_pdkl_skill` | `pdkl_skill_9748`, `pdkl_skill_9768`                                                                                         |
| `34_pgms_skill` | `pgms_skill_9943`, `pgms_skill_9980`                                                                                         |

## Verification

Run the focused checks from the repository root.

```sh
export PATH="$PWD/.runtime/bin:$PATH"
node --test tests/gear-character-*.test.mjs
```

The [model checks](../tests/gear-character-model.test.mjs) cover rank gates, bonuses, journal migration, saved builds and checklist ordinals. The [render checks](../tests/gear-character-render.test.mjs) cover both journal placements, the direct journal route, character inputs, trained and locked ranks, market links, image names and the files behind the local image URLs. The UI observations were also compared against the calculated effects and requirements for 811 visible skill rank entries across the classes and all 77 numbered journal buttons. The four single quest rewards are covered by the quest totals.

The [offline component test](../tests/gear-character-browser.test.mjs) runs when Playwright Chromium is installed. It exercises keyboard and pointer input, class confirmation, the shared journal state, rank gates, treasure filters, dialogs and recipe prices. It decodes the icons in all five additional material checklists and checks their file paths and labels. All requests are intercepted locally. Market values come from the bundled EU snapshot. The test checks panel overflow from 320 to 1,460 px and the standalone journal at 320, 380 and 610 px.
