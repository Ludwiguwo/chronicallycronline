"""Refresh the PC loot inventory. Source notes and refresh gates in docs/monster-drops.md."""
import argparse
import json
import re
import time
from pathlib import Path
from urllib.request import urlopen

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
GRIND = ROOT / 'src/grind'
TIERS = ['PRI', 'DUO', 'TRI', 'TET', 'PEN']

# The BDO Database splits these variants. Always use exact slugs.
ZONES = {
    "desert-naga-temple": "desert-naga-temple",
    "cadry-ruins": "cadry-ruins",
    "pollys-forest": "pollys-forest",
    "blood-wolf-settlement": "blood-wolf-settlement-variant-1",
    "centaurus-herd": "centaurus-herd",
    "roud-sulfur-mine": "roud-sulfur-mine",
    "pila-ku-jail": "pila-ku-jail",
    "manshaum-forest": "manshaum-forest",
    "mirumok-ruins": "mirumok-ruins",
    "biraghi-den-elvia": "biraghi-den-elvia-variant-1",
    "aakman-temple": "aakman",
    "kratuga-ancient-ruins": "kratuga-ancient-ruins",
    "hystria-ruins": "hystria-ruins",
    "tunkuta": "tunkuta-variant-1",
    "orc-camp-elvia": "orc-camp-elvia-variant-1",
    "bloody-monastery-elvia": "bloody-monastery-elvia-variant-1",
    "abandoned-monastery": "abandoned-monastery-restricted-territory",
    "primal-giant-post-elvia": "primal-giant-post-elvia-variant-1",
    "oluns-valley": "oluns-valley-variant-1",
    "honglim-base": "honglim-base-variant-1",
    "sycraia-ruins-upper": "sycraia-ruins-upper-zone-variant-1",
    "hexe-sanctuary-elvia": "hexe-sanctuary-elvia-variant-1",
    "crypt-of-resting-thoughts": "crypt-of-resting-thoughts-variant-1",
    "ash-forest": "ash-forest-variant-1",
    "roud-sulfur-mine-dehkia": "roud-sulfur-mine-dehkias-lantern-variant-1",
    "yzrahid-highlands": "yzrahid-highlands-variant-1",
    "quint-hill-elvia": "quint-hill-elvia-variant-1",
    "city-of-the-dead": "city-of-the-dead-variant-1",
    "tungrad-ruins": "tungrad-ruins-variant-1",
    "cadry-ruins-dehkia": "cadry-ruins-dehkias-lantern-variant-1",
    "dokkebi-forest": "dokkebi-forest-variant-1",
    "darkseekers-retreat": "darkseekers-retreat-variant-1",
    "gyfin-rhasia-temple-underground": "gyfin-rhasia-temple-underground",
    "nymphamare-castle": "nymphamare-castle-variant-1",
    "jade-starlight-forest": "jade-starlight-forest-variant-1",
    "orbita-castle": "orbita-castle-variant-1",
    "tenebraum-castle": "tenebraum-castle-variant-1",
    "stars-end": "stars-end-variant-1",
    "zephyrus-castle": "zephyros-castle-variant-1",
    "gavinya-coastal-cliff": "gavinya-coastal-cliff-variant-1",
    "aphrodon-temple": "aphrodon-temple-variant-1",
    "hermesia-inner-castle": "hermesia-inner-castle-variant-1",
    "magaia-temple": "magaia-temple-variant-1",
    "scales-of-judgment": "scales-of-judgment",
    "event-horizon": "event-horizon-variant-1",
    "aresion-temple": "aresion-temple-variant-1",
    "sycraia-ruins-lower": "sycraia-ruins-lower-zone-variant-1",
    "dark-energy-floodlands-great-red-spot": "dark-energy-floodlands-great-red-spot-variant-1",
    "dark-energy-floodlands-orbita": "dark-energy-floodlands-orbita-variant-1",
    "dark-energy-floodlands-zephyros": "dark-energy-floodlands-zephyros-variant-1",
    "gyfin-rhasia-temple-upper-dehkia": "gyfin-rhasia-temple-upper-dehkias-lantern-variant-1",
    "mirumok-ruins-dehkia": "mirumok-ruins-dehkias-lantern-variant-1",
    "orzekea-elvia": "orzekea-variant-1",
    "aetherion-castle": "aetherion-castle-variant-1",
    "ash-forest-dehkia-ii": "ash-forest-dehkias-lantern-ii-variant-1",
    "golden-pig-cave": "golden-pig-cave-variant-1",
    "oluns-valley-dehkia-ii": "oluns-valley-dehkias-lantern-ii-variant-1",
    "fortunate-golden-pig-cave": "fortunate-golden-pig-cave-variant-1",
    "ash-forest-dehkia": "ash-forest-dehkias-lantern-variant-1",
    "crescent-shrine-dehkia": "crescent-shrine-dehkias-lantern-variant-1",
    "oluns-valley-dehkia": "oluns-valley-dehkias-lantern-variant-1",
    "cyclops-land-dehkia": "cyclops-land-dehkias-lantern-variant-1",
    "thornwood-forest-dehkia": "thornwood-forest-dehkias-lantern-variant-1",
    "tunkuta-dehkia": "tunkuta-dehkias-lantern-variant-1",
    "aakman-temple-dehkia": "aakman-temple-dehkias-lantern-variant-1",
    "hystria-ruins-dehkia": "hystria-ruins-dehkias-lantern-variant-1",
    "pila-ku-jail-dehkia": "pila-ku-jail-dehkias-lantern-variant-1",
    "murrowaks-labyrinth": "murrowaks-labyrinth-variant-1",
    "winter-tree-fossil-hard": "winter-tree-fossil-variant-1",
    "rhutum-outstation-elvia": "rhutum-outstation-elvia-variant-1",
    "gyfin-rhasia-temple-upper": "gyfin-rhasia-temple-upper",
    "padix-island": "padix-island",
    "saunil-camp-elvia": "saunil-camp-elvia-variant-1",
    "swamp-fogan-habitat-elvia": "swamp-fogans-elvia-variant-1",
    "swamp-naga-habitat-elvia": "swamp-nagas-elvia-variant-1",
    "vessel-of-inquisition": "vessel-of-inquisition-variant-1",
    "vessel-of-inquisition-pillars": "vessel-of-inquisition-variant-1",
    "castle-ruins-elvia": "castle-ruins-elvia-variant-1",
    "thornwood-forest": "thornwood-forest-variant-1",
    "altar-imp-habitat-elvia": "altar-imps-elvia-variant-1",
    "sherekhan-necropolis-night": "sherekhan-necropolis-night-variant-1",
    "forest-ronaros-area": "forest-ronaros-area",
    "sherekhan-necropolis-day": "sherekhan-necropolis-day-variant-1",
    "basilisk-den": "basilisk-den",
    "fadus-habitat": "fadus-habitat",
    "protty-cave": "protty-cave-variant-1",
    "traitors-graveyard": "traitors-graveyard",
    "waragon-nest": "waragon-nest",
    "crescent-shrine": "crescent-shrine",
    "gahaz-bandits-lair": "gahaz-bandits-lair",
    "tshira-ruins": "tshira-ruins",
    "bashim-base": "bashim-base",
    "titium-valley": "titium-valley",
    "eretheas-limbo": "eretheas-limbo-variant-1",
    "navarn-steppe": "navarn-steppe",
    "shultz-guard": "shultz-guard",
    "winter-tree-fossil-normal": "winter-tree-fossil-variant-1",
    "abandoned-iron-mine": "abandoned-iron-mine",
    "bumblin-buccaneers": "bumblin-buccaneers-variant-1",
    "canyon-of-corruption": "canyon-of-corruption",
    "catfishman-camp": "catfishman-camp",
    "cyclops-land": "cyclops-land",
    "elric-shrine": "elric-shrine",
    "hasrah-cliff": "hasrah-cliff",
    "helms-post": "helms-post",
    "hexe-sanctuary": "hexe-sanctuary",
    "manes-hideout": "manes-hideout",
    "mansha-forest": "mansha-forest",
    "north-kaia-mountain": "north-kaia-mountain",
    "pirate-island": "pirate-island-variant-1",
    "rhutum-outstation": "rhutum-outstation",
    "sausan-garrison": "sausan-garrison",
    "soldiers-cemetery": "soldiers-cemetery",
    "wandering-rogue-den": "wandering-rogue-den",
}

