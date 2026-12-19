# Events

Coverage is a selection of gameplay events on NA and EU PC, reviewed on
19 December 2026. The [event roundup](https://www.naeu.playblackdesert.com/en-US/News/Detail?countryType=en-US&groupContentNo=5119)
and the [event board](https://www.naeu.playblackdesert.com/en-US/News/Notice?boardType=3)
are the reference. The [event register](../../docs/event-art.md) links to
each illustrated announcement. [Daily Special Pass](https://www.naeu.playblackdesert.com/en-US/News/Detail?countryType=en-US&groupContentNo=10928)
uses the reward deadline. The purchase window is a separate note.
The site excludes store promotions. Console and other PC regions link
to their own publisher boards without showing NA/EU deadlines.

The server checks [publisher announcements for Black Desert on Steam](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=582660&count=30).
It accepts only the game's own roundup format with individual official
detail links and recognizable date ranges. The first range gives the event
deadline. Separate quest periods may appear in the optional Activities
candidate list. Entries with ambiguous round or pass dates need manual
review. The response includes titles and dates without upstream markup
or article bodies. The client builds links from validated article IDs and
provides reviewed rewards, eligibility and artwork from its local table.
Newly recognized events without reviewed details link to the publisher.
Only a bulletin published after the review date can amend an existing
deadline. An older announcement stays subordinate to the checked notice
even if the feed also contains newer bulletins about other events.

Responses are cached per process or isolate for 30 minutes. Failed refreshes
retry after a minute on the next request. Previously received facts can be
used for up to seven days. The browser caches those public facts separately
from personal data. When offline or when announcements change format, the
dated local list still works. The timestamp above the list identifies the
publisher bulletin. Tracking and hiding apply only to the selected region
and are included in backups. Expired entries move out of Today and the
tracked view even without connectivity.

All date boundaries are UTC. A last minute printed as 23:59 is included
through the end of that minute. A 12:00 cutoff ends at noon. If the
publisher only specifies maintenance, the UI asks the player to check
the notice on the transition day and moves the entry to Ended by the
following UTC date. It does not infer a maintenance hour.

## Recurring quest notices

The [Activities review](../calendar/SOURCES.md#review-new-event-activities)
uses the same Steam bulletin. A daily or weekly candidate needs either
one date range under an explicit quest title or a dated quest, challenge
or mission heading within its parent event. Competing ranges for the
same cadence require review.

Some summaries mention a quest or mission without giving its own
schedule. For a notice with just the promotion window, the API can
return the original notice with `period: 'unknown'`. Its dates control
when to show the link. Customize omits quest dates and reset claims and
skips the link if there is already any reviewed task for the notice.
Generic reward claims in Challenges (Y) alone do not qualify. The API
prioritizes dated clues, removes expired entries before keeping up to
25 and checks cutoffs again on cache hits.

On NA/EU PC, Customize shows only unverified notices active now. It
hides maintenance transition days and suppresses existing reviewed rows
with the same notice ID and cadence. These links carry no saved progress.
A fallback response or a fetch at least 30 minutes old shows as cached.
The browser stops using candidate data after seven days. The calendar's
reviewed activities remain available offline under their own deadlines.

## Refreshing the list

Check the current publisher event board and individual notices, especially
changes to previously announced windows. Update the reviewed facts and
review date in the catalog and shared event model. Add a verified publisher
thumbnail with its notice and CDN URL to the register or leave the neutral
fallback. Run the event tests and compare both local API implementations
with the current Steam response. Review a case with multiple deadlines and
check that other servers keep their own links.
