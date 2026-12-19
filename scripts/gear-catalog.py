"""Build the offline gear catalog from public BDO Database pages and Arsha EU.
Requires Python 3, lxml, curl. Use a fresh cache for a new snapshot.
See docs/equipment-data.md for assumptions and excluded categories.
"""

import json
import os
import re
import subprocess
import sys
import time
from functools import lru_cache
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from lxml import html

OUTPUT = Path(__file__).resolve().parents[1] / "src/gear/data/equipment.json"
BASE = "https://bdodb.wiki/"


def fetch(url):
    return subprocess.check_output(
        ["curl", "-fsSL", "--max-time", "40", "--retry", "2", url]
    )


def cached(path, url):
    f = Path(path)
    if not f.is_file():
        content = fetch(url)
        f.write_bytes(content)
        time.sleep(0.25)
    return f.read_text()


def get(s):
    if not re.fullmatch(r"[a-z0-9-]+(?:\?(?:page|level)=[0-9]+)?", s):
        raise ValueError(f"Unexpected item path {s!r}")
    cached("items/" + s, BASE + "items/" + s)


def collect(slugs):
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(get, slugs))


def category(c):
    get(c)
    page = Path("items/" + c).read_text()
    count = max(map(int, re.findall(c + r"\?page=(\d+)", page)))
    pages = [c] + [f"{c}?page={i}" for i in range(2, count + 1)]
    collect(pages)
    for path in pages:
        doc = Path("items/" + path).read_text()
        yield from re.findall(
            'href="/items/([^"?]*)"', doc[doc.index("<tbody") : doc.index("</tbody>")]
        )


def sitemap():
    index = cached("sitemap.xml", BASE + "sitemap.xml")
    for i in re.findall(r"/sitemaps/en/items-(\d+)\.xml", index):
        content = cached(f"w{i}", BASE + f"sitemaps/en/items-{i}.xml")
        yield from re.findall(r"<loc>https://bdodb.wiki/items/([^<]+)</loc>", content)


def items():
    cats = {}
    for c in ["main-weapon", "sub-weapon", "accessories", "armor"]:
        for s in category(c):
            # Agent's temporary awakening weapon was removed in client 3554.
            if "marnis-pocket-watch" in s:
                continue
            if re.search(
                r"-test-|days?$|^(arshas-|oasis-|valks-|event-|guild-|hunting-|dormant-|training-|old-|cp-|beginner)|-(of-(enchantment|agony|temptation|destruction|crimson-flame))$",
                s,
            ):
                continue
            if c == "armor" and not re.search(
                "^(edana-|dahns-|ators-|manos-|carta-|crio-|gorgath-|izaro-|robeau-|roroju-|srulk-|silver-embroidered-|loggia-|.*-of-fortunas-luck)|-(armor|helmet|gloves|shoes)$",
                s,
            ):
                continue
            if c == "armor" and re.search(
                "knight-armor|soldier-armor|kiruss?-armor|dressing|nouverikant|militia|heirloom",
                s,
            ):
                continue
            cats[s] = c
    for s in sorted(sitemap()):
        if re.match(
            "^(marshs|leshas|kehelles|kabuas|dehkias|sethras|margahans)-(heralding-)?artifact",
            s,
        ):
            cats[s] = "artifact"
        if re.match(
            "^(blessed-|exalted-)?((shining|splendid|resplendent|sharp|polished|sturdy|rough|imperfect)-)?(vells-heart|khans-heart|alchemy-stone-of-)|^(perillas-star-other-items|blessed-perillas-star|exalted-perillas-star|treants-tear|destruction-spirit-stone|life-spirit-stone|guardian-spirit-stone|protection-spirit-stone)$",
            s,
        ):
            cats[s] = "alchemy"
    return cats


def parse(src):
    s = "".join(
        json.loads(m)
        for m in re.findall(r'__next_f.push\(\[1,(".*?")\]\)</script>', src)
    )
    return json.JSONDecoder().raw_decode(s.split('"definition":', 1)[1])[0]