# Dec 17. Keep these until both inventories have caught up.
ADDITIONS = {
    'honglim-base': [820979],
    'gyfin-rhasia-temple-underground': [790694],
    'jade-starlight-forest': [15258, 15259, 15260, 820979],
    **{zone + '-castle': [8411, 820979] for zone in ('nymphamare', 'orbita', 'tenebraum', 'zephyrus', 'aetherion')},
    **{'dark-energy-floodlands-' + area: [8411, 820979] for area in ('orbita', 'zephyros', 'great-red-spot')},
    'orzekea-elvia': [742269, 59881, 748021, 748022, 767091, 6399],
    # Secondary sources in docs/monster-drops.md.
    'hermesia-inner-castle': [768160],
    **{zone + '-elvia': [8428] for zone in ('primal-giant-post', 'hexe-sanctuary', 'quint-hill', 'rhutum-outstation', 'saunil-camp')},
}

# The primary NPC item has a separate count. Skip historical or generic
# icons for items already identified by a zone-specific database entry.
EXCLUDE = {"Al Yurad's Ring Piece", "Marni's Research Box"}
# Great Marni's Stones are contents of a Research Box. Silver and the
# additional vendor drops retain separate counts and untaxed unit values.
VENDOR = {
    1: 1, 59827: 5960, 44455: 12000, 44458: 27500, 59802: 25207, 767349: 597680,
    44523: 16990, 44451: 15000, 44454: 18000, 44486: 18000, 44485: 17000,
    44453: 7000, 44452: 6500, 44379: 1800, 59826: 4902, 44181: 504,
    44194: 800, 44126: 35, 44032: 150, 44188: 80, 44852: 6200, 44169: 175,
    44849: 7500, 44079: 420, 44193: 700, 44184: 635,
}
# Named NPC items for zones outside BDOGT. North Kaia has no junk listed.
PRIMARY = {
    'abandoned-iron-mine': 44172,
    'bumblin-buccaneers': 790700,
    'canyon-of-corruption': 44182,
    'catfishman-camp': 44851,
    'cyclops-land': 44845,
    'elric-shrine': 44182,
    'hasrah-cliff': 44207,
    'helms-post': 44179,
    'hexe-sanctuary': 44843,
    'manes-hideout': 44175,
    'mansha-forest': 44138,
    'north-kaia-mountain': None,
    'pirate-island': 44206,
    'rhutum-outstation': 44834,
    'sausan-garrison': 44180,
    'soldiers-cemetery': 44183,
    'wandering-rogue-den': 44174,
}


