// Run with tsx. Pass a directory of public Arsha catalog responses to
// reproduce a specific snapshot, or omit it to collect the seven catalogs.
import { readFileSync, writeFileSync } from 'node:fs';
import { lootItems } from '../src/grind/data/loot';
import { REGIONS } from '../shared/types';

const directory = process.argv[2];
const date = process.argv[3] ?? new Date().toISOString().slice(0, 10);
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Use a YYYY-MM-DD capture date.');
const prices: Record<string, Record<number, number>> = {};
for (const { code } of REGIONS) {
  if (code.startsWith('console_')) continue;
  const catalog = directory ? JSON.parse(readFileSync(directory + '/arsha' + (code === 'eu' ? '' : code), 'utf8'))
    : await (await fetch('https://api.arsha.io/v2/' + code + '/market?lang=en')).json();
  const region = prices[code] = {} as Record<number, number>;
  for (const { id, name, basePrice } of catalog) {
    if (!lootItems[id]?.[1]) continue;
    if (lootItems[id][0] !== name || !Number.isSafeInteger(basePrice) || basePrice <= 0 ||
      !Number.isSafeInteger(id) || region[id]) throw new Error('Verify ' + code + ' item ' + id);
    region[id] = basePrice;
  }
  if (!Object.keys(region).length) throw new Error('Empty catalog for ' + code);
  console.log(code, Object.keys(region).length, 'prices');
}
writeFileSync(new URL('../src/grind/data/prices.json', import.meta.url), JSON.stringify({ date, prices }, null, 2) + '\n');
