# What did I spend on this grind?

Product direction and acceptance criteria, 19 December 2026.

A player remembers the spot, the length of the run and which buffs they
used. Ask for those things once. A returning player should be able to apply
their usual setup with one tap and see how much silver they kept. A session
without consumables should be just as quick to log as it was before.

## Enter a duration

Make **Hours** and **Minutes** separate inputs on one line. Either field
can stay blank. Accept arbitrary combinations and carry excess minutes
into hours or explain the correction without discarding time. Use familiar
hour and minute labels in draft recovery, import review, history, editing
and goals. Keep the manual fields available alongside any shortcuts.

Preserve the exact recorded duration of an import or older run when
viewing it or changing loot. Keep meaningful seconds for precise runs.
Never require a player to type fractional minutes. A partial-minute
remainder that affects the next buff charge must be understandable.

## What to borrow

- Pearl Abyss separates [recovery potions from timed buffs](https://s1.pearlcdn.com/NAEU/Upload/WIKI/89af2a5c77520240425133536522.png).
  Its [Continuous Care picker](https://s1.pearlcdn.com/NAEU/Upload/WIKI/6615f63245320230901152420445.png)
  groups items by use, marks active icons and keeps three presets within
  reach. Follow the [current Fairy rules](https://www.sa.playblackdesert.com/pt-BR/Wiki?wikiNo=399)
  for compatible effects. The screenshot predates changes to capacity.
- [Garmoth's changes](https://garmoth.com/changelog) put pinned buffs in the
  session window. [Its Fairy update](https://garmoth.com/guides/post/calpheon-ball-qol-changes)
  lists additional scroll categories. The public pages do not establish
  its rounding rules. Make our own assumptions visible and correctable.
- [BDO Atlas](https://bdoatlas.com/grind-tracker/) starts with a spot and
  its drops and shows both total and hourly silver. Keep the loot entry
  short and account for supplies in that same calculation.

## What should be obvious

1. On a new run, place recognizable game items near duration and the
   loot entry. A player should see how to enter trash and choose buffs
   without scrolling past a setup form. Start with nothing charged.
   Keep importing loot within reach.
2. Lead with the Harmony Draught that matches the spot. Keep food, other
   draughts and elixirs, perfumes and scrolls in familiar groups.
   Support checked icons, touch and keyboard use,
   short names and durations. Replacing an incompatible item should visibly
   remove the previous selection and its cost. Compatible elixirs can coexist.
3. Keep the selected icons, counts and supply total visible when the picker
   closes. One tap should bring back a saved setup. Put three editable
   presets and an obvious way to run without one here. Save choices, keep
   this run's adjustments separate and protect other presets from overwrites.
4. Show the calculation in player terms. Start with vendor trash plus
   after-tax drops and other loot. Subtract supplies and any other expenses
   once. Keep net and silver per hour in view. Let a player inspect each
   count, unit price, source and subtotal or fix a missing quote in place.
   Hide infrequent manual totals until needed. Existing amounts stay visible.
5. In history, show what the player used and paid. A different preset,
   market update or region switch must leave a saved run intact. Editing
   the duration should update automatic counts at the saved unit prices.
   Explicit quantities stay fixed until the player returns them to automatic.

## How to count

Estimate continuous coverage from the recorded duration. Assume a fresh
use at the start of a positive-length session. Renew when the effect expires
only if there is time left. Use the actual recorded precision. For a
20-minute item, a 20-minute run consumes one and 20 minutes plus one
millisecond consumes two. No elapsed time means no automatic uses. Use effect
duration, never the reuse cooldown or a Fairy slot weight.

Allow a player to account for a buff that carried over from a previous
run, a missed refresh, shared items or a death by correcting the count,
including zero. Make it easy to restore the estimate. A free event item
can have a positive count and zero cost. For unlisted supplies, accept
an item, quantity and unit price.

Keep recovery potions out of the new-run picker. Preserve costs and
quantities from older runs and backups, including free [infinite
potions](https://www.blackdesertfoundry.com/infinite-potions-guide/).
Use the [drop forecast choices](player-decisions.md#where-should-i-grind-with-my-buffs)
in both Spots and the log. Choosing tent luck should account for the rate
bonus and purchase once. An already paid buff can have zero expense.

## Price and duration checks

Use the player's regional purchase estimate for market supplies. Market
sale tax applies only to loot sold. Use documented vendor prices for fixed
costs. Allow a personal unit cost and a return to the quoted price. A
positive quantity with no price makes the result incomplete, even after
saving. Make stale quotes identifiable. Refreshing prices must respect
the region, overrides and any newer changes to the draft.

| Item | Input to verify | Source |
| --- | --- | --- |
| Simple Cron Meal | 120 minutes | [BDolytics 9692](https://bdolytics.com/en/db/item/9692) |
| Frenzy Draught | 20 minutes. Replaces another draught. | [BDolytics 795](https://bdolytics.com/en/db/item/795) |
| Harmony Draught | 20 minutes. One bottle uses 15 Fairy slots. | [BDO Atlas 1399](https://bdoatlas.com/item/1399/harmony-draught/) |
| Perfume of Courage | 20 minutes. Can accompany a draught. | [BDO Atlas 734](https://bdoatlas.com/item/734/perfume-of-courage/) |
| Adventurer's Luck I to V | 60 minutes. 10M to 50M silver by tier. | [Pearl Abyss campsite](https://www.sa.playblackdesert.com/pt-BR/Wiki?wikiNo=120) |
| Legacy Extra Large HP and MP entries | Preserve the saved price, including the 1,250 silver vendor default | [HP 524](https://bdoatlas.com/item/524/hp-potion-extra-large/) and [MP 526](https://bdoatlas.com/item/526/mp-potion-extra-large/) |

## Prove the whole run

Use controlled purchase prices of 500,000 for the meal, 2M for Frenzy and
5M for Courage. Add Luck V at 50M. With 500M after-tax loot before supplies,
the results below must follow directly from the selected icons.

| Run | Meal | Frenzy | Courage | Luck V | Supplies | Net |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 30 minutes | 1 | 2 | 2 | 1 | 64.5M | 435.5M |
| 60 minutes | 1 | 3 | 3 | 1 | 71.5M | 428.5M |
| 61 minutes | 1 | 4 | 4 | 2 | 128.5M | 371.5M |
| 120 minutes | 1 | 6 | 6 | 2 | 142.5M | 357.5M |

On phone and desktop, vary the duration across short runs, whole hours
and mixed hours and minutes. Verify that changing one field preserves the
other. Save, reopen and check the recorded duration and hourly rate.
Change the time, check the recalculated uses, then cancel and verify that
the original values remain.

At 30 minutes, check 871M per hour. Change the meal count to zero for an
already active meal. Net should rise to 436M. Changing only a sale-tax
setting must leave the supplies unchanged. Check a loss, a missing quote,
a manual unit price and a legacy run with a paid potion alongside an
infinite potion. Neither potion should appear in a new-run catalog.

Save, reload, edit, restore a backup and repeat with a reviewed companion
import. Apply a preset after import without retyping the loot. Preserve old
flat expenses as other expenses exactly once and keep draft replacement
explicit. Check history, weighted hourly averages, Today and the silver
goal against the same deductions. Do not start a web timer or imply that
the website can read or control the Fairy.
