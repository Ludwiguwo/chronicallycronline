import type { MarketQuotes } from '../../shared/market';
import { sale } from '../market/tax';
import { newJob, output, type Job } from './model';

// BDO Database, 2026-12-19. Source paths and calculation notes in SOURCES.md.
// Artisan Goblin, 100% node resources. Only the first product is valued.
function node(id: number, product: string, name: string, town: string, cp: number,
  seconds: number, daily: number, path: string) {
  const job: Job = {
    ...newJob, name, item: id, production: 1, connection: cp - 1,
    minutes: Math.round(seconds * 100 / 60) / 100,
    units: Math.round(daily * seconds * 100 / 86400) / 100,
  };
  return { id, product, town, job, source: 'https://bdodb.wiki/nodes/' + path };
}

export const nodes = [
  node(7921, 'Chicken Meat', 'Bartali Farm', 'Velia', 2, 1269, 1268, 'chicken-meat-production'),
  node(7702, 'Cooking Honey', 'Alejandro Farm', 'Heidel', 3, 1345, 1305, 'honey-production'),
  node(4001, 'Iron Ore', 'Coastal Cave', 'Velia', 2, 756, 1885, 'mining-coastal-cave-variant-2'),
  node(4003, 'Copper Ore', 'Coastal Cave', 'Velia', 2, 755, 1887, 'mining-coastal-cave-variant-1'),
  node(7003, 'Potato', 'Bartali Farm', 'Velia', 2, 1243, 1147, 'potato-farming'),
  node(4601, 'Ash Timber', 'Ehwaz Hill', 'Velia', 3, 745, 1531, 'lumbering-ehwaz-hill'),
  node(7001, 'Wheat', 'Costa Farm', 'Heidel', 3, 1289, 1207, 'wheat-farming'),
  node(7306, 'Pumpkin', 'Alejandro Farm', 'Heidel', 3, 1345, 1156, 'pumpkin-farming'),
  node(7005, 'Corn', 'Toscani Farm', 'Velia', 4, 1394, 1023, 'corn-farming'),
  node(5408, 'Arrow Mushroom', 'Forest of Plunder', 'Velia', 2, 696, 1638, 'gathering-forest-of-plunder'),
  node(5802, 'Flax', 'Costa Farm', 'Heidel', 3, 1301, 1195, 'flax-farming'),
];

export function workerPrices(data: MarketQuotes | undefined, region: string, bonus: number) {
  const prices = new Map<number, { gross: number; net: number }>();
  if (data?.region !== region || !Array.isArray(data.variants)
    || !Number.isSafeInteger(data.fetchedAt) || data.fetchedAt <= 0 || data.fetchedAt > 8.64e15) return prices;
  for (const item of data.variants) {
    if (item?.sid !== 0 || !nodes.some(n => n.id === item.id) || !Number.isSafeInteger(item.basePrice)
      || item.basePrice <= 0 || item.basePrice > 1e8) continue;
    const quote = sale(item.basePrice, 1, 0, 0, bonus);
    if (quote) prices.set(item.id, { gross: item.basePrice, net: quote.received });
  }
  return prices;
}

export function rankJobs(jobs: Job[], hours: number, prices: ReturnType<typeof workerPrices>) {
  return jobs.map((job, index) => {
    const node = nodes.find(n => n.id === job.item);
    const quote = node && prices.get(node.id);
    // A blank yield is stored as zero in the original job schema.
    const value = job.units ? job.value ?? quote?.net ?? null : null;
    return { job, index, node, quote, ...output({ ...job, value }, hours) };
  }).sort((a, b) => (b.perPoint ?? -Infinity) - (a.perPoint ?? -Infinity));
}