def get(cache, file, url):
    path = cache / file
    if not path.exists():
        path.parent.mkdir(exist_ok=True, parents=True)
        with urlopen(url, timeout=30) as data:
            path.write_bytes(data.read())
        time.sleep(0.6)
    return path.read_text()


def audit_directories(cache, slugs):
    # New entries should trigger review even when tracked pages do not change.
    tracker = get(cache, 'list.html', 'https://bdogt.com/spots')
    published = set(re.findall(r'href="https://bdogt.com/spots/([a-z0-9-]+)"', tracker))
    skipped = {'old-sycraia-upper', 'old-sycraia-lower', 'tooth-fairy-forest',
               'winter-tree-fossil-tbd', 'crocs', 'lekrashan', 'lyngbakr-habitat', 'magoria-pirate-fleet'}
    diff = published ^ (set(slugs.values()) - {''} | skipped)
    assert not diff, f'Review BDOGT listing changes: {diff}'

    directory = get(cache, 'zones', 'https://bdodb.wiki/zones')
    for page in set(re.findall(r'href="/zones\?page=(\d+)"', directory)) - {'1'}:
        directory += get(cache, 'zones' + page, 'https://bdodb.wiki/zones?page=' + page)
    diff = set(re.findall(r'href="/zones/([a-z0-9-]+)"', directory)) ^ set(ZONES.values())
    assert not diff, f'Review BDO Database listing changes: {diff}'


def inventory(cache, slug):
    raw = get(cache, 'db/' + slug, 'https://bdodb.wiki/zones/' + slug)
    # Game IDs are separate from the icon IDs and internal tracker keys.
    stream = ''.join(json.loads(m) for m in re.findall(
        r'self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)', raw))
    start = stream.index('[', stream.index('"Obtainable items","entries":'))
    entries, _ = json.JSONDecoder().raw_decode(stream[start:])
    return {int(i['id']): i['name'] for i in entries}


