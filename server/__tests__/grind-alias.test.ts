import test from 'node:test';
import assert from 'node:assert/strict';
import { bySpot, initial, saveSession, sessionName, validProfile, zoneId, type Session } from '../../src/grind/model';
import { filterSpots, SPOTS } from '../../src/grind/spots';
import { measurement } from '../../src/grind/poolClient';

const legacy: Session = {
  spot: 'Zephyrus Castle', ended: 1, durationMs: 3_600_000,
  price: 126980, trash: 100, drops: [], extra: 0, costs: 0, notes: '',
};
const id = 'zephyrus-castle';

test('legacy Castle runs match the import zone, coalesce with new runs and keep the original receipt', () => {
  const old = Object.freeze({ ...legacy });
  const profile = saveSession({ ...initial, history: [old],
    draft: { ...initial.draft, spotId: id, banked: old.durationMs, trash: old.trash, price: old.price },
  }, 2);
  assert.ok(validProfile(profile));
  const [current, saved] = profile.history;
  assert.equal(current.zone, id);
  assert.equal(current.spot, 'Zephyros Castle');
  assert.equal(zoneId(saved), current.zone); // The companion import checks this before comparing counts.
  assert.equal(zoneId({ ...old, spot: current.spot }), id);
  assert.equal(sessionName(saved), current.spot);
  assert.deepEqual(bySpot(profile.history), [{
    spot: current.spot, count: 2, net: 25396000, durationMs: 7200000, perHour: 12698000, partial: false,
  }]);
  assert.deepEqual(saved, legacy);
  assert.equal(measurement(saved, 'eu', false), undefined);
});

test('explicit zone IDs win over stale Castle names, including custom zones', () => {
  const custom = { ...legacy, zone: 'custom-castle' };
  const stale = { ...legacy, zone: 'orc-camp-elvia' };
  assert.equal(zoneId(custom), 'custom-castle');
  assert.equal(sessionName(custom), legacy.spot);
  assert.equal(measurement(custom, 'eu', false), undefined);
  assert.equal(zoneId(stale), stale.zone);
  assert.equal(sessionName(stale), SPOTS.find(s => s.id === stale.zone)!.name);
  assert.equal(zoneId({ ...legacy, spot: 'Castle' }), undefined);
  assert.equal(bySpot([legacy, custom, stale]).length, 3);
});

test('search resolves historic names, region aliases and Dehkia tiers without bypassing restrictions', () => {
  const search = (query: string, area = '', ap = 0, dp = 0) =>
    filterSpots(SPOTS, query, area, ap, dp).map(s => s.id);
  for (const [query, expected] of [
    ['Zephyrus Castle', id], ['Castle Zephyros', id], ['Kuit Islands', 'pirate-island'],
    ['Tooth Fairy Forest', 'forest-ronaros-area'], ['Winter Tree Fossil 280', 'winter-tree-fossil-hard'],
    ['Winter Tree Fossil 250', 'winter-tree-fossil-normal'],
    ['Great Red Sea', 'dark-energy-floodlands-great-red-spot'],
    ["[Dehkia's Lantern] 2 Olun's Valley", 'oluns-valley-dehkia-ii'],
  ]) assert.deepEqual(search(query), [expected], query);
  assert.deepEqual(search('Zephyrus Castle', 'Edania', 395, 460), [id]);
  assert.deepEqual(search('Zephyrus Castle', 'Edania', 394), []);
  assert.deepEqual(search('Zephyrus Castle', 'Edania', 395, 459), []);
  assert.deepEqual(search('Kuit Islands', 'Edania'), []);
});
