import type {
  OutfitDetailResponse,
  OutfitsResponse,
  RegionCode,
  RegionSyncStatus,
} from '@shared/types';

export async function fetchOutfits(
  region: RegionCode,
  signal?: AbortSignal,
): Promise<OutfitsResponse> {
  const res = await fetch(`/api/outfits?region=${encodeURIComponent(region)}`, { signal });
  if (!res.ok) {
    throw new Error(`API error (${res.status}) while loading outfits`);
  }
  return res.json() as Promise<OutfitsResponse>;
}

export async function fetchOutfitDetail(
  region: RegionCode,
  itemId: number,
  refresh = false,
  signal?: AbortSignal,
): Promise<OutfitDetailResponse> {
  const qs = new URLSearchParams({ region });
  if (refresh) qs.set('refresh', '1');
  const res = await fetch(`/api/outfits/${itemId}?${qs.toString()}`, { signal });
  if (!res.ok) {
    throw new Error(`API error (${res.status}) while loading outfit detail`);
  }
  return res.json() as Promise<OutfitDetailResponse>;
}

export async function triggerSync(
  region: RegionCode,
): Promise<{ status: RegionSyncStatus }> {
  const res = await fetch(`/api/sync?region=${encodeURIComponent(region)}`, {
    method: 'POST',
  });
  if (!res.ok) {
    throw new Error(`Sync request failed (${res.status})`);
  }
  return res.json() as Promise<{ status: RegionSyncStatus }>;
}