def supplement(cache, slug, items):
    raw = get(cache, 'gt/' + slug, 'https://bdogt.com/spots/' + slug)
    html = BeautifulSoup(raw, 'html.parser')
    match = re.search(r'(\w+) mobs', html.select_one('.chips').get_text(' ', strip=True))
    group = match[1] if match else None
    species = {'Demi': 'Demihuman', 'Kama': 'Kamasylvia'}.get(group, group)
    levels = {}
    primary = None
    for row in html.select('tr.xr'):
        cells = row.select('td')
        if not row.img:
            # Boss/event counters, generic "Any Artifact" and anonymous
            # treasure parts are not additional item IDs.
            continue
        name = row.select_one('.iname').get_text(strip=True)
        if cells[1].get_text(strip=True) == 'Trash' and not primary:
            primary = name
            continue
        if name in EXCLUDE or name.startswith("Great Marni's Stone"):
            continue
        item = int(re.search(r'/(\d+)\.webp', row.img['src'])[1])
        # The database quotes 800 silver for Sausan Supplies Package (44194).
        if cells[1].get_text(strip=True) == 'Trash' and item != 44194:
            assert VENDOR[item] == int(cells[3].get_text(strip=True).replace(',', ''))
        assert items.setdefault(item, name) == name, (slug, item, name)
        tier = cells[0].select_one('.dim')
        if tier:
            sid = TIERS.index(tier.get_text(strip=True)) + 1
            levels.setdefault(item, []).append(sid)
    for item, tiers in levels.items():
        assert sorted(tiers) == list(range(1, max(tiers) + 1))
        levels[item] = max(tiers)
    assert primary in items.values(), (slug, primary)
    return species, levels, {i: n for i, n in items.items() if n != primary}


def emit(path, content, check):
    if check:
        assert path.read_text() == content, f'differs from {path}'
    else:
        path.write_text(content)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path, help='Local raw source directory. Use a fresh directory to update.')
    parser.add_argument('--check', action='store_true', help='Compare without rewriting.')
    args = parser.parse_args()
    prices = {i['id']: i for i in json.loads(get(args.cache, 'market', 'https://api.arsha.io/v2/eu/market?lang=en'))}
    slugs = dict(re.findall(r"^  '([^']+)': \['([^']*)'", (GRIND / 'rates.ts').read_text(), re.M))
    assert slugs.keys() == ZONES.keys()
    audit_directories(args.cache, slugs)
    names = {8428: 'Scorching Sun Shard', 790694: 'Void Tainted Whispers', 6399: "Ah'krad"}
    zone_rows = {}
    ids = {}
    for key, database in ZONES.items():
        items = inventory(args.cache, database)
        if key in PRIMARY:
            species, levels = None, {}
            # Canyon's Elric monsters share the shrine's Cultist's Token.
            if PRIMARY[key] and key != 'canyon-of-corruption':
                del items[PRIMARY[key]]
        else:
            species, levels, items = supplement(args.cache, slugs[key], items)
        for item in ADDITIONS.get(key, []):
            items[item] = names[item] if item in names else prices[item]['name']
        for item, name in items.items():
            assert names.setdefault(item, name) == name
            if item in prices:
                assert prices[item]['name'] == name and prices[item]['basePrice'] > 0
            assert 0 < len(name) <= 68
        ids[key] = sorted(items)
        zone_rows[key] = [database, species, levels]

    header = '// Generated with scripts/loot.py. See docs/monster-drops.md.\n'
    shared = header + 'export const dropIds: Record<string, number[]> = {\n'
    data = header + "export type Species = 'Human' | 'Demihuman' | 'Kamasylvia' | 'Normal' | 'Edania';\n"
    data += 'export const lootZones: Record<string, [slug: string, species: Species | null, tiers: Record<number, number>]> = {\n'
    for key in ids:
        shared += f"  '{key}': {ids[key]},\n"
        data += f"  '{key}': {json.dumps(zone_rows[key])},\n"
    data += '};\n\nexport const lootItems: Record<number, [name: string, market: number | null, vendor?: number]> = {\n'
    for item, name in sorted(names.items()):
        row = [name, prices.get(item, {}).get('basePrice')]
        if item in VENDOR:
            assert not row[1]
            row.append(VENDOR[item])
        data += f'  {item}: {json.dumps(row)},\n'
    emit(ROOT / 'shared/dropIds.ts', shared + '};\n', args.check)
    emit(GRIND / 'data/loot.ts', data + '};\n', args.check)
    print(f'{len(ids)} spots, {len(names)} items, {sum(map(len, ids.values()))} base listings')


if __name__ == '__main__':
    main()
