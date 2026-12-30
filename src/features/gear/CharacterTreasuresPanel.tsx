import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Check as Done } from 'lucide-react'
import { ToggleGroup } from 'radix-ui'
import { Button, Check, ItemIcon, Modal, Switch, Tabs } from '@/components/ui'
import { silver } from '@/lib/format'
import { bowlQuotes, jarCosts, sharedIngredients } from './bowl'
import {
  collectionProgress,
  partLabel,
  toggleTreasure,
  treasureCategories,
  treasureQuotes,
  type TreasureCard,
} from './characterTreasures'
import { Meter, PriceNote, Source, Tip, usePlanner } from './shared'
import { usePrices } from './usePrices'

function BowlRecipe() {
  const prices = usePrices(bowlQuotes)
  const recipes = jarCosts(prices.book.prices)
  const cheapest = recipes.every((r) => r.total !== undefined) ? Math.min(...recipes.map((r) => r.total!)) : undefined
  return (
    <div className="gear-zone-brief">
      <h3>Jar of Plenty · Simple Cooking</h3>
      <small className="muted">
        Choose one feed and add all four ingredients below. Each market total covers a complete recipe.
      </small>
      {recipes.map(({ feed, total, missing }) => (
        <div className="gear-item-line" key={feed.id}>
          <ItemIcon id={feed.id} name={feed.name} size={34} />
          <div>
            <Link className="gear-source" title={feed.name + ' · #' + feed.id} to={'/market/item/' + feed.id + '/0'}>
              {feed.name} ×{feed.qty.toLocaleString('en-US')}
            </Link>
            <div className={total !== undefined && total === cheapest ? 'gear-positive' : 'muted'}>
              {prices.loading
                ? 'Fetching quotes…'
                : total === undefined
                  ? missing + ' missing quote' + (missing === 1 ? '' : 's')
                  : silver(total) + ' silver'}
            </div>
          </div>
        </div>
      ))}
      <div className="gear-stat-rows">
        {sharedIngredients.map((item) => (
          <div key={item.id}>
            <Link className="gear-source" title={item.name + ' · #' + item.id} to={'/market/item/' + item.id + '/0'}>
              <ItemIcon id={item.id} name={item.name} size={26} />
              {item.name}
            </Link>
            <b>×{item.qty}</b>
          </div>
        ))}
      </div>
      <PriceNote prices={prices} />
      <small className="muted">
        Crystal of Flavor and Trace of Blessing come from Cooking and Alchemy. These bound drops have no market price.
        Higher mastery improves your chances.
      </small>
      <small className="muted">
        Turn the three quest items in to Obi Bellen at Old Wisdom Tree once per family. Combine the two rewards for
        unlimited pet feed. For the optional Masterpiece quest, speak to Patrigio at Crow’s Nest, then Lavala.
      </small>
      <Source id={10931}>Shining Bowl quest · December 10, 2026</Source>
    </div>
  )
}

type Card = ReturnType<typeof collectionProgress>['cards'][number]

function PieceCheck({
  item,
  label,
  token,
  toggle,
}: {
  item: { id: number; name: string; market?: boolean }
  label: string
  token: string
  toggle: (key: string) => void
}) {
  const { b } = usePlanner()
  return (
    <div className="char-detail-check">
      <Check
        aria-label={label + ' · #' + item.id}
        label={
          <>
            <ItemIcon id={item.id} name={item.name} size={32} />
            <span>
              {label}
              <small>#{item.id}</small>
            </span>
          </>
        }
        checked={b.treasures.includes(token)}
        onChange={() => toggle(token)}
      />
      {item.market && (
        <Link className="gear-source" to={'/market/item/' + item.id + '/0'} aria-label={'Market for ' + item.name}>
          Market
        </Link>
      )}
    </div>
  )
}

function detailLabel(card: Card) {
  if (card.item.name !== card.name.replaceAll('’', "'")) return card.item.name
  if (card.parts.length) return card.count + ' / ' + card.parts.length + ' pieces'
  return card.complete ? 'Collected' : 'Uncollected'
}

