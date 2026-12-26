import { INITIAL_SPOTS } from '../data/spotsData';
import type { CampingSpot } from '../types/spot';

export const TILES_CACHE_NAME = 'carto-tiles-cache';
export const OSM_TILES_CACHE_NAME = 'osm-tiles-cache';
export const IMAGES_CACHE_NAME = 'spot-images-cache';
export const API_CACHE_NAME = 'campermap-api-cache';
export const OFFLINE_PACK_META_KEY = 'campermap_offline_pack_meta';
export const OFFLINE_MODE_ENABLED_KEY = 'campermap_offline_mode_enabled';
export const OFFLINE_SPOTS_KEY = 'campermap_offline_spots_v1';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
const cartoBasemapKey = import.meta.env.VITE_CARTO_BASEMAP_API_KEY?.trim();

export interface OfflinePackMeta {
  downloadedAt: string;
  tilesCount: number;
  imagesCount: number;
  spotsCount: number;
}

export interface OfflineProgress {
  phase: 'spots' | 'tiles' | 'images' | 'done';
  label: string;
  completed: number;
  total: number;
  percent: number;
}

export interface OfflineCacheStats {
  tilesCount: number;
  imagesCount: number;
  totalItems: number;
  meta: OfflinePackMeta | null;
}

function latLngToTile(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const latRad = (lat * Math.PI) / 180;
  const n = Math.pow(2, zoom);
  const x = Math.floor(((lng + 180) / 360) * n);
  const y = Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n);
  return { x, y };
}