weapon0 = "longsword longbow amulet axe shortsword blade staff kriegsmesser gauntlet crescent-pendulum crossbow florang battle-axe shamshir morning-star kyve serenaca slayer swallowtail-fan foxspirit-charm hammers hwando revolvers power-pole sacramentum".split()
weapon1 = "aad-sphera celestial-bo-staff cestus crescent-blade crimson-glaives dual-glaives enlightened-blade foxtail-fans gardbrace godr-sphera greatbow greatsword iron-buster jade-pillar jordun kamasylven-sword kerispear kibelius lancia lil-devil patraca purgatum sah-chakram scythe sledgehammer soul-tome sting sura-katana trion vediant sol wraith-scythe".split()
weapon2 = "shield dagger talisman ornamental-knot trinket horn-bow kunai shuriken vambrace noble-sword raghon vitclari haladie quoratum mareca shard do-stave binyeo-knife gravity-cores gombangdae shotgun gourd-bottle clavis hexround".split()
allweapons = sorted(weapon0 + weapon1 + weapon2, key=len, reverse=True)


def weapon(s):
    if s.endswith("-of-the-challenger"):
        return ("challenger", 0)
    if re.search(
        "-(of-(serenity|the-sage|balance|fusion|harmony|fate|seduction|fission))$",
        s,
    ):
        return ("other", 1)
    for w in allweapons:
        if s.endswith("-" + w):
            return (s[: -len(w) - 1], 0 if w in weapon0 else 1 if w in weapon1 else 2)
    return ("?", None)


sourced = """sovereign fiery-sovereign storm-devoured-sovereign blackstar storm-devoured-blackstar fiery-blackstar kzarka dandelion fiery-dandelion storm-devoured-dandelion dragon-slayer fiery-dragon-slayer storm-devoured-dragon-slayer offin-tetts-radiant kutum nouver fiery-kutum fiery-nouver earthshaking-kutum earthshaking-nouver earthshaking-blackstar earthshaking-sovereign tuvala combatants-tuvala artina primordial-artina fiery-primordial-artina storm-devoured-primordial-artina fiery-artina sunset-artina storm-devoured-artina fiery-sunset-artina storm-devoured-sunset-artina liverto cliffs""".split()
corearmor = r"^(edana-|dahns-|ators-|labreskas-|fallen-gods-|bhegs-|leeburs-|giaths-|griffons-|muskans-|urugons-|red-noses-|dim-tree-|tuvala-|combatants-tuvala-|blackstar-|obsidian-blackstar-)"
coreacc = r"^(apeiron|ekleta|kharazad|deboreka|tungrad|black-distortion|narc-|dawn-earring|vahas-|ring-of-crescent|ogre-ring|basilisks-belt|tuvala-|asadal|preonne|manos-(earring|ring|necklace|belt)$)"


def rep(s, cats):
    c = cats[s]
    if c in ["main-weapon", "sub-weapon"]:
        name, i = weapon(s)
        if name in sourced:
            key = name + (
                "-sol"
                if "artina" in name
                else ["-longsword", "-greatsword", "-shield"][i]
            )
            if key in cats:
                return key
    if c == "armor" and re.search(corearmor, s):
        return s
    if c == "accessories":
        key = re.sub("^(sunstarved-|dawnbound-|moonhushed-|duskborne-)", "", s)
        if re.search(coreacc, key):
            return key


def slot_for(s, c, t):
    stats = {v["key"] for v in t["stats"]}
    if c in ["main-weapon", "sub-weapon"]:
        if not t.get("classes") or not stats.intersection(["ap", "dp"]):
            return
        if c == "sub-weapon":
            return 2
        _, i = weapon(s)
        return i
    if c == "alchemy":
        return 13 if t["categoryId"] == "Etc" else None
    if c == "artifact":
        return 14
    if c == "armor":
        if s.endswith("-clothes"):
            return 4
        if "dp" not in stats:
            return
        if s.endswith("of-fortunas-luck"):
            return 3 if "helmet" in s else 5 if "gloves" in s else 6
        for i, suffix in enumerate(
            (
                "helmet|heavensmite",
                "armor|abyssveil",
                "gloves|oathgrip",
                "shoes|furystride",
            )
        ):
            if re.search("-(?:" + suffix + ")(?:-armor-variant-2)?$", s):
                return 3 + i
    if c == "accessories":
        if re.search(
            "necklace|laytenns-power-stone|ogre-ring|eagles-talon|ancient-guardians-seal",
            s,
        ):
            return 7
        if re.search("belt|scientists-will|ancient-weapon-core", s):
            return 8
        if re.search(
            "earring|token-of-friendship|ear-accessory|vahas-dawn|chimeras-pupil-gem|brontes-bolt",
            s,
        ):
            return 11
        if re.search("ring|mark-of-shadow|shrine-guardian-token", s):
            return 9


