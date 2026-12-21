import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Bookmark, BookmarkCheck, EyeOff, RefreshCw, RotateCcw, Search, X } from 'lucide-react';
import type { ToolProps } from '../lib/tools';
import { REGIONS } from '../../shared/types';
import { eventBoard, eventDetail, checkedAt } from '../../shared/events';
import { boundary, deadline, timeLeft, type Occurrence } from './catalog';
import { useEvents } from './useEvents';
import { EventArt } from './EventArt';
import './events.css';

const stamp = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric',
  hour: '2-digit', minute: '2-digit', timeZone: 'UTC', timeZoneName: 'short' });
const filters = ['Current', 'Tracked', 'Hidden', 'Ended'] as const;
type Filter = typeof filters[number];
function eventURL(e: Occurrence) { return eventDetail(e.id); }

export default function Events({ region, params }: ToolProps) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const { list, saved, news, enabled, loading, reload, toggle } = useEvents(region, now);
  const target = Number(params.get('id'));
  const [filter, setFilter] = useState<Filter>(() => {
    if (params.get('tab') === 'tracked') return 'Tracked';
    if (saved.hidden.includes(target)) return 'Hidden';
    if (list.find(e => e.id === target)?.status === 'ended') return 'Ended';
    return 'Current';
  });
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const filterRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const official = <a className="event-source" href={eventBoard[region]} target="_blank" rel="noreferrer">
    Official events <ArrowUpRight size={15}/></a>;

  if (!enabled) return <section className="panel stack">
    <h2>{REGIONS.find(r => r.code === region)?.label}</h2>
    <p>Verified event deadlines are available for NA and EU on PC. Check the official calendar for your server.</p>
    <div>{official}</div>
  </section>;

  const hidden = (e: Occurrence) => saved.hidden.includes(e.id);
  const tracked = (e: Occurrence) => saved.tracked.includes(e.id);
  const views: Record<Filter, Occurrence[]> = {
    Current: list.filter(e => e.status !== 'ended' && !hidden(e)),
    Tracked: list.filter(e => tracked(e) && e.status !== 'ended'),
    Hidden: list.filter(hidden),
    Ended: list.filter(e => e.status === 'ended' && !hidden(e)).reverse(),
  };
  const visible = views[filter].filter(e => [e.title, e.eligibility, e.reward].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  function onToggle(item: Occurrence, action: 'tracked' | 'hidden') {
    const removing = saved[action].includes(item.id);
    const verb = action === 'hidden' ? (removing ? 'Restored' : 'Hidden') : (removing ? 'Untracked' : 'Tracking');
    setNotice(verb + ' ' + item.title);
    if (action === 'hidden' || (removing && filter === 'Tracked')) {
      const row = document.getElementById('event-' + item.id);
      const neighbor = row?.nextElementSibling ?? row?.previousElementSibling;
      (neighbor?.querySelector<HTMLAnchorElement>('a') ?? filterRef.current)?.focus({ preventScroll: true });
    }
    toggle(item.id, action);
  }

  return <div className="event-listing">
    <div className="event-controls">
      <label className="event-search"><Search size={15} aria-hidden="true"/><input ref={searchRef} aria-label="Search events and rewards" placeholder="Search events or rewards" type="search"
        value={query} onChange={event => setQuery(event.target.value)} maxLength={70}/>
        {query && <button type="button" className="icon-btn event-clear" aria-label="Clear search"
          onClick={() => { setQuery(''); searchRef.current?.focus(); }}><X size={14} aria-hidden="true"/></button>}
      </label>
      <div role="group" aria-label="Event filters" className="event-filters">
        {filters.map(f => <button key={f} type="button" ref={f === filter ? filterRef : undefined} aria-pressed={f === filter}
          onClick={() => { setFilter(f); setNotice(''); }}>{f} <span>{views[f].length}</span></button>)}
      </div>
      <div className="event-tools">{official}
        <button type="button" className="icon-btn" onClick={reload} disabled={loading} aria-label="Refresh events" title="Refresh announcements">
          <RefreshCw size={17}/></button>
      </div>
    </div>
    <div className="event-caption">
      <span>{filter === 'Ended' ? 'Past deadlines' : filter === 'Tracked' ? 'Tracked on this device' : filter === 'Hidden' ? 'Hidden on this device' : 'Next deadlines'} · NA &amp; EU PC</span>
      <span role="status">{notice || (loading ? 'Checking announcements...' : !news ? 'Offline · reviewed list'
        : (news.fallback ? 'Cached bulletin · ' : 'Latest bulletin · ') + stamp.format(news.publishedAt))}</span>
    </div>
    <ul className="event-stream">
      {visible.map(e => <li key={e.id} id={'event-' + e.id} className={target === e.id ? 'selected-event' : ''}
          ref={node => { if (node && target === e.id && node.dataset.initial !== 'yes') {
            node.dataset.initial = 'yes'; node.scrollIntoView({ block: 'center' });
          } }}>
        <EventArt item={e}/>
        <div className="event-offer">
          <h2><a href={eventURL(e)} target="_blank" rel="noreferrer">{e.title} <ArrowUpRight size={16}/></a></h2>
          <p>{e.reward}</p>
          <p className="event-who">{e.eligibility}</p>
          {e.id === 10986 && now < Date.parse('2026-12-31T00:00Z') &&
            <p className="event-who">Cake quest ends Dec 30 at 23:59 UTC</p>}
        </div>
        <div className="event-deadline">
          <strong className={e.status === 'live' ? 'gold' : ''}>{timeLeft(e, now)}</strong>
          <span>{e.status === 'live' || e.status === 'ended' ? boundary(e.end, e.beforeMaintenance) : deadline(e)}</span>
          {e.status === 'upcoming' && <span>Ends {boundary(e.end, e.beforeMaintenance)}</span>}
        </div>
        <div className="event-actions">
          {hidden(e)
            ? <button className="btn small" onClick={() => onToggle(e, 'hidden')} aria-label={'Restore ' + e.title}><RotateCcw size={15}/>Restore</button>
            : <>
              {(e.status !== 'ended' || tracked(e)) && <button className={'btn small' + (tracked(e) ? ' active' : '')}
                aria-label={'Track ' + e.title} aria-pressed={tracked(e)} onClick={() => onToggle(e, 'tracked')}>
                {tracked(e) ? <BookmarkCheck size={16}/> : <Bookmark size={16}/>}
                {tracked(e) ? 'Tracked' : 'Track'}
              </button>}
              <button onClick={() => onToggle(e, 'hidden')} className="icon-btn" title="Hide event" aria-label={'Hide ' + e.title}><EyeOff size={16}/></button>
            </>}
        </div>
      </li>)}
    </ul>
    {!visible.length && <div className="event-empty">
      <p>{query ? 'No matching events.' : filter === 'Tracked' ? 'Track an event to see it on Today until it ends.'
        : filter === 'Hidden' ? 'No hidden events.' : filter === 'Ended' ? 'No past events in this list.' : 'No upcoming deadlines in this list.'}</p>
      {query || filter !== 'Current'
        ? <button className="btn" onClick={() => { setQuery(''); setFilter('Current'); }}>Show current events</button>
        : official}
    </div>}
    <footer className="event-foot note">Selected events · Reward details checked {stamp.format(checkedAt).split(',')[0]}.
      {news && <> Latest <a className="text-link" href="https://steamcommunity.com/app/582660/allnews/" rel="noreferrer" target="_blank">publisher bulletin</a> from {stamp.format(news.publishedAt)}.</>}
      {' '}Dates use UTC. Check official notices for maintenance times.
    </footer>
  </div>;
}
