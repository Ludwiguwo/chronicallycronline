import { ItemIcon } from '../components/ItemIcon';
import { ChevronRight } from 'lucide-react';
import { WRAITH_GROUP, type MarketResults } from '../../shared/market';

// Keys are Arsha category IDs. Preserve gaps, including the unlisted Sol.
const groups: Record<number, [string, string]> = {
  1: ['Main Weapon', 'Longsword|Longbow|Amulet|Axe|Shortsword|Blade|Staff|Kriegsmesser|Gauntlet|Crescent Pendulum|Crossbow|Florang|Battle Axe|Shamshir|Morning Star|Kyve|Serenaca|Slayer|Swallowtail Fan|Foxspirit Charm|Hammers|Hwando|Revolvers|Power Pole|Sacramentum'],
  5: ['Sub-Weapon', "Shield|Dagger|Talisman|Ornamental Knot|Trinket|Horn Bow|Kunai|Shuriken|Vambrace|Noble Sword|Ra'ghon|Vitclari|Haladie|Quoratum|Mareca|Shard|Do Stave|Binyeo Knife|Gravity Cores|Gombangdae|Shotgun|Gourd Bottle|Clavis|Hexround"],
  10: ['Awakening', "Greatsword|Scythe|Iron Buster|Kamasylven Sword|Celestial Bo Staff|Lancia|Crescent Blade|Kerispear|Sura Katana|Sah Chakram|Aad Sphera|Godr Sphera|Vediant|Gardbrace|Cestus|Crimson Glaives|Greatbow||Jordun|Dual Glaives|Sting|Kibelius|Patraca|Trion|Soul Tome|Foxtail Fans|Sledgehammer|Enlightened Blade|Lil' Devil|Jade Pillar|Purgatum"],
  15: ['Armor', 'Helmet|Armor|Gloves|Shoes|Functional Clothes|Crafted Clothes'],
  20: ['Accessories', 'Ring|Necklace|Earring|Belt'],
  25: ['Material', 'Ore / Gem|Plants|Seed / Fruit|Fruit|Vegetable|Grain|Seafood|Meat|Leather|Blood|Miscellaneous'],
  30: ['Enhancement', 'Black Stone|Reform Stone|Reforge Stone'],
  35: ['Consumables', 'Offensive Elixir|Defensive Elixir|Functional Elixir|Food|Other Consumables|Potion|Siege Items|Item Parts|Miscellaneous'],
  40: ['Life Tools', 'Lumbering Axe|Fluid Collector|Butcher Knife|Pickaxe|Hoe|Tanning Knife|Fishing Tools|Matchlock|Cooking / Alchemy Tool|Other Tools'],
  45: ['Alchemy Stone', 'Destruction|Protection|Life|Spirit Stone'],
  50: ['Magic Crystal', 'Offensive|Defensive|Functional|Miscellaneous'],
  55: ['Pearl Item', 'Male Apparel (Set)|Female Apparel (Set)|Male Apparel|Female Apparel|Outfit Boxes / Sets|Functional|Mount|Pet'],
  60: ['Dye', 'Basic|Olvian|Velian|Heidelian|Keplanian|Calpheonian|Mediahn|Valencian'],
  65: ['Mount', 'Registration|Feed|Champron|Barding|Saddle|Stirrups|Horseshoe||Elephant Stirrups|Elephant Armor|Elephant Mask|Elephant Saddle|Courser Training'],
  70: ['Ship', 'License|Cargo Container|Prow|Decoration|Totem|Figurehead|Plating|Cannon|Sail'],
  75: ['Wagon', 'Registration|Wheel|Cover|Flag|Badge|Lamp'],
  80: ['Furniture', 'Bed|Table / Drawers|Wardrobe|Chair|Chandelier|Carpet|Curtain|Decoration|Miscellaneous'],
  85: ['Artifact / Lightstone', 'Fire|Earth|Wind|Flora|Other Lightstones|Artifact'],
};