def number(x):
    x = x.replace(",", "").replace("\u2212", "-")
    if x.lstrip("+-").isdigit():
        return int(x)


def table(src, key):
    section = src.partition('id="' + key + '"')[2].partition("</section>")[0]
    if "<table" not in section:
        return []
    rows = html.fromstring("<table" + section.partition("<table")[2]).xpath("//tr")
    fields = [[v.text_content().strip() for v in r.xpath("./td|./th")] for r in rows]
    return [dict(zip(fields[0], r)) for r in fields[1:]]


def step(row, slot):
    def get(k):
        return number(row.get(k, "")) or 0

    return dict(
        level=get("Step"),
        stones=get("Caphras Stone"),
        total=get("Total"),
        ap=get("AP") if slot != 1 else 0,
        aap=get("AP") if slot == 1 else 0,
        dp=get("Evasion") + get("Damage reduction"),
        accuracy=get("Accuracy"),
        evasion=get("Evasion"),
        reduction=get("Damage reduction"),
    )


def effects(t):
    # Reform bonuses can have the same label as the base effect (Combatant's
    # Tuvala). Displayed AP, accuracy and DP are already in the sheet stats.
    values = Counter()
    for block in t["effects"]:
        if block["title"] in ("Item effects", "Additional effects"):
            for effect in block["effects"]:
                values[effect["label"]] += number(effect.get("value", "")) or 0
    return {
        "monster": values.get("Extra AP Against Monsters") or 0,
        "dr": (values.get("Monster Damage Reduction") or 0)
        + (values.get("All Damage Reduction") or 0),
        "all": values.get("All AP") or 0,
    }


@lru_cache(None)
def details(s, slot):
    src = Path("items/" + s).read_text()
    t = parse(src)
    return t, [step(r, slot) for r in table(src, "caphras")]


def stats(t):
    return {v["key"]: v["value"] for v in t["stats"]}


def intern(series, row):
    key = json.dumps(row, ensure_ascii=False, separators=(",", ":"))
    return series.setdefault(key, len(series))


def make_row(t, slot, src, caphras, sample):
    choices = t.get("selector", {}).get("choices", []) or [
        dict(value=0, label="Base", preview=[])
    ]
    rows = {
        r["Enhancement"]: r for r in table(src, "enhancement") if "Enhancement" in r
    }
    tiers = []
    for choice in choices:
        level = choice["value"]
        label = choice["label"]
        preview = {v["label"]: v["value"] for v in choice["preview"]}
        row = rows.get(label, {})
        ap = preview.get("AP", 0) if level else stats(t).get("ap", 0)
        dp = preview.get("DP", 0) if level else stats(t).get("dp", 0)
        tier = dict(
            level=level,
            label=label.split()[0],
            ap=ap if slot != 1 else 0,
            aap=ap if slot == 1 else 0,
            dp=dp,
            all=0,
            monster=0,
            dr=0,
        )
        if level:
            if "Base chance" in preview:
                tier["chance"] = round(100 * preview["Base chance"], 9)
            for field, column in [
                ("pity", "Agris Essence"),
                ("crons", "Cron Stone"),
                ("softCap", "Soft cap"),
            ]:
                value = number(row.get(column, ""))
                if value is not None:
                    tier[field] = value
        if level:
            detail, stones = details(f"{sample}?level={level}", slot)
            assert detail["selector"]["selected"] == level, (sample, level)
            assert (stats(detail).get("ap", 0), stats(detail).get("dp", 0)) == (
                ap,
                dp,
            ), (sample, level)
            if stones:
                tier["caphras"] = intern(caphras, stones)
        else:
            detail = t
        tier.update(effects(detail))
        for key, name in [
            ("accuracy", "accuracy"),
            ("evasion", "evasion"),
            ("damageReduction", "reduction"),
        ]:
            if key in stats(detail):
                tier[name] = stats(detail)[key]
        tiers.append(tier)
    return tiers


def read(s):
    return parse(Path("items/" + s).read_text())


