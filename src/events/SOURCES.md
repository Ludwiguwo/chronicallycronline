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
detail links and recognizable date ranges. It extracts the first range
per event, ignoring nested quest times. Entries with ambiguous round or
pass dates need manual review. There is no upstream HTML or article text
in the response. The client builds links from validated article IDs and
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

## Refreshing the list

Check the current publisher event board and individual notices, especially
changes to previously announced windows. Update the reviewed facts and
review date in the catalog and shared event model. Add a verified publisher
thumbnail with its notice and CDN URL to the register or leave the neutral
fallback. Run the event tests and compare both local API implementations
with the current Steam response. Review a case with multiple deadlines and
check that other servers keep their own links.
