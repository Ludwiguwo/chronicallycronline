import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dropIds } from '../../shared/dropIds';
import { averages } from '../../src/grind/data/averages';
import { allDrops, benchmark, drops, lootNames, spotLoot } from '../../src/grind/rates';
import { filterSpots, SPOTS } from '../../src/grind/spots';
import { vendorItems } from '../../src/grind/lootImport';

test('named loot, enhanced tiers, server allowlist and projections agree for each zone', () => {
  assert.deepEqual(Object.keys(dropIds).sort(), SPOTS.map(s => s.id).sort());
  assert.deepEqual(Object.keys(vendorItems).sort(), Object.keys(dropIds).sort());
  assert.equal(new Set(Object.values(lootNames)).size, Object.keys(lootNames).length);
  for (const { id } of SPOTS) {
    const rows = allDrops(id);
    assert.deepEqual(rows.filter(d => d.featured).map(d => d.id), drops(id).map(d => d.id));
    assert.deepEqual(rows.filter(d => !d.sid).map(d => d.id).sort(), [...dropIds[id]].sort());
    assert.equal(new Set(rows.map(d => d.name)).size, rows.length);
    assert.equal(new Set(rows.map(d => d.id + '/' + d.sid)).size, rows.length);
    assert.ok(rows.every(d => d.name !== vendorItems[id] && d.name.length <= 80));
    assert.ok(rows.every(d => d.sid ? d.unitPrice === null && d.perHour === null : d.name === lootNames[d.id]));
    assert.ok(rows.every(d => !d.market ? d.unitPrice === null : d.vendor === null));
    const avg = averages[id];
    if (avg) {
      assert.ok(avg[1] > 0 && avg[2] > 0);
      for (const [item, value] of Object.entries(avg[3])) {
        assert.ok(value > 0);
        assert.equal(rows.find(d => d.id === Number(item) && !d.sid)?.perHour, value, id + ' ' + item);
      }
    }
  }
  assert.deepEqual(allDrops('constructor'), []);
  assert.equal(spotLoot('custom-12'), undefined);
});

test('Zephyros aliases lead to the stable ID and distinguish the two Herald crystals and gear tiers', () => {
  const spot = 'zephyrus-castle';
  for (const query of ['Zephyrus', 'Zephyros', 'Herald shard', "Herald's shards", 'HERALD’S CRYSTAL']) {
    assert.ok(filterSpots(SPOTS, query, '', 0, 0).some(s => s.id === spot));
  }
  const rows = allDrops(spot);
  assert.equal(rows.find(d => d.id === 821250)?.name, "Herald's Crystal");
  assert.equal(rows.find(d => d.id === 821251)?.name, "Flawless Herald's Crystal");
  assert.equal(rows.find(d => d.id === 12094 && d.sid === 4)?.name, 'TET: Deboreka Ring');
  assert.equal(spotLoot(spot)?.species, 'Edania');
  assert.notEqual(spotLoot(spot)?.trashPerHour, benchmark(spot)?.trash);
  assert.ok(allDrops('event-horizon').length > 30);
});

test('December reworks replace stale rates without hiding new loot', () => {
  for (const zone of ['honglim-base', 'gyfin-rhasia-temple-underground', 'jade-starlight-forest', 'orzekea-elvia']) {
    assert.equal(spotLoot(zone)?.trashPerHour, null);
    assert.ok(allDrops(zone).every(d => d.perHour === null));
  }
  for (const zone of SPOTS.filter(s => s.area === 'Edania' &&
    (s.id.startsWith('dark-energy-floodlands-') || (s.id.endsWith('-castle') && s.id !== 'hermesia-inner-castle')))) {
    for (const id of [820979, 8411]) {
      assert.equal(allDrops(zone.id).find(d => d.id === id)?.perHour, null);
    }
  }
  for (const id of [820979, 15258, 15259, 15260]) assert.ok(dropIds['jade-starlight-forest'].includes(id));
  assert.equal(allDrops('gyfin-rhasia-temple-underground').find(d => d.id === 790694)?.market, false);
  assert.equal(allDrops('blood-wolf-settlement').find(d => d.name === 'Blood Wolf Tooth')?.vendor, 5960);
});

test('aliases, AP filters and references resolve separate maps, difficulties and group variants', () => {
  const find = (q: string, ap = 0) => filterSpots(SPOTS, q, '', ap, 0).map(s => s.id);
  assert.deepEqual(find('Tooth Fairy Forest'), ['forest-ronaros-area']);
  assert.deepEqual(find('Winter tree 250'), ['winter-tree-fossil-normal']);
  assert.deepEqual(find("Dehkia's Lantern II Olun's"), ['oluns-valley-dehkia-ii']);
  assert.deepEqual(find('Dehkia Olun', 340), ['oluns-valley-dehkia']);
  assert.deepEqual(find('Gyfin', 370), ['gyfin-rhasia-temple-upper-dehkia',
    'gyfin-rhasia-temple-underground', 'gyfin-rhasia-temple-upper']);
  assert.deepEqual(find('great red sea'), ['dark-energy-floodlands-great-red-spot']);
  const floodlands = find('Dark Energy Floodlands');
  assert.equal(new Set(floodlands.map(id => benchmark(id)?.slug)).size, 3);
  assert.ok(floodlands.every(id => allDrops(id).some(d => d.name === 'Faded Dark Energy' && d.vendor === 597680)));
  assert.deepEqual(find('Orzekea', 369), []);
  assert.ok([748021, 748022, 742269, 59881, 767091, 6399].every(id => dropIds['orzekea-elvia'].includes(id)));
  assert.equal(spotLoot('north-kaia-mountain')?.source, 'https://bdodb.wiki/zones/north-kaia-mountain');
  assert.ok(find('Tree Spirit Belt').includes('north-kaia-mountain'));
});
