import test from 'node:test';
import assert from 'node:assert/strict';
import {
  equipment, equipmentById, equipmentFor, equipmentModifiers, gearClasses, tierName,
} from '../../src/gear/catalog';

function item(id: number) {
  const found = equipmentById(id);
  assert.ok(found, 'Missing item ' + id);
  return found;
}

function tier(id: number, level: number) {
  const found = item(id).tiers.find(t => t.level === level);
  assert.ok(found, 'Missing level ' + level + ' on item ' + id);
  return found;
}

test('weapon compatibility follows shared weapons, awakening types and class exceptions', () => {
  for (const name of gearClasses) {
    for (const slot of [0, 1, 2]) {
      const options = equipmentFor(slot, name);
      assert.ok(options.length, name + ' slot ' + slot);
      assert.ok(options.every(i => i.classes.includes(name)));
    }
  }
  assert.ok(equipmentFor(0, 'Valkyrie').includes(item(747201)));
  assert.ok(!equipmentFor(1, 'Valkyrie').includes(item(747401)));
  assert.ok(equipmentFor(1, 'Shai').includes(item(695155)));
  assert.equal(equipmentById(736014), undefined);
  assert.ok(!equipment.some(i => i.name === 'Tuvala Pendant'));
  assert.equal(tier(695155, 25).aap, 127);
  assert.equal(tier(695138, 25).aap, 137);
  assert.equal(tier(695113, 20).ap, tier(10010, 20).ap);
  assert.equal(tier(695113, 20).label, 'PEN');
  assert.equal(tier(695113, 25).label, 'DEC');
});

test('Agent Awakening uses distinct Wraith Scythes, family references and exact listings', () => {
  const agent = equipmentFor(1, 'Agent');
  assert.ok(agent.every(i => i.name.includes('Wraith Scythe') && i.classes.length === 1));
  assert.ok(!equipmentFor(1, 'Sorceress').some(i => agent.includes(i)));
  assert.equal(item(747431).name, 'Sovereign Wraith Scythe');
  assert.equal(item(747431).source, 'https://bdx.gg/items/changes/');
  assert.equal(item(747431).series, 'https://bdodb.wiki/items/sovereign-purgatum');
  assert.equal(tier(747431, 10).aap, 154);
  assert.equal(tier(747631, 10).aap, 157);
  assert.equal(tier(747431, 0).market, undefined);
  assert.deepEqual(equipmentModifiers(item(747431)).map(i => i.id).sort(), [747631, 747831]);
  assert.equal(tier(695193, 25).label, 'DEC');
  assert.equal(tier(697193, 20).monster - tier(695193, 20).monster, 7);
  for (const id of [731131, 933202, 933201]) {
    assert.equal(tier(id, 12).market, undefined);
    assert.deepEqual(tier(id, 20).market, { id, sid: 20 });
  }
  for (const id of [933203, 933210, 933211]) {
    assert.deepEqual(tier(id, 0).market, { id, sid: 0 });
    assert.ok(item(id).tiers.slice(1).every(t => !t.market));
  }
  for (const id of [933204, 933206, 933214, 933215, 731264, 745531]) {
    assert.equal(equipmentById(id), undefined);
  }
});

test('DVG Wraith ranges, bonuses and next-attempt costs use the correct level', () => {
  const agent = equipmentFor(1, 'Agent');
  for (const weapon of agent) {
    assert.equal(weapon.statsSource, 'https://bd.dvg.cn/item_info.php?id=' + weapon.id);
    for (const t of weapon.tiers) {
      assert.equal(t.aap, Math.round((t.aapMin! + t.aapMax!) / 2));
      assert.ok(t.aapMin! <= t.aapMax!);
    }
    assert.ok(!weapon.tiers[0].monsterSeries && !weapon.tiers.at(-1)?.monsterSeries);
  }
  const base = tier(747431, 0);
  assert.deepEqual([base.aapMin, base.aapMax, base.monster, base.pity], [131, 142, 35, undefined]);
  assert.equal(tier(747431, 1).pity, 3);
  const oct = tier(747431, 8);
  assert.deepEqual([oct.aapMin, oct.aapMax, oct.accuracy], [144, 155, 22]);
  const nov = tier(747431, 9);
  assert.deepEqual([nov.aapMin, nov.aapMax, nov.accuracy, nov.monster], [146, 157, 23, 44]);
  assert.deepEqual([nov.crons, nov.pity, nov.chance], [2760, 165, 0.0485]);
  const dec = tier(747431, 10);
  assert.deepEqual([dec.crons, dec.pity], [3920, 330]);
  assert.equal(tier(747631, 9).aapMax, 160);
  assert.equal(tier(747831, 9).aapMax, 157);
  assert.equal(tier(731131, 20).crons, 3670);
  assert.equal(tier(933202, 20).crons, 611);
});

test('tier identity uses raw level, exact marketplace tier and the correct variant', () => {
  const pen = tier(715001, 20);
  assert.equal(tierName(item(715001), pen), 'PEN Blackstar Longsword');
  assert.deepEqual(pen.market, { id: 715001, sid: 20 });
  assert.equal(tier(715001, 11).market, undefined); // +11 to +12 is a single listing.
  assert.ok(item(10889).tiers.every(t => !t.market)); // Dobart +0 through +5.
  assert.deepEqual(tier(719899, 3).market, { id: 719899, sid: 3 });
  assert.deepEqual(tier(719955, 3).market, { id: 719955, sid: 3 });
  assert.notEqual(tierName(item(719899), tier(719899, 3)), tierName(item(719955), tier(719955, 3)));
  assert.notEqual(tier(719899, 3).evasion, tier(719955, 3).evasion);
  assert.deepEqual(tier(11733, 10).market, { id: 11733, sid: 10 });
  assert.equal(tier(11731, 10).market, undefined);
  assert.equal(tier(705047, 20).label, 'PEN');
});