# Tier previews give each item's own AP, DP and chances. Additional stats
# need one level page per step. Check the family shape before sharing a series.
def samples(cats):
    groups = {}
    mapping = {}
    for s, c in cats.items():
        t = read(s)
        slot = slot_for(s, c, t)
        if slot is None or "selector" not in t:
            continue
        choices = t["selector"]["choices"]
        key = (slot, t["grade"], str(choices), str(effects(t)), str(stats(t)))
        sample = rep(s, cats)
        if sample and sample != s:
            reference = read(sample)
            if (
                effects(t) != effects(reference)
                or any(
                    stats(t).get(k) != stats(reference).get(k)
                    for k in ("accuracy", "evasion", "damageReduction")
                )
                or choices != reference.get("selector", {}).get("choices", [])
            ):
                sample = None
        mapping[s] = sample or groups.setdefault(key, s)
    return mapping


def fetch_details(mapping):
    keys = sorted(set(mapping.values()))
    todo = [
        f'{s}?level={ch["value"]}'
        for s in keys
        for ch in read(s).get("selector", {}).get("choices", [])
        if ch["value"]
    ]
    collect(todo)


def flatten(data):
    if isinstance(data, list):
        for entry in data:
            yield from flatten(entry)
    elif isinstance(data, dict) and "sid" in data:
        yield data


def market(catalog, known):
    ids = [i for i in catalog if str(i) not in known]
    if not ids:
        return
    for offset in range(0, len(ids), 30):
        part = ids[offset : offset + 30]
        result = json.loads(
            fetch(
                "https://api.arsha.io/v2/eu/item?id="
                + ",".join(map(str, part))
                + "&lang=en"
            )
        )
        for x in flatten(result):
            if x["id"] not in part or x["name"] != catalog[x["id"]]:
                continue
            levels = known.setdefault(str(x["id"]), [])
            if x["basePrice"] > 0 and x["sid"] == x["minEnhance"] == x["maxEnhance"]:
                levels.append(x["sid"])
        time.sleep(0.25)
    Path("market.json").write_text(json.dumps(known))


def reform(s, slot, t):
    effects = [
        e["label"] + " " + e["value"]
        for o in t["effects"]
        if o["title"] == "Additional effects"
        for e in o["effects"]
        if e.get("value")
    ]
    if slot == 1 and s.startswith("fiery-"):
        effects.append("Crystal slots +2")
    if (
        slot <= 6
        and effects
        and s.startswith(("fiery-", "earthshaking-", "storm-devoured-", "combatants-"))
    ):
        return ", ".join(effects)
    if not 7 <= slot <= 11:
        return
    return {
        "sunstarved": "Max HP +125, critical hit damage +3%",
        "moonhushed": "All AP +3, max stamina +100",
        "duskborne": "All AP +3, all damage reduction +6",
        "dawnbound": "Max HP +300",
        "starlit": "Critical hit damage +3%",
        "clouded": "Max HP +125",
        "nightfallen": "All AP +3",
        "tidal": "All damage reduction +6",
        "arboreal": "All AP +3",
        "moonlit": "Max HP +150",
    }.get(s.split("-")[0])


# Client 3554 predates the corresponding English database pages. Only include
# named, permanent equipment. Never inherit another class's market mappings.
# The Wailing and Whispering names are specific to Agent. Check their parallel
# blue/green awakening series against two other classes before using estimates.
AGENT_IDS = (
    (747431, 747631, 747831)  # Sovereign
    + (731131, 731331, 731431)  # Blackstar
    + (695193, 697193)  # Tuvala
    + (933202, 933212, 731263)  # Dandelion
    + (933210, 933213, 731531)  # Dragon Slayer
    + (933201, 933203, 933205, 933232)  # Wailing and Whispering
    + (732978, 741434, 731632, 731732, 731832, 738632)
    + (933207, 933208, 933211, 933226, 933230, 933231, 933236)
)
AGENT_LISTINGS = {731131, 933202, 933201, 933203, 933210, 933211}


def agent_panel(item_id, level):
    # The CN detail table renders every AP range, but monster effects belong
    # only to the selected level. Keep the public page fetches sequential.
    query = str(item_id) + (f"&level={level}" if level else "")
    if not Path("dvg" + query).exists():
        time.sleep(0.9)
    page = html.fromstring(
        cached("dvg" + query, "https://bd.dvg.cn/item_info.php?id=" + query)
    )
    if str(item_id) not in page.findtext(".//title", "") or page.xpath(
        '//tr[@class="is-selected"]/@data-enhance-level'
    ) != [str(level)]:
        raise ValueError(f"Check DVG panel {query}")
    return page


