import {
  GROUP_SIZE, MAX_BODY, POOL_RULES, exact, validObservation,
  type Observation, type Pool, type PooledItem, type PooledSpot,
} from '../shared/pool.js';
import { VALID_REGIONS, type RegionCode } from '../shared/types.js';

type Value = number | string;
type Run = (sql: string, ...args: Value[]) => Promise<number>;
type Read = (sql: string, ...args: Value[]) => Promise<unknown[]>;
type ResponseBody = { status: number; body: { error: string } | { ok: true } | Pool };
export type PoolStore = { run: Run; read: Read };

export function sqlitePool(db: {
  prepare(sql: string): { run(...params: Value[]): {changes: number | bigint}; all(...params: Value[]): unknown[] };
}): PoolStore {
  return {
    run: async (sql, ...args) => Number(db.prepare(sql).run(...args).changes),
    read: async (sql, ...args) => db.prepare(sql).all(...args),
  };
}

export function d1Pool(db: {
  prepare(sql: string): { bind(...args: Value[]): {
    run(): Promise<{ meta: { changes: number } }>; all(): Promise<{ results: unknown[] }>;
  } };
}): PoolStore {
  return {
    run: async (sql, ...args) => (await db.prepare(sql).bind(...args).run()).meta.changes,
    read: async (sql, ...args) => (await db.prepare(sql).bind(...args).all()).results,
  };
}

// A single snapshot for both trash and optional items. Publish an item
// only from groups in which every member counted it (explicit zero counts
// are valid). A missing item is never substituted with zero.
const aggregate = `
WITH eligible AS (
  SELECT * FROM grind_pool WHERE region = ? AND rules = ? AND cohort IN (
    SELECT cohort FROM grind_pool WHERE region = ? AND rules = ? AND cohort IS NOT NULL
    GROUP BY cohort HAVING COUNT(*) = ${GROUP_SIZE}
  )
), by_group AS (
  SELECT spot, cohort, 0 AS id, SUM(trash) AS units, SUM(minutes) AS duration,
    SUM(minutes * (100.0 + amount) / 100) AS exposure, SUM(minutes) AS quantityExposure
  FROM eligible GROUP BY spot, cohort
  UNION ALL
  SELECT e.spot, e.cohort, json_extract(j.value, '$[0]') AS id,
    SUM(json_extract(j.value, '$[1]')), SUM(e.minutes), SUM(e.minutes * (100.0 + e.rate) / 100),
    SUM(e.minutes * (100.0 + e.amount) / 100)
  FROM eligible e JOIN json_each(e.items) j
  GROUP BY e.spot, e.cohort, json_extract(j.value, '$[0]') HAVING COUNT(*) = ${GROUP_SIZE}
)
SELECT spot, id, COUNT(*) * ${GROUP_SIZE} AS samples, ROUND(SUM(duration)/60.0, 1) AS hours,
  ROUND(60.0*SUM(units)/SUM(exposure), 5) AS base,
  ROUND(60.0*SUM(units)/SUM(quantityExposure), 5) AS byAmount,
  ROUND(60.0*SUM(units)/SUM(duration), 5) AS observed
FROM by_group GROUP BY spot,id ORDER BY spot,id`;

async function pooled(db: PoolStore, region: RegionCode): Promise<Pool> {
  const rows = await db.read(aggregate, region, POOL_RULES, region, POOL_RULES) as (PooledItem & { spot: string })[];
  const bySpot = new Map<string, PooledSpot>();
  for (const { spot, id, samples, hours, base, byAmount, observed } of rows) {
    if (!id) bySpot.set(spot, { spot, samples, hours, baseTrash: Math.round(base), items: [] });
    else bySpot.get(spot)?.items.push({ id, samples, hours, base, byAmount, observed });
  }
  return { region, spots: [...bySpot.values()] };
}

