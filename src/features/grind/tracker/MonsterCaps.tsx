import Nav from '../Nav'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FaArrowDownWideShort, FaArrowUpShortWide, FaRegStar, FaStar } from 'react-icons/fa6'
import { PiArrowLineUpBold } from 'react-icons/pi'
import { Input } from '@/components/ui'
import { useGrind } from '../state'
import { Action, Choice, Tip } from './controls'
import { trackerRoot } from './locations'
import { bestPath } from './best'
import { groups } from './bestFilter'
import { capGroups, capOrders, type CapSort } from './apCaps'
import './monsterCaps.css'

export default function MonsterCaps() {
  const { favorites, toggleFavorite } = useGrind()
  const [sort, order] = useState<CapSort>('Softcap')
  const [descending, reverse] = useState(true)
  const [query, search] = useState('')
  const sections = capGroups(query, sort, descending, favorites)
  return (
    <div className="gt-page gt-xl gt-caps">
      <div className="gt-caps-title">
        <PiArrowLineUpBold />
        <h1>Monster Zone AP Caps</h1>
      </div>
      <Nav active="spots" />
      <Link className="gt-caps-planner" to="/character/default/pve/caps">
        View AP caps in Gear Planner →
      </Link>
      <div className="gt-caps-tools">
        <Input
          type="search"
          value={query}
          onChange={(e) => search(e.target.value)}
          aria-label="Search for spot"
          placeholder="Search for spot"
        />
        <Choice
          label="Sort by"
          value={sort}
          options={capOrders}
          onChange={(v) => {
            order(v as CapSort)
            reverse(v === 'Softcap')
          }}
        />
        <Action
          square
          aria-label={descending ? 'Sort ascending' : 'Sort descending'}
          onClick={() => reverse((v) => !v)}
        >
          {descending ? <FaArrowDownWideShort /> : <FaArrowUpShortWide />}
        </Action>
      </div>
      <div className="gt-cap-list" role="region" aria-label="AP caps by zone" tabIndex={0}>
        <div className="gt-cap-grid gt-cap-head">
          <span />
          <Tip text="2% AP effectiveness up to the initial threshold">
            <span>Initial 2%</span>
          </Tip>
          <span>100%</span>
          <Tip text="Above the softcap only the percentage in brackets applies">
            <span>Softcap</span>
          </Tip>
        </div>
        {sections.map(([key, rows]) => (
          <section key={key} aria-label={key || sort}>
            {key && (
              <div className="gt-cap-grid gt-cap-region">
                <span />
                {key === 'Favorites' && <FaStar />}
                {key}
              </div>
            )}
            {rows.map((z) => {
              const mob = groups.MobTypes.find((opt) => opt.id === z.species)
              const star = favorites.includes(z.star)
              return (
                <div key={z.id} className="gt-cap-grid gt-cap-row">
                  <button
                    type="button"
                    aria-pressed={star}
                    aria-label={(star ? 'Remove ' + z.label + ' from' : 'Add ' + z.label + ' to') + ' favorites'}
                    onClick={() => toggleFavorite(z.star)}
                  >
                    {star ? <FaStar /> : <FaRegStar />}
                  </button>
                  <div>
                    {z.art && (
                      <Tip text={z.spot?.drops[0]?.name}>
                        <img src={z.art} alt="" width={28} height={28} loading="lazy" />
                      </Tip>
                    )}
                    {mob && (
                      <Tip text={mob.name}>
                        <img src={mob.image} alt={mob.name} width={24} height={24} loading="lazy" />
                      </Tip>
                    )}
                    <Link to={bestPath + '/' + z.id}>{z.label}</Link>
                    {key !== z.region && <small>{z.region}</small>}
                  </div>
                  <span>1 - {z.initial}</span>
                  <span>
                    {z.initial + 1} - {z.cap} <small>({z.carry}%)</small>
                  </span>
                  <span>&gt;{z.cap}</span>
                </div>
              )
            })}
          </section>
        ))}
        {!sections.length && <p role="status">No results</p>}
      </div>
      <Link className="gt-cap-tools-link" to={trackerRoot + '/monster-ap-caps?view=zones'}>
        Zone tools, loot &amp; Agris
      </Link>
    </div>
  )
}
