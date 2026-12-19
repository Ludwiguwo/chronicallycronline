import type { RegionCode } from '../../shared/types';
import { useStored } from '../lib/storage';
import { initial, summarize, validProfile } from './model';

export function useGrind(region: RegionCode) {
  return useStored('grind.' + region, initial, validProfile);
}

export function useGrindSummary(region: RegionCode) {
  const [profile] = useGrind(region);
  return summarize(profile);
}
