import {
  AppNotificationItem,
  CategoryItem,
  ClipEngagementItem,
  ClipItem,
  RecommendationItem,
  SiteSettings,
} from '../types';
import { buildPosterCacheKey, PosterCacheKind } from './posterCache';

export const CATALOG_CACHE_KEY = 'acervo_queer_catalog_cache_v1';
export const COMMUNITY_CACHE_KEY = 'acervo_queer_community_cache_v1';

/** Considera o cache do catálogo "fresco" por 6 horas para economizar leituras do Firestore. */
export const CACHE_FRESH_TTL_MS = 6 * 60 * 60 * 1000;
/** Considera o cache comunitário (engajamentos e avisos) "fresco" por 12 horas. */
export const COMMUNITY_FRESH_TTL_MS = 12 * 60 * 60 * 1000;
/** Mantém o cache exibível por até 7 dias enquanto revalida em segundo plano. */
export const CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export const LARGE_INLINE_POSTER_THRESHOLD = 4000;

export interface CatalogCacheSnapshot {
  version: 1;
  savedAtMs: number;
  clips: ClipItem[];
  categories: CategoryItem[];
  recommendations: RecommendationItem[];
  settings: SiteSettings | null;
  postersStripped?: boolean;
  strippedPosterKeys?: string[];
}

export interface CommunityCacheSnapshot {
  version: 1;
  savedAtMs: number;
  engagements: ClipEngagementItem[];
  adminNotifications: AppNotificationItem[];
}

export function isCacheFresh(
  savedAtMs: number,
  nowMs: number = Date.now(),
  freshTtlMs: number = CACHE_FRESH_TTL_MS
): boolean {
  if (!Number.isFinite(savedAtMs) || savedAtMs <= 0) return false;
  const age = nowMs - savedAtMs;
  return age >= 0 && age < freshTtlMs;
}

export function isCacheUsable(
  savedAtMs: number,
  nowMs: number = Date.now(),
  maxAgeMs: number = CACHE_MAX_AGE_MS
): boolean {
  if (!Number.isFinite(savedAtMs) || savedAtMs <= 0) return false;
  const age = nowMs - savedAtMs;
  return age >= -60_000 && age < maxAgeMs;
}

export function isLargeInlinePoster(posterUrl: string | undefined): boolean {
  return (
    typeof posterUrl === 'string' &&
    posterUrl.startsWith('data:image/') &&
    posterUrl.length > LARGE_INLINE_POSTER_THRESHOLD
  );
}

/**
 * Strip inline base64 data URLs before persisting to localStorage so metadata stays
 * tiny and fast to parse, while preserving normal HTTPS poster URLs untouched.
 */
export function stripLargeInlinePosters<T extends { posterUrl?: string }>(items: T[]): T[] {
  return items.map((item) => {
    if (isLargeInlinePoster(item.posterUrl)) {
      return { ...item, posterUrl: '' };
    }
    return item;
  });
}

export function collectStrippedPosterKeys<T extends { id: string; posterUrl?: string }>(
  kind: PosterCacheKind,
  items: T[]
): string[] {
  const keys: string[] = [];
  for (const item of items) {
    if (item.id && isLargeInlinePoster(item.posterUrl)) {
      keys.push(buildPosterCacheKey(kind, item.id));
    }
  }
  return keys;
}

function safeWriteJson(key: string, payload: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadCatalogCache(nowMs: number = Date.now()): CatalogCacheSnapshot | null {
  try {
    const raw = window.localStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CatalogCacheSnapshot>;
    if (
      parsed.version !== 1 ||
      typeof parsed.savedAtMs !== 'number' ||
      !isCacheUsable(parsed.savedAtMs, nowMs) ||
      !Array.isArray(parsed.clips) ||
      !Array.isArray(parsed.categories)
    ) {
      return null;
    }
    return {
      version: 1,
      savedAtMs: parsed.savedAtMs,
      clips: parsed.clips,
      categories: parsed.categories,
      recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
      settings: parsed.settings ?? null,
      postersStripped: Boolean(parsed.postersStripped),
      strippedPosterKeys: Array.isArray(parsed.strippedPosterKeys)
        ? parsed.strippedPosterKeys.filter((k): k is string => typeof k === 'string')
        : [],
    };
  } catch {
    return null;
  }
}

export function saveCatalogCache(data: {
  clips: ClipItem[];
  categories: CategoryItem[];
  recommendations: RecommendationItem[];
  settings: SiteSettings | null;
  savedAtMs?: number;
}): void {
  const clipStrippedKeys = collectStrippedPosterKeys('clip', data.clips);
  const recStrippedKeys = collectStrippedPosterKeys('rec', data.recommendations);
  const strippedPosterKeys = [...clipStrippedKeys, ...recStrippedKeys];
  const hasLargePosters = strippedPosterKeys.length > 0;

  if (hasLargePosters) {
    // Store lightweight metadata in localStorage; full inline posters live in IndexedDB.
    safeWriteJson(CATALOG_CACHE_KEY, {
      version: 1,
      savedAtMs: data.savedAtMs ?? Date.now(),
      clips: stripLargeInlinePosters(data.clips),
      categories: data.categories,
      recommendations: stripLargeInlinePosters(data.recommendations),
      settings: data.settings,
      postersStripped: true,
      strippedPosterKeys,
    } satisfies CatalogCacheSnapshot);
    return;
  }

  const snapshot: CatalogCacheSnapshot = {
    version: 1,
    savedAtMs: data.savedAtMs ?? Date.now(),
    clips: data.clips,
    categories: data.categories,
    recommendations: data.recommendations,
    settings: data.settings,
  };

  if (safeWriteJson(CATALOG_CACHE_KEY, snapshot)) {
    return;
  }

  safeWriteJson(CATALOG_CACHE_KEY, {
    ...snapshot,
    clips: stripLargeInlinePosters(data.clips),
    recommendations: stripLargeInlinePosters(data.recommendations),
    postersStripped: true,
    strippedPosterKeys,
  });
}

export function loadCommunityCache(nowMs: number = Date.now()): CommunityCacheSnapshot | null {
  try {
    const raw = window.localStorage.getItem(COMMUNITY_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CommunityCacheSnapshot>;
    if (
      parsed.version !== 1 ||
      typeof parsed.savedAtMs !== 'number' ||
      !isCacheUsable(parsed.savedAtMs, nowMs)
    ) {
      return null;
    }
    return {
      version: 1,
      savedAtMs: parsed.savedAtMs,
      engagements: Array.isArray(parsed.engagements) ? parsed.engagements : [],
      adminNotifications: Array.isArray(parsed.adminNotifications) ? parsed.adminNotifications : [],
    };
  } catch {
    return null;
  }
}

export function saveCommunityCache(data: {
  engagements: ClipEngagementItem[];
  adminNotifications: AppNotificationItem[];
  savedAtMs?: number;
}): void {
  const snapshot: CommunityCacheSnapshot = {
    version: 1,
    savedAtMs: data.savedAtMs ?? Date.now(),
    engagements: data.engagements.slice(0, 800),
    adminNotifications: data.adminNotifications.slice(0, 100),
  };
  safeWriteJson(COMMUNITY_CACHE_KEY, snapshot);
}
