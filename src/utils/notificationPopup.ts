import { AppNotificationItem } from '../types';
import { ClipSlugInput, getClipPath } from './clipSlug';

export const DISMISSED_POPUPS_STORAGE_KEY = 'acervo_queer_dismissed_popups_v1';
export const MAX_DISMISSED_POPUPS = 200;
export const POPUP_CATALOG_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;
export const POPUP_ADMIN_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

function getSafeStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readDismissedPopupIds(storage?: StorageLike): string[] {
  const store = getSafeStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(DISMISSED_POPUPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .slice(0, MAX_DISMISSED_POPUPS);
  } catch {
    return [];
  }
}

export function saveDismissedPopupId(id: string, storage?: StorageLike): string[] {
  const cleanId = id.trim();
  const current = readDismissedPopupIds(storage);
  if (!cleanId) return current;
  const next = [cleanId, ...current.filter((item) => item !== cleanId)].slice(
    0,
    MAX_DISMISSED_POPUPS
  );
  const store = getSafeStorage(storage);
  if (store) {
    try {
      store.setItem(DISMISSED_POPUPS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota or private-mode errors
    }
  }
  return next;
}

export function shouldSuppressPopupOnRoute(pathname: string): boolean {
  const normalized = pathname.trim().toLowerCase();
  return (
    normalized === '/admin' ||
    normalized.startsWith('/admin/') ||
    normalized === '/notificacoes' ||
    normalized.startsWith('/notificacoes/')
  );
}

export function getNotificationTargetHref(
  item: AppNotificationItem,
  clips?: ClipSlugInput[]
): string {
  const customHref = item.href?.trim();
  const isLegacyClipHref = Boolean(customHref && /^\/trecho\/[^/?#]+/.test(customHref));

  if (customHref && customHref.startsWith('/') && !customHref.startsWith('//') && !isLegacyClipHref) {
    return customHref;
  }
  if (item.clipId?.trim()) {
    return getClipPath(item.clipId.trim(), clips);
  }
  if (isLegacyClipHref && customHref) {
    const legacyId = customHref.replace(/^\/trecho\//, '').split(/[?#]/)[0];
    return getClipPath(legacyId, clips);
  }
  return '/novidades';
}

export function selectNextPopupNotification(
  visibleNotifications: AppNotificationItem[],
  readIds: string[],
  dismissedIds: string[],
  now = Date.now()
): AppNotificationItem | null {
  if (visibleNotifications.length === 0) return null;

  const readSet = new Set(readIds);
  const dismissedSet = new Set(dismissedIds);

  const candidates = visibleNotifications.filter((item) => {
    if (readSet.has(item.id) || dismissedSet.has(item.id)) return false;
    const ageMs = now - item.createdAtMs;
    if (ageMs < -60_000) return false;
    const maxAge = item.source === 'admin' ? POPUP_ADMIN_MAX_AGE_MS : POPUP_CATALOG_MAX_AGE_MS;
    return ageMs <= maxAge;
  });

  if (candidates.length === 0) return null;

  const adminFirst = [...candidates].sort((a, b) => {
    const aPriority = a.source === 'admin' ? 1 : 0;
    const bPriority = b.source === 'admin' ? 1 : 0;
    if (aPriority !== bPriority) return bPriority - aPriority;
    return b.createdAtMs - a.createdAtMs;
  });

  return adminFirst[0];
}
