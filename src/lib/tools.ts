import {
  Anvil, Backpack, Calculator, CircleDot, CookingPot, Gem, Gift, Hammer, House,
  ListChecks, MapPin, PackageCheck, Ship, Shirt, Skull, Store, Swords,
  Footprints, Zap, type LucideIcon,
} from 'lucide-react';
import type { RegionCode } from '../../shared/types';

export type ToolProps = { region: RegionCode; params: URLSearchParams; tool: string };
export type Tool = {
  id: string; label: string; group: string; icon: LucideIcon; keywords: string;
};

const today = 'Adventure';
const trade = 'Market';
const combat = 'Combat & gear';
const life = 'Life skills';

export const tools: Tool[] = [
  { id: 'home', label: 'Today', group: today, icon: House, keywords: 'dashboard overview favorites pins' },
  { id: 'bosses', label: 'Boss timer', group: today, icon: Skull, keywords: 'world spawns timetable schedule game clock night' },
  { id: 'events', label: 'Events', group: today, icon: Gift, keywords: 'rewards ending deadlines login twitch drops hot time' },
  { id: 'tasks', label: 'Dailies & Weeklies', group: today, icon: ListChecks,
    keywords: 'daily weekly checklist reset reminders quests tasks boss claims garmoth shrine clears rewards' },
  { id: 'outfits', label: 'Outfits', group: trade, icon: Shirt, keywords: 'tracker box costumes crons pearl preorders orders demand wait' },
  { id: 'market', label: 'Central Market', group: trade, icon: Store, keywords: 'watchlist item price orders history alerts buy sell stock' },
  { id: 'tax', label: 'Market tax', group: trade, icon: Calculator, keywords: 'calculator sell sales profit proceeds net value pack break even silver' },
  { id: 'grind', label: 'Grind log', group: combat, icon: Swords, keywords: 'sessions tracker loot manual import duration silver goal savings history profit buffs fairy presets loot scroll agris drop rate consumables elixir rotation' },
  { id: 'spots', label: 'Grind spots', group: combat, icon: MapPin, keywords: 'monster zones locations ap dp loot drops silver hour profit' },
  { id: 'gear', label: 'Gear', group: combat, icon: Backpack, keywords: 'planner builds equipment compare upgrade ap dp brackets' },
  { id: 'enhance', label: 'Enhancement', group: combat, icon: Anvil, keywords: 'enhancing agris essence pity odds chance cost failstack' },
  { id: 'crons', label: 'Cron stones', group: combat, icon: CircleDot, keywords: 'extraction vendor cost npc outfit' },
  { id: 'caphras', label: 'Caphras', group: combat, icon: Gem, keywords: 'stones cost upgrade' },
  { id: 'recipes', label: 'Recipes', group: life, icon: CookingPot, keywords: 'planner cooking alchemy processing shopping inventory crafting ingredients profit' },
  { id: 'imperial', label: 'Imperial delivery', group: life, icon: PackageCheck, keywords: 'boxes cooking alchemy crates profit' },
  { id: 'workers', label: 'Workers', group: life, icon: Hammer, keywords: 'nodes investment contribution cp production profit' },
  { id: 'horses', label: 'Horse training', group: life, icon: Footprints, keywords: 'mount sale sell imperial stable exp' },
  { id: 'barter', label: 'Barter', group: life, icon: Ship, keywords: 'planner sailing ship route weight cargo sea parley' },
  { id: 'energy', label: 'Energy', group: life, icon: Zap, keywords: 'gather regeneration recovery time potions bed' },
];

export const groups = [...new Set(tools.map(t => t.group))];
export const toolById = new Map(tools.map(t => [t.id, t]));

export function route(hash: string) {
  const query = hash.indexOf('?');
  const path = query === -1 ? hash : hash.slice(0, query);
  const tool = path.replace(/^#\/?/, '') || 'home';
  const params = new URLSearchParams(query === -1 ? '' : hash.slice(query + 1));
  if (tool === 'weekly') params.set('period', 'weekly');
  return { tool: tool === 'weekly' ? 'tasks' : tool, params };
}

export function searchTools(query: string) {
  const terms = query.toLowerCase().trim().split(/\s+/);
  const titleMatches = (tool: Tool) => terms.some(term => tool.label.toLowerCase().includes(term));
  return tools.filter(({ label, id, keywords, group }) => {
    const haystack = [label, id, keywords, group].join(' ').toLowerCase();
    return terms.every(term => haystack.includes(term));
  }).sort((a, b) => Number(titleMatches(b)) - Number(titleMatches(a)))
    .map(t => t.id === 'tasks' && /\bweek(l(y|ies))?\b/i.test(query)
      ? { ...t, id: 'weekly', label: 'Weeklies' } : t);
}