function TreasureDetails({ card, close }: { card: Card; close: () => void }) {
  const { b, change } = usePlanner()
  const toggle = (key?: string) => change({ treasures: toggleTreasure(b.treasures, card, key) })
  return (
    <Modal
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
      title={card.name}
      className="char-treasure-modal"
    >
      <div className="char-treasure-details">
        <div className="char-treasure-heading">
          <ItemIcon id={card.item.id} name={card.item.name} size={42} />
          <div>
            <b>{detailLabel(card)}</b>
            <small>Item #{card.item.id}</small>
          </div>
          {card.market && (
            <Link className="gear-source" to={'/market/item/' + card.item.id + '/0'}>
              View market
            </Link>
          )}
        </div>
        {card.parts.map((part, i) => (
          <PieceCheck
            key={part.key}
            item={part.item}
            token={part.key}
            label={partLabel(card, part, i, true)}
            toggle={toggle}
          />
        ))}
        {card.stages ? (
          <AxeStages card={card} />
        ) : (
          <Button size="sm" onClick={() => toggle()}>
            {card.complete ? 'Clear collection' : 'Mark complete'}
          </Button>
        )}
        {!!card.additional.length && (
          <>
            <h3>Additional materials &amp; milestones</h3>
            <small>These steps are saved separately from the piece counter.</small>
            {card.additional.map((m) =>
              m.item ? (
                <PieceCheck key={m.key} item={m.item} token={m.key} label={m.name} toggle={toggle} />
              ) : (
                <Check
                  key={m.key}
                  label={m.name}
                  checked={b.treasures.includes(m.key)}
                  onChange={() => toggle(m.key)}
                />
              ),
            )}
          </>
        )}
        {card.item.id === 890566 && <BowlRecipe />}
        <div className="row">
          <Source id={159}>How to obtain</Source>
          {card.market && (
            <Link className="gear-source" to="/guides/post/infinite-potions">
              The Infinite Potions
            </Link>
          )}
          {card.guide && (
            <a
              className="gear-source"
              href={'https://garmoth.com/guides/post/' + card.guide}
              target="_blank"
              rel="noopener noreferrer"
            >
              Read guide <BookOpen size={14} />
            </a>
          )}
        </div>
      </div>
    </Modal>
  )
}

