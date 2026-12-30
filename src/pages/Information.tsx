import type { ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Accordion } from 'radix-ui'
import { ArrowRight, ArrowUpRight, BookOpen, ChevronDown, Clock3, Globe2, ShieldCheck } from 'lucide-react'
import { PageTitle } from '@/components/ui'
import { allTools } from '@/data/tools'
import { guides, wiki } from '@/data/guides'
import { coupons } from '@/data/coupons'
import { shortDate } from '@/lib/format'
import { useRegion, regionNames } from '@/lib/state'
import { useMarketRequest } from '@/features/market/common'
import { useItemLabels } from '@/lib/itemLabels'
import { navigationLanguages, useNavigationLanguage } from '@/lib/navigation'
import { useFeed } from '@/lib/feeds'
import type { Listing, Source } from '@/features/market/model'
import '@/styles/information.css'

const publisher = 'https://www.naeu.playblackdesert.com/en-US'
const article = (id: number) => publisher + '/Wiki?wikiNo=' + id
const notice = (id: number) => publisher + '/News/Notice/Detail?groupContentNo=' + id + '&countryType=en-US'
function Reference({ url, children }: { url: string; children: ReactNode }) {
  return (
    <a className="info-reference" href={url} target="_blank" rel="noreferrer">
      {children}
      <ArrowUpRight size={14} />
    </a>
  )
}
function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="info-section" id={id}>
      <h2>{title}</h2>
      {children}
    </section>
  )
}
function Freshness() {
  const region = useRegion()
  const { locale } = useNavigationLanguage()
  const labels = useItemLabels()
  const market = useMarketRequest<Source<Listing[]>>('catalog', 0)
  const news = useFeed('news')
  const date = (at: number) => shortDate(at, true) + ' · ' + new Date(at).toISOString().slice(11, 16) + ' UTC'
  return (
    <aside className="info-fresh panel">
      <h2>
        <Clock3 size={17} />
        Source status
      </h2>
      <div>
        <h3>PC · {regionNames[region]} market</h3>
        {market.data ? (
          <>
            <strong>{market.data.data.length.toLocaleString('en-US')} listings</strong>
            <small>
              {market.data.source}
              {market.data.stale ? ' · Saved copy' : ''}
            </small>
            <small>{date(market.data.asOf)}</small>
          </>
        ) : market.loading ? (
          <small>Checking prices…</small>
        ) : (
          <small>Unavailable for this region</small>
        )}
      </div>
      {locale !== 'en-US' && (
        <div>
          <h3>Item names · {navigationLanguages[locale]}</h3>
          {labels.names && labels.asOf ? (
            <>
              <strong>{Object.keys(labels.names).length.toLocaleString('en-US')} names</strong>
              <small>Arsha v2 · {date(labels.asOf)}</small>
            </>
          ) : (
            <small>{labels.loading ? 'Checking names…' : 'Using English names'}</small>
          )}
        </div>
      )}
      <div>
        <h3>NA/EU announcements</h3>
        <small>
          {news.feed
            ? (news.feed.stale ? 'Snapshot · ' : 'Retrieved · ') + date(news.feed.asOf)
            : news.failed
              ? 'Unavailable'
              : 'Checking feed…'}
        </small>
      </div>
      <div>
        <h3>Game references</h3>
        <small>Reviewed Dec 28–29, 2026</small>
        <small>PC NA/EU unless marked</small>
      </div>
      <Link className="cc-inline-link" to="/settings?tab=preferences">
        Region settings
        <ArrowRight size={15} />
      </Link>
    </aside>
  )
}
function Sources() {
  return (
    <>
      <PageTitle
        title="Data sources"
        description="Where numbers, schedules and community reports come from, and when they can change."
      />
      <div className="info-layout">
        <article>
          <Section id="market" title="Central Market">
            <p>
              When a market request fails, previously retrieved prices, enhancement levels and order books can appear
              with a saved date. Only fresh observations can trigger market alerts. Reminders repeat an earlier
              observation with its timestamp.
            </p>
            <p>
              Regional prices, item names, categories, sales counts, stock, registration queues, bids and price history
              come through Arsha v2, an independent community cache. Arsha credits BDO Codex for item information. Item
              icons come from Pearl Abyss’s trade market CDN.
            </p>
            <p>
              Arsha can cache responses for 30 minutes. This site also caches individual endpoints for one minute to one
              hour. Retrieval times refer to our last successful request. A saved copy keeps its original date and can
              be out of date. The chart shows up to 180 days, starting with up to 90 days of saved prices. Gaps are
              marked. Pearl sale estimates compare observed trade counters. SQLite keeps the last successful regional
              catalog, Pearl counters, daily prices and item observations across restarts.
            </p>
            <p>
              Saved market catalogs cover Europe, North America, South America, Southeast Asia, Thailand, Korea and
              Russia. Each of these seven catalogs includes 2,618 saved enhancement price rows across 253 equipment IDs.
              If fresh data is unavailable for another region, enter prices manually where supported. The PC region
              selector never substitutes European prices for another market.
            </p>
            <p>
              The <Link to="/market/directory">item directory</Link> contains 12,693 IDs from seven PC markets. It lists
              names, categories and grades when a market is unavailable. Check regional availability in game. The
              directory is included with offline tools.
            </p>
            <p>
              The language menu changes item names, navigation and tool search. The 11 translated item indexes use
              Arsha’s European market names from December 29, 2026. Both Spanish options share one item index. Prices,
              stock and availability always come from your selected PC market. You can also search by English name or
              item ID.
            </p>
            <p>
              Imperial Delivery uses 43 cooking and 91 alchemy counts from Pearl Abyss. The{' '}
              <Reference url="https://grumpygreen.cricket/bdo-imperial-cooking/">GrumpyG cooking guide</Reference>{' '}
              supplies 210 more, including special dishes. Turn off community counts to use only publisher figures and
              your own entries. Check the two Five-Grain Chicken Porridge amounts in game.
            </p>
            <div className="row">
              <Reference url="https://api.arsha.io/">Arsha</Reference>
              <Reference url="https://documenter.getpostman.com/view/4028519/2s9Y5YRhp4">API documentation</Reference>
              <Reference url="https://api.arsha.io/v2/eu/market">EU catalog</Reference>
              <Reference url="https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=47">
                Central Market guide
              </Reference>
            </div>
          </Section>
          <Section id="equipment" title="Equipment and enhancement">
            <p>
              The <Link to="/character/default">Gear Planner</Link> combines Pearl Abyss guides and patch notes with
              observations from Garmoth’s public builder in December 2026. We checked 4,724 equipment choices across 32
              classes, including 60,323 enhancement stages counted by slot and class. The Lifeskill builder covers 235
              items and 1,850 stages. An item can appear in more than one class or slot.
            </p>
            <p>
              The picker includes 185 crystals, 165 lightstone sets and 902 consumables from the public planner. Three
              older church blessings remain available for saved builds. Skill add-ons cover 1,381 rows, including four
              repeated Witch selections. Usage percentages reflect the observed lists. The detailed skill search also
              links to 753 names from PC Asia updates, with 112 documented cooldowns and 13 tier examples. Check current
              eligibility with a Skill Instructor.
            </p>
            <p>
              Silver compares regional market prices with the estimated cost of enhancing a lower grade. Hover a quote
              to see the starting item, stack choices and any excluded materials. REF marks a December 2026 EU builder
              price for an item without a matching market listing. Custom prices take priority. The separate simulator
              covers 46 base presets, 473 upgrade stages and 80 Blackstar weapon models.
            </p>
            <p>
              <Link to="/enhancing-simulator/costs">Enhancement Costs</Link> covers 21 equipment families and 561 grade
              rows. The EU example uses prices recorded on December 30, 2026. Choose the regional market for newer
              quotes. The <Link to="/enhancing-simulator/workshop">Workshop</Link> uses your logged attempts. Public
              pages show only items that players here choose to share.
            </p>
            <p>
              Damage and probability estimates use published examples and observed calculator results. The optimizer
              runs locally. Garmoth’s subscription algorithm and exact market feed are unconfirmed. Verify costs and
              effects in the game before spending silver or materials.
            </p>
            <div className="row">
              <Reference url="https://garmoth.com/character/default">Public gear builder</Reference>
              <Reference url="https://garmoth.com/enhancing-simulator">Public simulator</Reference>
              <Reference url="https://bdoworkshop.com/enhancement-workshop">Workshop reference</Reference>
              <Reference url="https://bdoworkshop.com/enhancement">Cost tables</Reference>
              <Reference url="https://bdoworkshop.com/fs-cost">Stack paths</Reference>
              <Reference url="https://bdoworkshop.com/alchemy-stones">Alchemy growth</Reference>
              <Reference url={article(415)}>Sovereign weapons</Reference>
              <Reference url={article(456)}>Stat brackets</Reference>
              <Reference url={article(48)}>Enhancement</Reference>
              <Reference url={article(402)}>Ancient Anvil</Reference>
              <Reference url="https://www.kr.playblackdesert.com/ko-KR/Wiki?wikiNo=178">Caphras tables · KR</Reference>
            </div>
          </Section>
          <Section id="grind" title="Grinding and rankings">
            <p>
              Your earnings, streaks and item history come from your own{' '}
              <Link to="/grind-tracker/user/summary">journal</Link>. The five activity lists contain 219 spots. Each run
              keeps its item prices, tax choices and elapsed time. Select <strong>Use current prices</strong> to preview
              new values while keeping your original receipt.
            </p>
            <p>
              <Link to="/grind-tracker/best-grind-spots">Best Grind Spots</Link> starts with 94 public Garmoth
              benchmarks recorded on December 30, 2026. Average uses player sessions. High and Top use moderator targets
              where available. Regional market quotes and your custom prices can change the estimates. To compare the
              original figures, select Use recorded EU prices. The separate zone guide combines publisher notes for 104
              variants and 37 Agris cost tables.
            </p>
            <p>
              <Link to="/grind-tracker/combat-exp">Combat EXP</Link> combines public kill rates, monster experience and
              per-monster bonuses for 74 spots. Use the planner for measured gains and your party share. The{' '}
              <Reference url="https://blackdesert.pearlabyss.com/Asia/en-US/News/Notice/Detail?_boardNo=19899">
                October 2026 PC Asia notes
              </Reference>{' '}
              give a level 64 example. Missing level requirements leave the time estimate blank.
            </p>
            <p>
              Class popularity, featured rankings, Discover templates and the anonymous leaderboard sample are dated
              observations of public pages. The sample and this site’s regional standings are separate. Only players who
              share a report here enter the regional standings. Grind League uses eligible spot drops worth up to 200
              million silver each at EU prices. A clock check limits timestamp errors. All reports are self-reported.
            </p>
            <div className="row">
              <Reference url="https://garmoth.com/grind-tracker/best-grind-spots">Spot benchmarks</Reference>
              <Reference url="https://garmoth.com/grind-tracker/custom-prices">Drop formulas</Reference>
              <Reference url="https://garmoth.com/grind-tracker/combat-exp">Kill rates</Reference>
              <Reference url="https://garmoth.com/grind-tracker/league">League rules</Reference>
              <Reference url={article(261)}>Monster zones</Reference>
              <Reference url={notice(8883)}>Combat update</Reference>
              <Reference url={notice(10989)}>Zone changes</Reference>
              <Reference url={notice(11022)}>Agris Fever</Reference>
              <Link className="cc-inline-link" to="/grind-tracker/best-grind-spots?view=zones">
                Zone sources
                <ArrowRight size={14} />
              </Link>
            </div>
          </Section>
          <Section id="bosses" title="Timers and reported activity">
            <p>
              The banner reader suggests sightings from English appearance messages. A player checks the channel,
              location and timing before posting. The image and raw announcement stay on this device.
            </p>
            <p>
              Boss schedules use each region’s published weekly timetable. The European and North American calendars
              account for announced maintenance changes. Future seasonal transitions are estimates. Event bosses, delays
              and unscheduled maintenance can override them.
            </p>
            <p>
              Boss health and sightings, Golden Pig Cave activity, Edana rulers and channel buffs are reports made by
              signed-in players in the selected region. A quiet report board means there is no recent information here.
              Timers use the device clock and need an open tab for alerts.
            </p>
            <div className="row">
              <Reference url={article(482)}>NA/EU schedule</Reference>
              <Reference url={article(83)}>World bosses</Reference>
              <Reference url={notice(10723)}>Seasonal adjustment</Reference>
            </div>
          </Section>
          <Section id="editorial" title="Guides, codes and announcements">
            <p>
              The library includes {guides.length} original walkthroughs and links to {wiki.length} official wiki
              entries. The coupon archive has {coupons.length} manually reviewed codes, including expired entries.
              Follow each announcement for exact eligibility. Player suggestions are grouped separately. The Community
              tab shows guides contributed here, with each author’s public name and region.
            </p>
            <p>
              News, videos, event listings and the latest patch headlines refresh from the Pearl Abyss NA/EU portal
              every 30 minutes while open. Choose English, German, French or Spanish in Game preferences. The portal may
              publish only rounded days remaining. Estimated end dates and before-maintenance deadlines are labeled. The
              class and zone patch index is curated separately.
            </p>
            <div className="row">
              <Reference url={publisher + '/Wiki'}>Adventurer’s Guide</Reference>
              <Reference url={publisher + '/News/Notice?boardType=0'}>News</Reference>
              <Reference url={publisher + '/News/Notice?boardType=3'}>Events</Reference>
              <Reference url={publisher + '/Data/Video/'}>Videos</Reference>
              <Reference url={notice(10943)}>Calpheon codes</Reference>
            </div>
          </Section>
          <Section id="companion" title="The desktop companion">
            <p>
              Rare flash is an optional early sound for a new gold highlight in your log crop. The sound can be
              mistaken. Always check recognized items and quantities before adding them.
            </p>
            <p>
              Companion keeps separate drafts for grinding, life skills, scrolls, dungeons and bosses in each PC region.
              You can start a timer in Grind Tracker, add loot in Companion and save the reviewed run to your private
              journal.
            </p>
            <p>
              The item reader runs Tesseract.js locally in a browser worker. It reads English text from the image or
              shared window you choose. Window capture needs browser permission and a secure context. Cropping and
              switching light text on dark can improve results.
            </p>
            <p>
              Pasted lines can use English or your selected item language. The reader matches names against your
              regional catalog or the item directory if quotes are unavailable. Unknown and ambiguous items require a
              manual check. Your custom prices take priority over market quotes.
            </p>
            <p>
              Fast scrolling can skip drops. Repeated entries, partial images and similar item names can create
              incorrect matches. The rolling reader looks for overlapping lines. Verify every batch, adjust quantities
              and review prices before saving. Window capture ends when the reader closes.
            </p>
            <p>
              Screen alerts compare small samples of areas you choose. A moving crafting bar that stops or a change to
              the selected buff, fairy or gauge icon can trigger an alert. Closing a menu, changing lighting or covering
              the area may produce a false alarm. Always confirm in game.
            </p>
            <p>
              Estimated buff and loot gauge uptime counts consecutive observations of icons you select. Gaps in capture
              are excluded. Review timing and any consumable charge before saving. Only the readings you save go into
              the journal.
            </p>
            <p>
              <Link to="/settings?tab=diagnostics">Desktop diagnostics</Link> checks browser support and can test the
              English reader on a generated image. You can inspect and copy the report locally. It excludes images,
              links and account data.
            </p>
            <p>
              Companion never connects to a game process or verifies a player’s account. All journals are self-reported.
              The compact view and the overlay use the same saved timer. The overlay uses Document Picture-in-Picture
              where available and otherwise opens a normal pop-up. Keep the Companion tab open.
            </p>
            <p>
              For combat EXP, confirm the cropped reading before enabling automatic updates. Pausing the timer suspends
              readings. Check the level and gain before saving. League Chase projects a rank using this draft and the
              same public reports as the journal. Only publishing changes the standings.
            </p>
            <p>
              Drop sounds use item IDs, names or gross values before tax. One alert plays per recognized batch. A sound
              during live recognition is provisional until you review the loot. The overlay editor can display a
              temporary background image while you arrange widgets.
            </p>
            <p>
              The window mirror keeps a live crop of a selected window or tab on this device. Closing it ends its
              capture. The optional OBS browser source displays selected session metrics. A temporary link works for
              viewers in another browser. Stop sharing to revoke it. Screen captures and journal notes are excluded.
            </p>
            <div className="row">
              <Reference url="https://tesseract.projectnaptha.com/">Tesseract.js</Reference>
              <Link className="cc-inline-link" to="/app">
                Open companion
                <ArrowRight size={14} />
              </Link>
            </div>
          </Section>
          <Section id="art" title="Artwork, classes and looks">
            <p>
              Grind Tracker stores public item, effect, monster and tier images locally. The source pages include
              Garmoth, the Pearl Abyss market and Questlog. The league emblems and podium artwork come from Garmoth’s
              public league pages. The sample uses class portraits in place of player profile photos.
            </p>
            <p>
              The planner stores equipment, skill and slot images locally, including sprites displayed by Garmoth and
              the Pearl Abyss market. Artwork is matched separately from market IDs so that reformed, bound and
              class-specific items can display the correct image even when no listing exists.
            </p>
            <p>
              Class portraits, boss and reward images, wallpaper and in-game item artwork belong to Pearl Abyss. The
              site uses an independent crest, original outfit models and custom preview scenes. The dressing room and
              Beauty Album exchange ChronicallyCronline JSON. These files are for the companion only.
            </p>
            <div className="row">
              <Reference url={publisher + '/GameInfo/Class/Main'}>Classes</Reference>
              <Reference url={publisher + '/Data/Wallpaper/'}>Wallpaper</Reference>
              <Reference url={publisher + '/Policy?policyNo=84'}>Fan content guidelines</Reference>
            </div>
            <p>
              The shortcut icons use Lorc’s Scales, Crossed Swords, Visored Helm, Anvil Impact and Crystal Cluster, plus
              Delapouite’s Scroll Quill. They come from Game-icons.net through React Icons, recolored and scaled under
              CC BY 3.0.
            </p>
            <div className="row">
              <Reference url="https://game-icons.net/1x1/lorc/scales.html">Lorc</Reference>
              <Reference url="https://game-icons.net/1x1/delapouite/scroll-quill.html">Delapouite</Reference>
              <Reference url="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</Reference>
            </div>
          </Section>
          <Section id="reference" title="Public reference">
            <p>
              Garmoth’s public navigation and visible pages informed the feature list. Its news links lead to Pearl
              Abyss, its video section credits its community, and its desktop companion describes reading visible loot
              messages. Its exact upstream price provider, private database and ranking methods are unconfirmed.
            </p>
            <p>
              Garmoth’s privacy notice identifies Discord profile information, user submissions, aggregated benchmarks
              and optional contributions of cropped screenshots for recognition. Its separate{' '}
              <Reference url="https://garmoth.com/discord-bot-privacy">Discord bot policy</Reference> lists server,
              channel and role IDs plus bot commands and interactions. Our optional Discord sign-in requests identity
              only. When configured, the market notification service can send direct messages for regions you enable.
            </p>
            <p>
              ChronicallyCronline operates independently. It has no access to Garmoth accounts, premium services or
              private data. This site does not require credentials for Garmoth or Pearl Abyss.
            </p>
            <div className="row">
              <Reference url="https://garmoth.com/">Garmoth</Reference>
              <Reference url="https://garmoth.com/privacy">Garmoth privacy notice</Reference>
              <Reference url="https://garmoth.com/terms-of-service">Garmoth terms</Reference>
            </div>
          </Section>
        </article>
        <Freshness />
      </div>
    </>
  )
}
const privacy = [
  [
    'Guest data',
    'As a guest, your tool preferences, builds, timers, bookmarks and journal are stored in this browser on this device. Other people with the same browser profile can see local data. Export a backup before clearing site storage. Guest share links are managed using a separate HTTP-only ownership cookie. If you clear this cookie you lose access to the guest link manager.',
  ],
  [
    'Accounts and sync',
    'The site stores your chosen family name, a salted password hash and your tool data in its own server database. An HTTP-only cookie keeps the account signed in for up to 30 days. If enabled, Discord login supplies an ID, username and avatar. The server does not need your Black Desert credentials. Passwords are never included in exports.',
  ],
  [
    'Device storage',
    'Signed-in sessions keep a local cache, including pending edits. When another device changes the same entry, sync pauses. Compare both copies in Account & data, download them if needed and choose which one to keep. Comparison files can include private notes. Sign out after use and clear site storage on shared computers.',
  ],
  [
    'Desktop app',
    'The optional browser app remembers its start page on this device. Everyone using the same browser storage shares that choice. Account sync and backup files exclude it. Installing the app and downloading offline tools are separate choices.',
  ],
  [
    'Offline tools',
    'The optional download stores the public interface, images, fonts and tool tables in this browser. Fetching live prices, running image recognition and opening shared records need a connection. After an offline reload, new work goes to the guest workspace. Removing the download leaves your saves intact.',
  ],
  [
    'Alert sounds',
    'Audio files you add are stored in this browser under the current profile. Only a random clip reference is included in your synced alert rules and backups. Elsewhere, the built-in Coin sound plays if a clip is missing. Remove clips in Settings, under Preferences and Drop sounds.',
  ],
  [
    'Market messages',
    'Browser matches and reminders use your saved rules. Recent event IDs are stored on this device to avoid duplicate notifications. Optional Discord delivery sends your family name, item, condition, regional result and times to your linked account. Each region requires consent. The server checks its active synced rules even after sign-out, keeping up to 100 recent matches for seven days plus pending reminders. Unsent alerts expire after 15 minutes. A reminder expires an hour after its due time. Turn delivery off in Market Alerts to remove that history and reminders. Messages already delivered to Discord remain there.',
  ],
  [
    'Community poll',
    'A survey vote is stored with your site account ID to let you change or remove it. Only totals are shown to other visitors. Removing the vote or deleting your account deletes your response.',
  ],
  [
    'Public profiles',
    'Publishing a profile makes your chosen address, current family name, selected class, introduction, channel and featured posts public. Selected posts link back to your profile and reflect later edits. Removing a post there only removes the link. Unpublishing deletes the profile and frees its address. Delete the original posts separately in Sharing & posts.',
  ],
  [
    'Enhancement Workshop',
    'Your journal starts private. Publishing gives anyone with the link access to your family name, selected gear, visible levels, recommendations, stacks and results. Listing adds the page to Community and links it from your public player profile. Later edits and archived items stay visible. Video links are included only if you choose to share clips. Your custom prices and inventory stay private. Use Share in the Workshop to change the selection, replace a link or unpublish. Copies others made can remain.',
  ],
  [
    'Grind Tracker',
    'The journal, saved prices, equipment choices, videos and notes are private. Publishing a report shares the activity, spot, class, duration, earnings and selected performance figures from the review. Separate opt-ins share eligible loot or your drop bonuses, standard buffs and Agris. Custom buff names stay private. Public results can appear in leaderboards and comparisons. Publishing a custom spot shares its reviewed definition. Editing a private run leaves the published copy unchanged. Withdraw a report or spot from your posts.',
  ],
  [
    'Public posts and links',
    'Publishing a contribution shares its contents, your public family name, region and timestamp. Likes are linked to your site account. A shared snapshot can be read by anyone who has the link. Revoke a link or delete a post from Settings. Guide drafts stay private. Deleting a published guide removes its discussion and reactions. Removal cannot erase another person’s imported or downloaded copy.',
  ],
  [
    'Screenshots and photos',
    'The browser can share a whole window or screen after you approve it. Choose only the source you need. The reader, activity checks and mirror use your selected areas locally. Overlay preview backgrounds are temporary. The mirror displays a crop locally and does not send its images to OBS. Reviewed loot is saved to your draft, which syncs if you are signed in. Album photos saved to your personal closet can also sync. Posting a photo or including it in a shared look exposes that photo to viewers.',
  ],
  [
    'Streaming',
    'The Companion and Enhancement Workshop create independent OBS links. Creating a link sends the selected readings to temporary server memory. Anyone with that link can see those readings. Stop sharing or leave the setup page to end the link. Links expire after three minutes without readings or 12 hours in total. Stopped broadcasts cannot remove recordings made while live.',
  ],
  [
    'External services',
    'The server retrieves regional market data and official announcements. Your browser may request publisher thumbnails, YouTube thumbnails or Discord avatars. Each service receives the network information associated with its own image requests. External links open under the destination’s privacy terms. This build has no advertising or analytics trackers.',
  ],
  [
    'Deletion and retention',
    'Use Account & data to export records, clear guest progress or delete your site account. Account deletion removes server-side records, sessions, posts, likes and associated shares. It also clears the account cache in the current browser. Stored guest data and backups you already downloaded are separate. Guest shares remain until revoked or removed by the site operator.',
  ],
  [
    'Using this fan site',
    'ChronicallyCronline is a noncommercial, unofficial PC companion. Black Desert Online, its characters, items and artwork belong to Pearl Abyss. Verify plans, deadlines and estimates in the game. Share only material you have the right to publish. Do not post passwords, private information, spam or misleading reports.',
  ],
]
function Privacy() {
  return (
    <>
      <PageTitle
        title="Privacy & terms"
        description="How ChronicallyCronline handles your data and the information you choose to share."
      />
      <Accordion.Root className="info-accordion" type="multiple" defaultValue={['Guest data', 'Accounts and sync']}>
        {privacy.map(([title, text]) => (
          <Accordion.Item key={title} value={title}>
            <Accordion.Header>
              <Accordion.Trigger>
                {title}
                <ChevronDown size={17} />
              </Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Content>
              <p>{text}</p>
            </Accordion.Content>
          </Accordion.Item>
        ))}
      </Accordion.Root>
      <div className="row info-links">
        <Link className="cc-inline-link" to="/settings">
          <ShieldCheck size={16} />
          Manage my data
        </Link>
        <Link className="cc-inline-link" to="/sources">
          <Globe2 size={16} />
          Data sources
        </Link>
      </div>
    </>
  )
}
const release = [
  [
    '/market',
    'Market and trade',
    'Regional stock, bids, price history, alerts, Pearl activity, Imperial Delivery and exchanges. Search by translated or English name and item ID.',
  ],
  [
    '/market-alerts',
    'Market notifications',
    'Review the last sale, request a reminder and receive localized alerts. Configured servers can send optional Discord messages for selected regions.',
  ],
  [
    '/settings?tab=profile',
    'Public profiles',
    'Choose a public address and feature your own published guides, looks, tier lists and spots.',
  ],
  [
    '/character/default',
    'Gear planning',
    'Combat, life skill, horse and ship loadouts, searchable skill add-ons, Tier 1 limits, optimization and shareable builds.',
  ],
  [
    '/grind-tracker/user/summary',
    'Grinding',
    'Private session receipts, spot and class insights, EXP projections, custom zones, timed draft review and league cards.',
  ],
  [
    '/grind-tracker/best-grind-spots',
    'Monster zones',
    'Compare Average, High and Top targets, review the drop table and pricing, then check Agris consumption and your gear in Zone tools.',
  ],
  [
    '/boss-timer',
    'Timers and dailies',
    'Regional schedules, calendar export, custom reminders, boss HP reports, banner review and recurring tasks.',
  ],
  [
    '/enhancing-simulator',
    'Enhancement',
    'Track real attempts, compare upgrade ranges, simulate clicks, price stacks through +520 and plan alchemy stone growth.',
  ],
  [
    '/dressing-room',
    'Classes and appearance',
    'Class tier lists, a 3D outfit preview, Beauty Album and class or zone patch filters.',
  ],
  [
    '/app',
    'Companion',
    'Five activity types, unfinished runs, adjustable boss and game clocks, OBS, buff and gauge uptime, EXP and loot readers, League Chase, rare flash alerts and a window mirror.',
  ],
  [
    '/settings',
    'Personal settings',
    'Navigation in 13 languages, a custom accent, optional screen wake lock, desktop diagnostics, sync conflict review, backups and offline tools.',
  ],
  [
    '/tools#community-survey',
    'Community poll',
    'Share your next upgrade goal, change your answer and see the totals across all regions.',
  ],
  [
    '/guides',
    'Guides and updates',
    'Walkthroughs, community guide publishing, official wiki index, coupon tracking and publisher feeds in four languages.',
  ],
]
function Changelog() {
  return (
    <>
      <PageTitle title="Changelog" description="Changes to ChronicallyCronline and its data sources." />
      <Section id="release" title="Initial build · December 29, 2026">
        <p>
          The first desktop release includes {allTools.length} tools. PC Europe is selected initially. Use the region
          menu to change it, or press Ctrl K to find a tool, guide or market listing.
        </p>
        <div className="info-release">
          {release.map(([link, name, detail]) => (
            <Link key={link} to={link}>
              <span>
                <strong>{name}</strong>
                <small>{detail}</small>
              </span>
              <ArrowRight size={17} />
            </Link>
          ))}
        </div>
      </Section>
      <Link className="cc-inline-link" to="/sources">
        <BookOpen size={16} />
        View sources and coverage
      </Link>
    </>
  )
}
export default function Information() {
  const path = useLocation().pathname.replace(/\/$/, '')
  return (
    <div className={'info-page' + (path === '/sources' ? '' : ' info-narrow')}>
      <nav aria-label="About this site">
        {[
          ['/sources', 'Data sources'],
          ['/changelog', 'Changelog'],
          ['/privacy', 'Privacy & terms'],
        ].map(([to, title]) => (
          <NavLink key={to} to={to}>
            {title}
          </NavLink>
        ))}
      </nav>
      {path === '/sources' ? <Sources /> : path === '/changelog' ? <Changelog /> : <Privacy />}
    </div>
  )
}
