export type SupplyGroup = 'Food' | 'Draughts & elixirs' | 'Perfumes' | 'Scrolls & camp' | 'Potions';

export type SupplyItem = {
  key: string;
  name: string;
  group: SupplyGroup;
  shortName?: string;
  minutes?: number; // Absent for counted supplies such as potions.
  marketId?: number; // Regional SID 0 market listing, if applicable.
  vendor?: number; // Fixed silver per use. Zero for reusable items.
  icon?: string; // Verified local Pearl Abyss icon path.
  conflicts?: readonly string[];
  note?: string;
};

export type Supply = {
  key: string; // Catalog key, or custom-<unique key>.
  name: string;
  minutes?: number;
  automatic: boolean;
  uses: number | null; // Null means the player still needs to enter a count.
  unit: number | null; // Null means no quote yet. Explicit zero means free.
  source: 'market' | 'stale' | 'vendor' | 'manual' | 'free' | 'missing';
  checkedAt?: number; // Regional market timestamp in milliseconds.
};

export type SupplyPreset = { slot: number; name: string; lines: Supply[] };
export type SupplyPricing = {
  loading: boolean;
  refresh: () => void;
  reset: (key: string) => void; // Request default price again, including manual overrides.
  region: string;
  error?: string;
};