test('target-level enhancement data keeps unrounded percent, guarantee and stone counts separate', () => {
  const nov = tier(747201, 9);
  assert.equal(nov.chance, 0.0485);
  assert.equal(nov.pity, 165);
  assert.equal(nov.crons, 2760);
  assert.equal(tier(715001, 20).crons, 3670);
  assert.equal(tier(715001, 20).pity, 15);
  assert.equal(tier(11733, 10).chance, 0.235);
  assert.equal(tier(11731, 10).chance, 0.2);
  assert.deepEqual([930601, 930602, 930603, 930604].map(id => tier(id, 10).dp), [115, 124, 97, 114]);
});

test('reforms replace the weapon or accessory and retain their own hand and trade status', () => {
  assert.ok(equipmentModifiers(item(747201)).includes(item(930701)));
  assert.equal(tier(930701, 10).ap - tier(747201, 10).ap, 3);
  assert.equal(tier(747601, 10).aap - tier(747401, 10).aap, 3);
  assert.equal(tier(747601, 10).ap, 0);
  assert.match(item(747601).reform!, /Crystal slots \+2/);
  assert.equal(tier(930401, 10).ap, tier(930001, 10).ap);
  assert.match(item(930401).reform!, /Max HP \+900/);
  assert.ok(equipmentModifiers(item(695113)).includes(item(697113)));
  assert.equal(tier(697113, 20).monster, tier(695113, 20).monster + 7);
  assert.equal(tier(11853, 5).dp, -5);
  assert.equal(tier(11895, 10).all, 3);
  assert.equal(tier(11895, 10).ap, tier(11894, 10).ap);
  assert.equal(tier(12295, 10).dr, 6);
  assert.ok(equipmentModifiers(item(12294)).includes(item(12295)));
  assert.ok(equipmentModifiers(item(45332)).includes(item(768508)));
  assert.equal(tier(768508, 0).dp, 4);
  assert.ok(equipmentModifiers(item(45332)).every(i => /Vell's Heart/.test(i.name)));
  assert.equal(item(740401).reform, undefined); // Moonlit Soul Tome is not a cup upgrade.
  assert.equal(tier(45332, 0).all, 0); // Active buff is optional.
});

test('accessory and artifact slots, irregular item names and conditional bonuses stay distinct', () => {
  assert.deepEqual(item(11607).slots, [7]); // Ogre Ring is a necklace.
  assert.deepEqual(item(11807).slots, [11, 12]); // Token of Friendship is an earring.
  assert.deepEqual(item(12144).slots, [9, 10]);
  assert.deepEqual(item(742269).slots, [14, 15]);
  assert.equal(tier(742269, 0).monster, 7);
  assert.equal(tier(742269, 0).dr, 20);
  assert.equal(tier(735207, 0).monster, 6);
  assert.equal(tier(11653, 5).all, 0); // A lone Deboreka piece has no set bonus.
});

test('Caphras enhancements give cumulative sheet bonuses for the selected hand only', () => {
  const helmet = tier(11101, 20);
  const c10 = helmet.caphras![9];
  assert.equal(c10.total, 7224);
  assert.equal(c10.stones, 1274);
  assert.equal(helmet.dp + c10.dp, 90);
  assert.equal(tier(10010, 20).caphras![9].ap, 5);
  assert.equal(tier(14702, 20).caphras![9].aap, 5);
  assert.equal(tier(10140, 20).caphras![19].dp, 6);
  assert.equal(tier(715001, 20).caphras, undefined);
  assert.equal(tier(11101, 17).caphras, undefined);
});

test('every equipment ID, tier and reform is internally consistent', () => {
  const names = new Set<string>();
  for (const i of equipment) {
    assert.equal(item(i.id), i);
    assert.ok(i.tiers.length > 0);
    for (const other of equipmentModifiers(i)) {
      assert.deepEqual(other.slots, i.slots);
      assert.deepEqual(other.classes, i.classes);
      assert.notEqual(other.id, i.id);
    }
    for (const [level, t] of i.tiers.entries()) {
      const name = tierName(i, t);
      assert.ok(!names.has(name), name);
      names.add(name);
      assert.equal(t.level, level, name);
      if (level) assert.ok(t.chance && t.chance > 0 && t.chance <= 100, name);
      if (t.market) assert.deepEqual(t.market, { id: i.id, sid: level });
      if (i.slots[0] === 1) assert.equal(t.ap, 0);
      else assert.equal(t.aap, 0);
      for (const value of [t.ap, t.aap, t.dp, t.all, t.monster, t.dr]) assert.ok(Number.isInteger(value));
      let total = 0;
      for (const [step, bonus] of (t.caphras ?? []).entries()) {
        assert.equal(bonus.level, step + 1);
        total += bonus.stones;
        assert.equal(total, bonus.total, name);
      }
    }
  }
});
