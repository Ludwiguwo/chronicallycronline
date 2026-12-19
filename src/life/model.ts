export type Job = {
  item?: number;
  worker?: string;
  name: string;
  connection: number;
  production: number;
  minutes: number;
  units: number;
  value: number | null;
  expenses: number;
};

export const newJob: Job = {
  name: '', connection: 0, production: 0, minutes: 0, units: 0, value: null, expenses: 0,
};

export function output(job: Job, hours: number) {
  const cp = job.connection + job.production;
  if (!job.minutes) return { cp, cycles: null, units: null, net: null, perPoint: null };
  const cycles = Math.floor(Math.round(hours * 6000) / Math.round(job.minutes * 100));
  const units = cycles * Math.round(job.units * 100) / 100;
  const net = job.value === null ? null : Math.round(units * job.value) - job.expenses * cycles;
  return { cp, cycles, units, net, perPoint: cp && net !== null ? net / cp : null };
}

export type Horse = {
  remaining: number;
  rate: number;
  listing: number | null;
  payout: number;
  imperial: number | null;
  purchase: number;
  supplies: number;
};

export const newHorse: Horse = {
  remaining: 0, rate: 0, listing: null, payout: 70, imperial: null, purchase: 0, supplies: 0,
};

export function training(horse: Horse) {
  const { remaining, rate, listing, payout, imperial, purchase, supplies } = horse;
  const minutes = remaining && rate ? Math.ceil(remaining * 60 / rate) : null;
  const market = listing === null ? null : Math.floor(listing * Math.round(payout * 100) / 10000);
  const cost = purchase + supplies;
  return {
    minutes, market, cost,
    marketProfit: market === null ? null : market - cost,
    imperialProfit: imperial === null ? null : imperial - cost,
    difference: market === null || imperial === null ? null : market - imperial,
  };
}

export const stop = { name: '', unload: 0, load: 0, parley: 0, minutes: 0 };
export type Voyage = {
  origin: string; capacity: number; cargo: number; parley: number; stops: (typeof stop)[];
  proceeds?: number | null; expenses?: number | null;
};
export const voyage: Voyage = {
  origin: '', capacity: 0, cargo: 0, parley: 0, stops: [stop],
};

export function route(plan: typeof voyage) {
  // Compute using hundredths of an LT so an exact fit stays an exact fit.
  let cargo = Math.round(plan.cargo * 100);
  let parley = plan.parley;
  let minutes = 0;
  let peak = cargo;
  const capacity = Math.round(plan.capacity * 100);
  const legs = plan.stops.map(s => {
    minutes += s.minutes;
    parley -= s.parley;
    const inbound = cargo;
    const unload = Math.round(s.unload * 100);
    const shortage = Math.max(0, unload - inbound);
    cargo = inbound - unload + Math.round(s.load * 100);
    peak = Math.max(peak, cargo);
    return {
      inbound: inbound / 100, cargo: cargo / 100, shortage: shortage / 100,
      over: Math.max(0, cargo - capacity) / 100, parley, minutes,
    };
  });
  return { legs, minutes, parley, peak: peak / 100, margin: (capacity - peak) / 100 };
}

export const recovery = {
  current: 0, maximum: 0, target: 0, potion: 0, gain: 1, interval: 3, start: 0,
};

export function energy(plan: typeof recovery, now: number) {
  const { current, maximum, target, potion, gain, interval, start } = plan;
  if (!maximum || current > maximum || target > maximum || !gain || !interval) return null;
  const initial = Math.min(maximum, current + potion);
  const tick = interval * 60000;
  const elapsed = start ? Math.max(0, now - start) : 0;
  const wait = (goal: number) => Math.max(0, Math.ceil((goal - initial) / gain) * tick - elapsed);
  return {
    amount: Math.min(maximum, initial + Math.floor(elapsed / tick) * gain),
    wasted: current + potion - initial,
    targetMs: wait(target || maximum), fullMs: wait(maximum),
  };
}