function AxeStages({ card }: { card: TreasureCard }) {
  const { b, change } = usePlanner()
  const active = card.tokens.find((token) => b.treasures.includes(token)) ?? ''
  return (
    <ToggleGroup.Root
      className="char-axe-stages"
      type="single"
      aria-label={card.name + ' enhancement'}
      value={active}
      onValueChange={(key) => change({ treasures: toggleTreasure(b.treasures, card, key || active) })}
    >
      {['TET', 'PEN'].map((stage, i) => (
        <ToggleGroup.Item key={stage} value={card.tokens[i]} aria-label={card.name + ' ' + stage}>
          {stage}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  )
}

function TreasureTile({ card, inspect, price }: { card: Card; inspect: () => void; price?: number }) {
  const { b, change } = usePlanner()
  const toggle = (key?: string) => change({ treasures: toggleTreasure(b.treasures, card, key) })
  return (
    <article className="char-treasure" data-complete={card.complete} data-grade={card.grade}>
      <div className="char-treasure-heading">
        <Tip text={card.item.name + ' · #' + card.item.id}>
          <Button size="icon" className="char-treasure-art" aria-label={'Details for ' + card.name} onClick={inspect}>
            <ItemIcon id={card.item.id} name={card.item.name} size={40} />
          </Button>
        </Tip>
        <div className="char-treasure-meta">
          <Button variant="ghost" className="char-treasure-name" onClick={inspect} title={card.name}>
            <span>{card.name}</span>
          </Button>
          {(card.parts.length > 0 || card.subtitle || card.complete) && (
            <small>
              {card.parts.length ? card.count + ' / ' + card.parts.length + ' Pieces' : card.subtitle}
              {card.market && (
                <Link
                  to={'/market/item/' + card.item.id + '/0'}
                  title={price ? silver(price) + ' silver' : 'View market'}
                >
                  {price ? (price >= 1e9 ? (price / 1e9).toFixed(2) + 'B' : silver(price, true)) : 'Market'}
                </Link>
              )}
              {card.complete && !card.parts.length && <span className="char-collected">Collected</span>}
            </small>
          )}
        </div>
        <div className="char-treasure-actions">
          {card.guide && (
            <Tip text={'Guide · ' + card.name}>
              <Button size="icon" asChild>
                <a
                  href={'https://garmoth.com/guides/post/' + card.guide}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={'Guide for ' + card.name}
                >
                  <BookOpen size={15} aria-hidden />
                </a>
              </Button>
            </Tip>
          )}
          {card.stages ? (
            <AxeStages card={card} />
          ) : (
            <Tip text={card.complete ? 'Clear collection' : 'I own the finished treasure'}>
              <Button
                size="icon"
                aria-label={card.name + ' · I own the finished treasure'}
                aria-pressed={card.complete}
                onClick={() => toggle()}
              >
                <Done size={15} strokeWidth={2.8} aria-hidden />
              </Button>
            </Tip>
          )}
        </div>
      </div>
      {!!card.parts.length && (
        <div className="char-treasure-parts" role="group" aria-label={card.name + ' pieces'}>
          {card.parts.map((part, i) => {
            const label = partLabel(card, part, i)
            return (
              <Tip
                text={
                  part.location ? (
                    <>
                      {part.item.name}
                      <br />
                      <span className="muted">{part.location}</span>
                    </>
                  ) : (
                    label
                  )
                }
                key={part.key}
              >
                <Button
                  size="icon"
                  aria-label={label}
                  aria-pressed={b.treasures.includes(part.key)}
                  onClick={() => toggle(part.key)}
                >
                  <ItemIcon id={part.item.id} name={part.item.name} size={32} />
                  {part.location && <span className="char-part-index">{i + 1}</span>}
                  {part.quantity > 1 && <span className="char-part-count">×{part.quantity}</span>}
                </Button>
              </Tip>
            )
          })}
        </div>
      )}
    </article>
  )
}

export function CharacterTreasuresPanel() {
  const { b } = usePlanner()
  const [hide, setHide] = useState(false)
  const [filter, setFilter] = useState('All')
  const [detail, setDetail] = useState<number>()
  const prices = usePrices(treasureQuotes)
  const { cards, collected, total, percent } = collectionProgress(b.treasures)
  const current = cards.find((c) => c.index === detail)
  const categories = treasureCategories.filter((kind) => filter === 'All' || kind === filter)
  const groups = categories.map((kind) => {
    const group = cards.filter((c) => c.kind === kind)
    return {
      kind,
      complete: group.filter((c) => c.complete).length,
      total: group.length,
      visible: group.filter((c) => !hide || !c.complete),
    }
  })
  return (
    <div className="char-tracker" role="group" aria-label="Treasure tracker">
      <div className="char-tracker-info">
        <div>
          <h2>Treasure Tracker</h2>
          <p>Treasure progress is saved with this character and included in full build shares.</p>
        </div>
        <Switch label="Hide collected" checked={hide} onChange={setHide} />
      </div>
      <section className="char-overall">
        <div>
          <div aria-live="polite">
            <strong>
              {collected} / {total}
            </strong>
            <small>treasures collected · {percent}%</small>
          </div>
          <Tabs
            value={filter}
            onChange={setFilter}
            aria-label="Treasure category"
            options={['All', ...treasureCategories].map((value) => ({ value, label: value }))}
          />
        </div>
        <Meter label="Treasures collected" value={collected} max={total} />
      </section>
      {groups.map(
        (group) =>
          group.visible.length > 0 && (
            <section key={group.kind} className="char-treasure-group" aria-label={group.kind}>
              <header>
                <h2>{group.kind}</h2>
                <small>
                  {group.complete} / {group.total}
                </small>
                <Meter label={group.kind + ' collected'} value={group.complete} max={group.total} />
              </header>
              <div className="char-treasure-grid">
                {group.visible.map((c) => (
                  <TreasureTile
                    key={c.index}
                    card={c}
                    price={prices.book.prices[c.item.id]}
                    inspect={() => setDetail(c.index)}
                  />
                ))}
              </div>
            </section>
          ),
      )}
      {!groups.some((group) => group.visible.length) && (
        <div className="char-all-collected">
          <Done size={18} aria-hidden /> All collected in this view.
          <Button size="sm" onClick={() => setHide(false)}>
            Show collected
          </Button>
        </div>
      )}
      <footer>
        <Source id={159}>How to obtain</Source>
        <PriceNote prices={prices} />
      </footer>
      {current && <TreasureDetails card={current} close={() => setDetail(undefined)} />}
    </div>
  )
}
