const dataUrlToBlobUrlCache = new Map<string, string>();

export const POSTER_IDB_NAME = 'acervo_queer_posters_v1';
export const POSTER_IDB_STORE = 'posters';
export const POSTER_IDB_VERSION = 1;

export type PosterCacheKind = 'clip' | 'rec';

export interface PosterCacheRecord {
  key: string;
  posterUrl: string;
  updatedAtMs: number;
}

export interface MergePostersResult<T> {
  items: T[];
  restoredCount: number;
  missingCount: number;
  changed: boolean;
}

export function buildPosterCacheKey(kind: PosterCacheKind, id: string): string {
  return `${kind}:${id}`;
}

export function extractPosterEntries<
  T extends { id: string; posterUrl?: string; updatedAtMs?: number },
>(kind: PosterCacheKind, items: T[]): PosterCacheRecord[] {
  const entries: PosterCacheRecord[] = [];
  for (const item of items) {
    if (!item.id || typeof item.posterUrl !== 'string') continue;
    const posterUrl = item.posterUrl.trim();
    if (!posterUrl) continue;
    entries.push({
      key: buildPosterCacheKey(kind, item.id),
      posterUrl,
      updatedAtMs: typeof item.updatedAtMs === 'number' && Number.isFinite(item.updatedAtMs)
        ? item.updatedAtMs
        : Date.now(),
    });
  }
  return entries;
}

/**
 * Restores empty posterUrl fields from the persistent poster map without ever
 * overwriting an already-populated (fresh) posterUrl.
 */
export function mergeCachedPosters<T extends { id: string; posterUrl?: string }>(
  kind: PosterCacheKind,
  items: T[],
  posterMap: ReadonlyMap<string, string>
): MergePostersResult<T> {
  let restoredCount = 0;
  let missingCount = 0;
  let changed = false;

  const nextItems = items.map((item) => {
    if (typeof item.posterUrl === 'string' && item.posterUrl.trim().length > 0) {
      return item;
    }
    const cached = posterMap.get(buildPosterCacheKey(kind, item.id));
    if (cached && cached.trim().length > 0) {
      restoredCount += 1;
      changed = true;
      return { ...item, posterUrl: cached };
    }
    missingCount += 1;
    return item;
  });

  return {
    items: changed ? nextItems : items,
    restoredCount,
    missingCount,
    changed,
  };
}

export function countMissingStrippedKeys(
  strippedKeys: readonly string[],
  posterMap: ReadonlyMap<string, string>
): number {
  let missing = 0;
  for (const key of strippedKeys) {
    const val = posterMap.get(key);
    if (!val || !val.trim()) {
      missing += 1;
    }
  }
  return missing;
}

export function shouldSkipFirestoreFetch(params: {
  cachedFresh: boolean;
  postersStripped: boolean;
  strippedKeys: readonly string[];
  posterMap: ReadonlyMap<string, string>;
}): boolean {
  if (!params.cachedFresh) return false;
  if (!params.postersStripped) return true;
  if (params.strippedKeys.length === 0) return false;
  return countMissingStrippedKeys(params.strippedKeys, params.posterMap) === 0;
}

function openPosterDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(POSTER_IDB_NAME, POSTER_IDB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(POSTER_IDB_STORE)) {
          db.createObjectStore(POSTER_IDB_STORE, { keyPath: 'key' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadAllCachedPosters(): Promise<Map<string, string>> {
  const posterMap = new Map<string, string>();
  const db = await openPosterDb();
  if (!db) return posterMap;

  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(POSTER_IDB_STORE, 'readonly');
      const store = tx.objectStore(POSTER_IDB_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = Array.isArray(req.result) ? (req.result as Partial<PosterCacheRecord>[]) : [];
        for (const row of rows) {
          if (typeof row.key === 'string' && typeof row.posterUrl === 'string' && row.posterUrl) {
            posterMap.set(row.key, row.posterUrl);
          }
        }
        resolve();
      };
      req.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } catch {
    return posterMap;
  } finally {
    db.close();
  }

  return posterMap;
}

export async function saveCachedPosters(
  records: PosterCacheRecord[],
  prunePrefix?: PosterCacheKind
): Promise<void> {
  if (records.length === 0 && !prunePrefix) return;
  const db = await openPosterDb();
  if (!db) return;

  const validKeys = prunePrefix ? new Set(records.map((r) => r.key)) : null;
  const keyPrefix = prunePrefix ? `${prunePrefix}:` : '';

  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(POSTER_IDB_STORE, 'readwrite');
      const store = tx.objectStore(POSTER_IDB_STORE);

      for (const record of records) {
        store.put(record);
      }

      if (validKeys && keyPrefix) {
        const keysReq = store.getAllKeys();
        keysReq.onsuccess = () => {
          const allKeys = Array.isArray(keysReq.result) ? keysReq.result : [];
          for (const rawKey of allKeys) {
            if (
              typeof rawKey === 'string' &&
              rawKey.startsWith(keyPrefix) &&
              !validKeys.has(rawKey)
            ) {
              store.delete(rawKey);
            }
          }
        };
      }

      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } catch {
    // Graceful no-op if storage quota or private mode blocks IndexedDB writes.
  } finally {
    db.close();
  }
}

/**
 * Converts a base64 data:image/... URL into a shared blob: URL so the same poster
 * rendered across multiple category rows shares one decoded image reference and
 * avoids duplicating hundreds of KB of inline base64 strings across the DOM.
 */
export function resolvePosterSrc(src: string | undefined): string | undefined {
  if (!src) return undefined;
  if (!src.startsWith('data:image/')) return src;
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return src;
  }

  const cached = dataUrlToBlobUrlCache.get(src);
  if (cached) return cached;

  try {
    const commaIdx = src.indexOf(',');
    if (commaIdx === -1) return src;
    const header = src.slice(0, commaIdx);
    const base64 = src.slice(commaIdx + 1);
    const mimeMatch = header.match(/^data:([^;]+);base64$/i);
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';

    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blobUrl = URL.createObjectURL(new Blob([bytes], { type: mime }));
    dataUrlToBlobUrlCache.set(src, blobUrl);
    return blobUrl;
  } catch {
    return src;
  }
}