async function submit(db: PoolStore, receipt: string, sample: Observation) {
  const { region, spot, minutes, rate, amount, trash, items } = sample;
  // Canonicalize order before applying the duplicate constraint. The
  // rotation trigger runs in the same statement on both runtimes.
  const sorted = JSON.stringify(items.slice().sort(([a], [b]) => a - b));
  const result = await db.run(`INSERT OR IGNORE INTO grind_pool
    (receipt,region,spot,minutes,rate,amount,trash,items,rules)
    VALUES (?,?,?,?,?,?,?,?,?)`,
    receipt, region, spot, minutes, rate, amount, trash, sorted, POOL_RULES);
  if (result > 0) return true;
  // A retry after a lost response must not duplicate the run. Don't expose
  // the existing receipt or provide any lookup by measurement.
  return (await db.read(`SELECT 1 FROM grind_pool WHERE receipt=? AND rules=? AND region=? AND spot=?
    AND minutes=? AND rate=? AND amount=? AND trash=? AND items=?`,
    receipt, POOL_RULES, region, spot, minutes, rate, amount, trash, sorted)).length === 1;
}

// A per-process/isolate burst guard. No IP, fingerprint or cookie. Avoid
// sharing the write bucket with removals so capacity never blocks withdrawal.
export function burst(limit: number, now = Date.now) {
  let left = limit, start = now();
  return () => {
    const current = now();
    if (current - start >= 60_000) { left = limit; start = current; }
    if (!left) return false;
    left--;
    return true;
  };
}

const admit = burst(30);
const allowRead = burst(120);
const allowRemoval = burst(90);

async function json(chunks: AsyncIterable<Uint8Array>) {
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: false });
  let size = 0, text = '';
  for await (const chunk of chunks) {
    size += chunk.byteLength;
    if (size > MAX_BODY) return;
    text += decoder.decode(chunk, { stream: true });
  }
  return JSON.parse(text + decoder.decode()) as unknown;
}

export async function poolRequest(db: PoolStore, req: {
  method: string; query: URLSearchParams; type?: string | null; length?: string | null;
  site?: string | null; body?: AsyncIterable<Uint8Array> | null;
}): Promise<ResponseBody> {
  const fail = (status: number, error: string) => ({ status, body: { error } });
  const invalid = fail(400, 'Invalid sample or query.');
  const busy = fail(429, 'Please try again in a minute.');
  try {
    if (req.site && req.site !== 'same-origin' && req.site !== 'none') return fail(403, 'Use this site to access the pool.');
    if (req.method === 'GET') {
      const region = req.query.get('region') as RegionCode;
      if (req.query.size !== 1 || !VALID_REGIONS.has(region)) return invalid;
      if (!allowRead()) return busy;
      return { status: 200, body: await pooled(db, region) };
    }
    const remove = req.method === 'DELETE';
    if (!remove && req.method !== 'POST') return fail(405, 'Unsupported method.');
    if (req.query.size || !req.body || !/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.type ?? '')) return invalid;
    if (Number(req.length) > MAX_BODY) return fail(413, 'Sample too large.');
    if (!(remove ? allowRemoval : admit)()) return busy;
    const payload = await json(req.body).catch(() => undefined);
    if (!exact(payload, remove ? ['key'] : ['key', 'sample']) ||
      typeof payload.key !== 'string' || !/^[0-9a-f]{64}$/.test(payload.key)) return invalid;
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload.key));
    const receipt = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
    if (remove) {
      // The trigger also deletes active data. A delayed upload with the
      // same digest cannot recreate it, even if DELETE arrived first.
      await db.run('INSERT OR IGNORE INTO grind_pool_withdrawn(receipt) VALUES (?)', receipt);
    } else {
      if (!validObservation(payload.sample)) return invalid;
      if (!await submit(db, receipt, payload.sample)) return fail(409, 'That sample is already recorded.');
    }
    return { status: 200, body: { ok: true } };
  } catch {
    return fail(503, 'Community estimates are unavailable. Local data is unchanged.');
  }
}