function getTunisiaTileUrls(): { url: string; cacheName: string }[] {
  const minLat = 30.2;
  const maxLat = 37.6;
  const minLng = 7.5;
  const maxLng = 11.6;
  const zooms = [6, 7, 8, 9];
  const subdomains = ['a', 'b', 'c', 'd'];
  const urls: { url: string; cacheName: string }[] = [];
  const retinaSuffix = typeof window !== 'undefined' && window.devicePixelRatio > 1 ? '@2x' : '';

  for (const z of zooms) {
    const topLeft = latLngToTile(maxLat, minLng, z);
    const bottomRight = latLngToTile(minLat, maxLng, z);
    for (let x = topLeft.x; x <= bottomRight.x; x++) {
      for (let y = topLeft.y; y <= bottomRight.y; y++) {
        if (cartoBasemapKey) {
          const s = subdomains[(x + y) % subdomains.length];
          urls.push({
            url: `https://${s}.basemaps.cartocdn.com/rastertiles/voyager/${z}/${x}/${y}${retinaSuffix}.png?key=${encodeURIComponent(cartoBasemapKey)}`,
            cacheName: TILES_CACHE_NAME
          });
        } else {
          urls.push({
            url: `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
            cacheName: OSM_TILES_CACHE_NAME
          });
        }
      }
    }
  }
  return urls;
}

export function getOfflinePackMeta(): OfflinePackMeta | null {
  try {
    const raw = localStorage.getItem(OFFLINE_PACK_META_KEY);
    return raw ? (JSON.parse(raw) as OfflinePackMeta) : null;
  } catch {
    return null;
  }
}

export async function getOfflineCacheStats(): Promise<OfflineCacheStats> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    return { tilesCount: 0, imagesCount: 0, totalItems: 0, meta: getOfflinePackMeta() };
  }

  let tilesCount = 0;
  let imagesCount = 0;
  try {
    const activeTileCacheName = cartoBasemapKey ? TILES_CACHE_NAME : OSM_TILES_CACHE_NAME;
    const otherTileCacheName = cartoBasemapKey ? OSM_TILES_CACHE_NAME : TILES_CACHE_NAME;
    if (await caches.has(activeTileCacheName)) {
      const c = await caches.open(activeTileCacheName);
      tilesCount += (await c.keys()).length;
    }
    if (await caches.has(otherTileCacheName)) {
      const c = await caches.open(otherTileCacheName);
      tilesCount += (await c.keys()).length;
    }
    if (await caches.has(IMAGES_CACHE_NAME)) {
      const c = await caches.open(IMAGES_CACHE_NAME);
      imagesCount = (await c.keys()).length;
    }
  } catch {
    // Ignore storage inspection errors
  }

  return {
    tilesCount,
    imagesCount,
    totalItems: tilesCount + imagesCount,
    meta: getOfflinePackMeta()
  };
}

async function cacheUrl(cache: Cache, url: string): Promise<boolean> {
  try {
    const existing = await cache.match(url);
    if (existing) return true;
    const response = await fetch(url, { mode: 'no-cors' });
    if (response.type === 'opaque' || response.ok) {
      await cache.put(url, response);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function runInBatches<T>(
  items: T[],
  batchSize: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    await Promise.all(batch.map(worker));
  }
}

export async function downloadOfflinePack(
  onProgress: (progress: OfflineProgress) => void
): Promise<OfflinePackMeta> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    throw new Error('Le stockage hors-ligne n’est pas supporté sur cet appareil.');
  }

  // 1. Spots snapshot (bundled + custom spots from API if reachable)
  onProgress({ phase: 'spots', label: 'Sauvegarde des spots de Tunisie…', completed: 0, total: 1, percent: 2 });
  let customSpots: CampingSpot[] = [];
  try {
    const res = await fetch(`${API_BASE_URL}/spots`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        customSpots = data as CampingSpot[];
      }
    }
  } catch {
    // Offline or API unreachable: fall back to bundled INITIAL_SPOTS
  }

  const allSpotsMap = new Map<string, CampingSpot>();
  for (const s of INITIAL_SPOTS) allSpotsMap.set(s.id, s);
  for (const s of customSpots) {
    if (s && s.id) allSpotsMap.set(s.id, s);
  }
  const allSpots = Array.from(allSpotsMap.values());
  localStorage.setItem(OFFLINE_SPOTS_KEY, JSON.stringify(allSpots));

  const photoUrls = Array.from(
    new Set(
      allSpots
        .flatMap((spot) => spot.photos || [])
        .filter((u): u is string => typeof u === 'string' && u.startsWith('https://'))
    )
  );
  const tileEntries = getTunisiaTileUrls();
  const totalWork = tileEntries.length + photoUrls.length;
  let completedWork = 0;

  // 2. Map tiles for Tunisia (zooms 6–9)
  let tilesSaved = 0;
  const tileCache = await caches.open(cartoBasemapKey ? TILES_CACHE_NAME : OSM_TILES_CACHE_NAME);
  await runInBatches(tileEntries, 6, async (entry) => {
    const ok = await cacheUrl(tileCache, entry.url);
    if (ok) tilesSaved += 1;
    completedWork += 1;
    onProgress({
      phase: 'tiles',
      label: `Téléchargement de la carte (${tilesSaved}/${tileEntries.length} tuiles)…`,
      completed: completedWork,
      total: totalWork,
      percent: Math.min(98, Math.round(5 + (completedWork / Math.max(1, totalWork)) * 90))
    });
  });

  // 3. Spot photos
  let imagesSaved = 0;
  const imageCache = await caches.open(IMAGES_CACHE_NAME);
  await runInBatches(photoUrls, 6, async (url) => {
    const ok = await cacheUrl(imageCache, url);
    if (ok) imagesSaved += 1;
    completedWork += 1;
    onProgress({
      phase: 'images',
      label: `Téléchargement des photos (${imagesSaved}/${photoUrls.length})…`,
      completed: completedWork,
      total: totalWork,
      percent: Math.min(99, Math.round(5 + (completedWork / Math.max(1, totalWork)) * 90))
    });
  });

  const meta: OfflinePackMeta = {
    downloadedAt: new Date().toISOString(),
    tilesCount: tilesSaved,
    imagesCount: imagesSaved,
    spotsCount: allSpots.length
  };
  localStorage.setItem(OFFLINE_PACK_META_KEY, JSON.stringify(meta));
  localStorage.setItem(OFFLINE_MODE_ENABLED_KEY, 'true');

  onProgress({
    phase: 'done',
    label: 'Pack hors-ligne prêt sur votre appareil.',
    completed: totalWork,
    total: totalWork,
    percent: 100
  });

  return meta;
}

export async function clearOfflinePack(): Promise<void> {
  if (typeof window !== 'undefined' && 'caches' in window) {
    const names = await caches.keys();
    await Promise.all(names.map((name) => caches.delete(name)));
  }
  localStorage.removeItem(OFFLINE_PACK_META_KEY);
  localStorage.removeItem(OFFLINE_MODE_ENABLED_KEY);
  localStorage.removeItem(OFFLINE_SPOTS_KEY);
}