// Most traded item in each group in the EU catalog on 2026-12-19.
const examples: Record<number, number> = {
  1:10057, 5:10304, 10:14816, 15:10933, 20:12031, 25:4003, 30:16001,
  35:9609, 40:16104, 45:45302, 50:768160, 55:45820, 60:17312,
  65:54018, 70:49006, 75:51007, 80:3564, 85:766104,
};
const mainName = (main: number) => groups[main]?.[0] ?? 'Category ' + main;
const subName = (main: number, sub: number, wraithGroup = WRAITH_GROUP) => main === 10 && (sub === WRAITH_GROUP || sub === wraithGroup)
  ? 'Wraith Scythe' : groups[main]?.[1].split('|')[sub-1] || 'Group ' + sub;
export const categoryPath = (main: number, sub?: number, wraithGroup?: number) => mainName(main) + (sub ? ' / ' + subName(main, sub, wraithGroup) : '');

export function filtersOf(params: URLSearchParams) {
  const values = new URLSearchParams();
  for (const key of ['main', 'sub', 'sort', 'dir', 'stock']) {
    const value = params.get(key);
    if (value) values.set(key, value);
  }
  return values;
}

type Props = {
  filters: URLSearchParams;
  href: (changes: Record<string, string>) => string;
};

export function Categories({ categories, filters, href, wraithGroup }: Props & Pick<MarketResults, 'categories' | 'wraithGroup'>) {
  const main = Number(filters.get('main'));
  const sub = Number(filters.get('sub')) === WRAITH_GROUP ? wraithGroup ?? WRAITH_GROUP : Number(filters.get('sub'));
  const ids = Object.keys(categories ?? groups).map(Number);
  const subs = categories?.[main] ? Object.keys(categories[main]).map(Number).filter(Boolean) : [];
  const path = (id: number) => href({ main: id ? String(id) : '', sub: '' });
  return <nav className={'market-categories' + (main && (mainName(main).length > 11 || subName(main,sub).length > 11) ? ' long' : '')} aria-label="Market categories">
    <select aria-label="Category" value={main} onChange={e => { location.hash = path(Number(e.target.value)); }}>
      <option value={0}>All categories</option>
      {ids.map(id => <option key={id} value={id}>{mainName(id)}</option>)}
    </select>
    {!!main && <select aria-label="Subcategory" value={sub}
      onChange={e => { location.hash = href({ sub: e.target.value }); }}>
      <option value="">All types</option>
      {subs.map(id => <option key={id} value={id}>{subName(main,id,wraithGroup)}</option>)}
    </select>}
    <div className="market-rail">
      {[0,...ids].map(id => <div key={id}>
        <a href={path(id)} aria-current={main === id ? 'true' : undefined}>
          {examples[id] && <ItemIcon id={examples[id]} size={23}/>}
          <span>{id ? mainName(id) : 'All categories'}</span><ChevronRight size={14}/>
        </a>
        {!!id && id === main && subs.map(type => <a className="market-sub" key={type}
          href={href({ sub: String(type) })} aria-current={type === sub ? 'true' : undefined}>
          {subName(main, type, wraithGroup)} <small>{categories![main][type]}</small></a>)}
      </div>)}
    </div>
  </nav>;
}

export function marketSort(filters: URLSearchParams) {
  if (filters.get('q') && !filters.has('sort') && !filters.has('dir')) return { sort: 'best', dir: '' };
  const sort = filters.get('sort') || 'trades';
  const dir = filters.get('dir') || (sort === 'name' || sort === 'price' ? 'asc' : 'desc');
  return { sort, dir };
}

export function Filters({ filters, href }: Props) {
  const { sort, dir } = marketSort(filters);
  return <div className="market-filters">
    <select aria-label="Availability" value={filters.get('stock') || ''}
      onChange={e => { location.hash = href({ stock: e.target.value }); }}>
      <option value="">All stock</option><option value="listed">In stock</option><option value="empty">Sold out</option>
    </select>
    <select aria-label="Sort items" value={dir ? sort + '-' + dir : sort}
      onChange={e => {
        const [sort, dir] = e.target.value.split('-');
        location.hash = href(sort === 'best' ? { sort:'', dir:'' } : { sort, dir });
      }}>
      {filters.get('q') && <option value="best">Best match</option>}
      <option value="trades-desc">Most traded</option><option value="trades-asc">Least traded</option>
      <option value="price-desc">Highest price</option><option value="price-asc">Lowest price</option>
      <option value="stock-desc">Most stock</option><option value="stock-asc">Least stock</option>
      <option value="name-asc">Name A-Z</option><option value="name-desc">Name Z-A</option>
    </select>
  </div>;
}