def agent_tiers(item_id, reference):
    page = agent_panel(item_id, 0)
    headings = page.xpath("//table[.//tr[@data-enhance-level]]//th")
    if [
        h.text for h in headings
    ] != "强化 攻击力 防御力 命中 回避 减伤 耐久 克罗恩 保底".split() or not all(
        "下一等级" in h.get("title", "") for h in headings[-2:]
    ):
        raise ValueError(f"Check DVG table headings on {item_id}")

    # The final two columns on row n describe the attempt FROM n TO n+1.
    # Do not import a base chance from this table. It has no chance column.
    rows = page.xpath("//tr[@data-enhance-level]")
    tiers = []
    attempt = {}
    for family, row in zip(reference, rows, strict=True):
        level = family["level"]
        if int(row.get("data-enhance-level")) != level:
            raise ValueError(f"Unexpected DVG level for {item_id}")
        cells = [c.text_content().strip() for c in row.xpath("./td")]
        low, high = map(int, cells[1].split("~"))
        tier = {
            k: v for k, v in family.items() if k not in ("accuracy", "crons", "pity")
        }
        tier.update(aapMin=low, aapMax=high, aap=(low + high + 1) // 2, **attempt)
        if cells[3].isdigit():
            tier["accuracy"] = int(cells[3])
        if (
            level == 0
            or level == len(rows) - 1
            or item_id in (747431, 747631, 747831, 731131, 695193, 933202)
        ):
            detail = agent_panel(item_id, level) if level else page
            tier["monster"] = sum(
                int(value)
                for value in detail.xpath(
                    '//li[span[text()="对怪物追加攻击力"]]/strong/text()'
                )
            )
        else:
            tier["monsterSeries"] = True
        for field in ("aap", "accuracy", "monster", "crons", "pity"):
            if tier.get(field, 0) != family.get(field, 0):
                raise ValueError(
                    f"Review DVG/BDO Database difference: {item_id} +{level} {field}"
                )
        tiers.append(tier)
        attempt = {}
        for key, cell in zip(("crons", "pity"), cells[-2:]):
            if cell != "—":
                attempt[key] = int(cell.removesuffix(" 次").replace(",", ""))
    if attempt:
        raise ValueError(f"Unexpected DVG cost beyond final tier on {item_id}")
    return tiers


def agent_weapons(output, curves, caphras, listings):
    by_id = {i["id"]: i for i in output}
    if all(i in by_id for i in AGENT_IDS):
        return
    page = html.fromstring(cached("bdx3554.html", "https://bdx.gg/items/changes/"))
    if "→ 3554" not in page.findtext(".//title", ""):
        raise ValueError("Check BDX client 3554 in the item change archive")
    changed = {
        int(node.get("data-ic-item")): node.get("aria-label")
        for node in page.xpath(
            '//*[@data-ic-item][@aria-label][@data-k="added" or @data-k="changed"]'
        )
    }
    refs = {i["slug"]: i for i in output if i["slot"] == 1}
    # The normal filter omits Old gear. Both fixed-stat references are needed here.
    for ref in ("old-purgatum", "old-lil-devil"):
        get(ref)
        t = read(ref)
        rows = make_row(t, 1, Path("items/" + ref).read_text(), caphras, None)
        refs[ref] = dict(grade=t["grade"], curve=intern(curves, rows))
    tables = list(curves)
    for item_id in AGENT_IDS:
        if item_id in by_id:
            continue
        name = changed[item_id]
        if "Wraith Scythe" not in name:
            raise ValueError(f"Check Agent item {item_id}")
        slug = name.lower().replace("'", "").replace(" ", "-")
        first = (
            slug.replace("wraith-scythe", "purgatum")
            .replace("wailing-", "vindictae-")
            .replace("whispering-", "maeroris-")
        )
        second = (
            slug.replace("wraith-scythe", "lil-devil")
            .replace("wailing-", "tormente-")
            .replace("whispering-", "mueri-")
        )
        template = refs[first]
        for field in ("curve", "grade", "reform"):
            if template.get(field) != refs[second].get(field):
                raise ValueError(f"Agent family mismatch: {first}, {second}, {field}")
        item = dict(
            id=item_id,
            name=name,
            slot=1,
            classes=["Agent"],
            grade=template["grade"],
            slug=slug,
            series=first,
            curve=intern(
                curves, agent_tiers(item_id, json.loads(tables[template["curve"]]))
            ),
        )
        if "reform" in template:
            item["reform"] = template["reform"]
        output.append(item)
        if item_id in AGENT_LISTINGS:
            listings[item_id] = name


def census(output):
    items = {x["id"]: x for x in output}
    listings = json.loads(cached("arsha", "https://api.arsha.io/v2/eu/market?lang=en"))
    # Verify the community item's slot against the independent market category.
    # 15/6 is costume apparel. Only 85/6 holds equippable artifacts.
    fixed_slots = {1: 0, 5: 2, 10: 1, 45: 13, 85: 14}
    sub_slots = {15: {1: 3, 2: 4, 3: 5, 4: 6, 5: 4}, 20: {1: 9, 2: 7, 3: 11, 4: 8}}
    print(
        "EU 15/6 costumes excluded:",
        sum(r["mainCategory"] == 15 and r["subCategory"] == 6 for r in listings),
    )
    for c in (1, 5, 10, 15, 20, 45, 85):
        rows = [
            r
            for r in listings
            if r["mainCategory"] == c
            and not (c == 15 and r["subCategory"] == 6)
            and (c != 85 or r["subCategory"] == 6)
        ]
        for r in rows:
            match = items.get(r["id"])
            if match:
                slot = (
                    fixed_slots[c]
                    if c in fixed_slots
                    else sub_slots[c][r["subCategory"]]
                )
                if match["slot"] != slot or match["name"] != r["name"]:
                    raise ValueError(f'Check slot or name for {r["id"]}: {r["name"]}')
        missing = [(r["id"], r["name"]) for r in rows if r["id"] not in items]
        quoted = sum(bool(items.get(r["id"], {}).get("market")) for r in rows)
        print(
            f"EU {c}: {len(rows)-len(missing)}/{len(rows)} items, {quoted} with exact tiers, missing {missing}"
        )


def build(cats, mapping):
    output = []
    curves = {}
    caphras = {}
    listings = {}
    for s, c in cats.items():
        src = Path("items/" + s).read_text()
        t = parse(src)
        slot = slot_for(s, c, t)
        if slot is None:
            continue
        tiers = make_row(t, slot, src, caphras, mapping.get(s))
        item = dict(
            id=int(t["id"]),
            name=t["name"],
            slot=slot,
            classes=[k["name"] for k in t.get("classes", [])],
            grade=t["grade"],
            slug=s,
            curve=intern(curves, tiers),
        )
        if not any(f["key"] == "marketRegistration" for f in t["facts"]):
            listings[item["id"]] = item["name"]
        bonus = reform(s, slot, t)
        if bonus:
            item["reform"] = bonus
        output.append(item)
    agent_weapons(output, curves, caphras, listings)
    known = (
        json.loads(Path("market.json").read_text())
        if Path("market.json").exists()
        else {}
    )
    market(listings, known)
    assert len({i["id"] for i in output}) == len(output)
    names = Counter(i["name"] for i in output)
    for item in output:
        item["market"] = (
            sorted(known.get(str(item["id"]), [])) if item["id"] in listings else []
        )
        if names[item["name"]] > 1:
            item["variant"] = (
                {719955: "Evasion", 719956: "Evasion"}.get(
                    item["id"], "ID " + str(item["id"])
                )
                if item["id"] not in [719899, 719900]
                else None
            )
        if not item.get("variant"):
            item.pop("variant", None)
    print(
        "items",
        len(output),
        "curves",
        len(curves),
        "caphras",
        len(caphras),
        "slots",
        Counter(i["slot"] for i in output),
    )
    print("Exact tiers:", sum(len(i["market"]) for i in output))
    census(output)
    with OUTPUT.open("w") as f:
        f.write(
            '{"items":[\n'
            + ",\n".join(
                json.dumps(item, ensure_ascii=False, separators=(",", ":"))
                for item in output
            )
            + '],\n"curves":[\n'
            + ",\n".join(curves)
            + '],\n"caphras":[\n'
            + ",\n".join(caphras)
            + "]}\n"
        )


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("usage: python3 scripts/gear-catalog.py CACHE_DIRECTORY")
    Path(sys.argv[1]).mkdir(parents=True, exist_ok=True)
    os.chdir(sys.argv[1])
    Path("items").mkdir(exist_ok=True)
    catalog = items()
    collect(catalog)
    mapping = samples(catalog)
    fetch_details(mapping)
    build(catalog, mapping)
