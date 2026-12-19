import { useEffect, useMemo, useState } from 'react';
import { day, supportedEvents, type EventFeed } from '../../shared/events';
import type { RegionCode } from '../../shared/types';
import { useStored } from '../lib/storage';
import { markEvent, timeline, validFeed, validSaved, type SavedEvents } from './catalog';

// Cached public bulletin facts contain no player data. Preferences are
// separate regional backup records. Ignore corrupt or old HTTP/local data.
const key = 'cc.cache.naeu.events';
function cached() {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null');
    const age = Date.now() - value?.fetchedAt;
    if (validFeed(value) && age >= 0 && age < 7 * day) return value;
  } catch { /* The reviewed list works without storage. */ }
  return null;
}

export function useEventFeed(region: RegionCode, requested = true) {
  const enabled = requested && supportedEvents(region);
  const [news, setNews] = useState<EventFeed | null>(() => enabled ? cached() : null);
  const [loading, setLoading] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort('timeout'), 10_000);
    setLoading(true);
    fetch('/api/events?region=' + region, { signal: controller.signal }).then(async r => {
      if (!r.ok) throw new Error();
      const data = await r.json();
      if (data.region !== region || !data.supported || !validFeed(data.news)) throw new Error();
      if (controller.signal.aborted) return;
      setNews(data.news);
      try { localStorage.setItem(key, JSON.stringify(data.news)); } catch { /* Storage is optional. */ }
    }).catch(() => {
      if (controller.signal.reason !== 'cleanup') setNews(old => old && { ...old, fallback: true });
    }).finally(() => {
      clearTimeout(timeout);
      if (controller.signal.reason !== 'cleanup') setLoading(false);
    });
    const timer = setInterval(() => setRefresh(x => x + 1), 30 * 60_000);
    return () => { controller.abort('cleanup'); clearTimeout(timeout); clearInterval(timer); };
  }, [enabled, region, refresh]);
  return { news: enabled ? news : null, loading, enabled, reload: () => setRefresh(x => x + 1) };
}

export function useEvents(region: RegionCode, now: number) {
  const feed = useEventFeed(region);
  const [saved, setSaved] = useStored<SavedEvents>('events.' + region, { tracked: [], hidden: [] }, validSaved);
  const { enabled, news } = feed;
  const list = useMemo(() => enabled ? timeline(news, now) : [], [enabled, now, news]);
  return {
    list, saved, ...feed,
    toggle: (id: number, target: keyof SavedEvents) => setSaved(state => markEvent(state, id, target)),
  };
}
