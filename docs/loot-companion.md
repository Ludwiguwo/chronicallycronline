# Loot companion product brief

19 December 2026. A player should be able to finish a grind, check the few
drops that need attention and see the run against their silver goal without
retyping the loot. The desktop app targets Windows and Linux.
The [website](player-workflows.md) compares spots, prices loot and keeps
manual records. No grind clock or screen capture belongs on the website.

## What we learned

- [Garmoth's setup](https://garmoth.com/guides/post/new-garmoth-app) uses
  the visible regular and rare item logs. Its [app FAQ](https://garmoth.com/app)
  describes OCR, account setup and Windows support. Its
  [release notes](https://garmoth.com/changelog) document a Linux AppImage
  in v0.17.2 on October 3 and subsequent fixes for display scaling. The FAQ
  and release notes disagree on availability.
- [BDO Companion's developer](https://chanchan.dev/work/bdo-companion)
  describes a short scrolling feed with up to six pickups at once. A drop
  may appear in several frames. Two identical rows may also be separate
  pickups. Read order and continuity matter as much as recognizing text.
- Garmoth's release notes describe false counts from buff timers, drops
  missed after minimizing and icons mistaken for letters. Test these cases
  before spending time on an overlay or automatic session boundaries.

## First use

1. Pick a region and spot, select a window or display and frame the item log.
   Show a legible preview of what the reader sees. The player can change
   the selection or cancel before starting.
2. Start a session explicitly. Count new drops automatically. Make the
   capture state, elapsed time, leading drops and uncertain reads visible.
   Pausing or losing the source must stop counting. Never fill gaps silently.
3. Stop capture and review. Let the player correct a count, identify vendor
   trash or remove a false match. Make any uncounted items apparent.
4. Save a small local session file. On the website, open it as a preview,
   check the prices and expenses, then save once. Protect existing drafts.
   A player who prefers manual entry can skip the app entirely.

Keep the first version local and account-free. Process only a user-selected
area for OCR. Keep screen pixels and raw recognized text out of exports.
Avoid game files, memory access, network interception and game input.
[Pearl Abyss's PC license](https://store.steampowered.com/eula/582660_eula_0)
restricts unauthorized software. No explicit approval for this companion
has been verified. Reassess before public distribution.

## Accuracy checks

Use the public references below as test inputs only. The counts are
hand-checked expectations for a single image, not measured app results.

| Input | Expected result |
| --- | --- |
| [Floating log](https://chanchan.dev/images/projects/bdo-companion/drop-log.png) | Two Tainted Ruins Fragment pickups of 5 and 3 total 8. |
| [Item-only system log](https://github.com/janhnguyen/BDO-Loot-Tracker/blob/master/images/calibration.png) | 16 lines. Tungrad Ruins Fragment 64, Magical Shard 3, Cron Stone 9, Sharp Black Crystal Shard 5 and Caphras Stone 15. One Cron Stone has no multiplier. |
| Session replay | Ignore rows present before Start. Repeating an unchanged frame adds nothing. Scrolling in a second identical pickup counts it once. A pause, a brief fade or a duplicate rare notification must not inflate the tally. |
| Website handoff | At controlled prices, 10,000 trash at 18,500 each and two shards worth 10,055,500 net each, less 10,000,000 expenses over 30 minutes, give 195,111,000 net and 390,222,000 per hour. A missing price stays visible after save. |

Report misses, extra counts, corrections needed and processing time.
Separate still images, simulated scrolling, actual window capture and live
game runs in the evidence. Distinguish a built package from a tested OS.
Claim an accuracy improvement over Garmoth only after comparing both
readers on the same recorded sessions with known totals.

## What version 0.1.0 has demonstrated

The two unsigned x64 packages have different levels of evidence. Both
use a single English feed. The desktop packages and their test notes
are separate from this website release.

- Linux X11 passed packaged window capture at 100% and 125% scaling.
  On Sway with the wlroots portal and PipeWire, display capture skipped
  the initial row, counted two identical pickups of four exactly once
  each and released the stream on Cancel and Stop. These tests used
  simulated loot. Other Wayland portals and window capture remain open.
- Windows launched under Wine. Selecting a source crashed in DXVK before
  capture began. Native Windows capture still needs a test with a selected
  source, two consecutive identical pickups, Stop and a reviewed export.
- The website accepted all 315 region and spot combinations. The Orc Camp
  sample matched the expected net and hourly amounts above. The player
  reviews an imported draft before saving it to history.

Live-game accuracy and any advantage over Garmoth remain unmeasured.
