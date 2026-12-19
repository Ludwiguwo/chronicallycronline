import { useEffect, useState } from 'react';
import type { MarketItem } from '../../shared/market';

const grades = ['White', 'Green', 'Blue', 'Yellow', 'Red', 'Purple'];

// Rarity is absent from Arsha. Load verified gear metadata only when an
// equipment page needs it, keeping market prices independent of this asset.
export function useGrade(equipment: boolean) {
  const [catalog, setCatalog] = useState<typeof import('../gear/catalog')>();
  useEffect(() => {
    if (!equipment || catalog) return;
    let active = true;
    void import('../gear/catalog').then(module => {
      if (active) setCatalog(module);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [equipment, catalog]);
  return (item: MarketItem) => {
    const gear = catalog?.equipmentById(item.id);
    return gear?.name === item.name ? grades[gear.grade] : undefined;
  };
}
