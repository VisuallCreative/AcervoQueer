import {
  CustomList,
  NotificationKind,
  NotificationPrefs,
  SearchHistoryEntry,
  UserLibraryState,
} from '../types';

export const LIBRARY_STORAGE_KEY = 'acervo_queer_library_v1';
export const MAX_CUSTOM_LISTS = 20;
export const MAX_LIST_ITEMS = 120;
export const MAX_SEARCH_HISTORY = 25;
export const MAX_SAVED_IDS = 300;
export const MAX_READ_NOTIFICATIONS = 250;

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  new_title: true,
  release: true,
  update: true,
  announcement: true,
  editorial: true,
};

export function createEmptyLibraryState(): UserLibraryState {
  return {
    favorites: [],
    watchLater: [],
    watched: [],
    ratings: {},
    customLists: [],
    searchHistory: [],
    readNotificationIds: [],
    notificationPrefs: { ...DEFAULT_NOTIFICATION_PREFS },
    updatedAtMs: 0,
  };
}

function uniqueIds(list: unknown, max: number): string[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of list) {
    if (typeof item !== 'string') continue;
    const clean = item.trim().slice(0, 128);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
    if (result.length >= max) break;
  }
  return result;
}

function sanitizeRatings(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, number> = {};
  const entries = Object.entries(raw as Record<string, unknown>).slice(0, MAX_SAVED_IDS);
  for (const [key, value] of entries) {
    if (typeof value !== 'number' || !Number.isFinite(value)) continue;
    const cleanKey = key.trim().slice(0, 128);
    if (!cleanKey) continue;
    result[cleanKey] = Math.max(0, Math.min(10, Math.round(value)));
  }
  return result;
}

function sanitizeCustomLists(raw: unknown): CustomList[] {
  if (!Array.isArray(raw)) return [];
  const lists: CustomList[] = [];
  const seenIds = new Set<string>();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 64) : '';
    const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 80) : '';
    if (!id || !name || seenIds.has(id)) continue;
    seenIds.add(id);
    lists.push({
      id,
      name,
      description: typeof obj.description === 'string' ? obj.description.trim().slice(0, 240) : '',
      clipIds: uniqueIds(obj.clipIds, MAX_LIST_ITEMS),
      createdAtMs: typeof obj.createdAtMs === 'number' && Number.isFinite(obj.createdAtMs) ? obj.createdAtMs : Date.now(),
      updatedAtMs: typeof obj.updatedAtMs === 'number' && Number.isFinite(obj.updatedAtMs) ? obj.updatedAtMs : Date.now(),
    });
    if (lists.length >= MAX_CUSTOM_LISTS) break;
  }
  return lists;
}

function sanitizeSearchHistory(raw: unknown): SearchHistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: SearchHistoryEntry[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const query = typeof obj.query === 'string' ? obj.query.trim().slice(0, 120) : '';
    const key = query.toLowerCase();
    if (!query || seen.has(key)) continue;
    seen.add(key);
    result.push({
      query,
      searchedAt:
        typeof obj.searchedAt === 'number' && Number.isFinite(obj.searchedAt)
          ? obj.searchedAt
          : Date.now(),
    });
    if (result.length >= MAX_SEARCH_HISTORY) break;
  }
  return result.sort((a, b) => b.searchedAt - a.searchedAt);
}

function sanitizeNotificationPrefs(raw: unknown): NotificationPrefs {
  const base = { ...DEFAULT_NOTIFICATION_PREFS };
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  for (const key of Object.keys(base) as NotificationKind[]) {
    if (typeof obj[key] === 'boolean') {
      base[key] = obj[key] as boolean;
    }
  }
  return base;
}

export function sanitizeLibraryState(raw: unknown): UserLibraryState {
  if (!raw || typeof raw !== 'object') return createEmptyLibraryState();
  const obj = raw as Record<string, unknown>;
  return {
    favorites: uniqueIds(obj.favorites, MAX_SAVED_IDS),
    watchLater: uniqueIds(obj.watchLater, MAX_SAVED_IDS),
    watched: uniqueIds(obj.watched, MAX_SAVED_IDS),
    ratings: sanitizeRatings(obj.ratings),
    customLists: sanitizeCustomLists(obj.customLists),
    searchHistory: sanitizeSearchHistory(obj.searchHistory),
    readNotificationIds: uniqueIds(obj.readNotificationIds, MAX_READ_NOTIFICATIONS),
    notificationPrefs: sanitizeNotificationPrefs(obj.notificationPrefs),
    updatedAtMs:
      typeof obj.updatedAtMs === 'number' && Number.isFinite(obj.updatedAtMs) ? obj.updatedAtMs : 0,
  };
}

export function loadLocalLibrary(): UserLibraryState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return createEmptyLibraryState();
    const raw = window.localStorage.getItem(LIBRARY_STORAGE_KEY);
    if (!raw) return createEmptyLibraryState();
    return sanitizeLibraryState(JSON.parse(raw));
  } catch {
    return createEmptyLibraryState();
  }
}

export function saveLocalLibrary(state: UserLibraryState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function toggleIdInList(list: string[], id: string, max = MAX_SAVED_IDS): string[] {
  const clean = id.trim();
  if (!clean) return list;
  if (list.includes(clean)) {
    return list.filter((item) => item !== clean);
  }
  return [clean, ...list].slice(0, max);
}

export function setRatingInLibrary(
  state: UserLibraryState,
  clipId: string,
  rating: number | null,
  now = Date.now()
): UserLibraryState {
  const cleanId = clipId.trim();
  if (!cleanId) return state;
  const nextRatings = { ...state.ratings };
  if (rating === null || !Number.isFinite(rating)) {
    delete nextRatings[cleanId];
  } else {
    nextRatings[cleanId] = Math.max(0, Math.min(10, Math.round(rating)));
  }
  return { ...state, ratings: nextRatings, updatedAtMs: now };
}

export function createListInLibrary(
  state: UserLibraryState,
  name: string,
  description = '',
  now = Date.now()
): { state: UserLibraryState; createdId: string | null } {
  const cleanName = name.trim().slice(0, 80);
  if (!cleanName || state.customLists.length >= MAX_CUSTOM_LISTS) {
    return { state, createdId: null };
  }
  const id = `list-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const newList: CustomList = {
    id,
    name: cleanName,
    description: description.trim().slice(0, 240),
    clipIds: [],
    createdAtMs: now,
    updatedAtMs: now,
  };
  return {
    state: {
      ...state,
      customLists: [newList, ...state.customLists],
      updatedAtMs: now,
    },
    createdId: id,
  };
}

export function renameListInLibrary(
  state: UserLibraryState,
  listId: string,
  name: string,
  description?: string,
  now = Date.now()
): UserLibraryState {
  const cleanName = name.trim().slice(0, 80);
  if (!cleanName) return state;
  return {
    ...state,
    customLists: state.customLists.map((list) =>
      list.id === listId
        ? {
            ...list,
            name: cleanName,
            description: description !== undefined ? description.trim().slice(0, 240) : list.description,
            updatedAtMs: now,
          }
        : list
    ),
    updatedAtMs: now,
  };
}

export function deleteListInLibrary(
  state: UserLibraryState,
  listId: string,
  now = Date.now()
): UserLibraryState {
  return {
    ...state,
    customLists: state.customLists.filter((list) => list.id !== listId),
    updatedAtMs: now,
  };
}

export function toggleClipInCustomList(
  state: UserLibraryState,
  listId: string,
  clipId: string,
  now = Date.now()
): UserLibraryState {
  return {
    ...state,
    customLists: state.customLists.map((list) => {
      if (list.id !== listId) return list;
      const exists = list.clipIds.includes(clipId);
      const clipIds = exists
        ? list.clipIds.filter((id) => id !== clipId)
        : [clipId, ...list.clipIds].slice(0, MAX_LIST_ITEMS);
      return { ...list, clipIds, updatedAtMs: now };
    }),
    updatedAtMs: now,
  };
}

export function moveClipInCustomList(
  state: UserLibraryState,
  listId: string,
  clipId: string,
  direction: 'up' | 'down',
  now = Date.now()
): UserLibraryState {
  return {
    ...state,
    customLists: state.customLists.map((list) => {
      if (list.id !== listId) return list;
      const idx = list.clipIds.indexOf(clipId);
      if (idx === -1) return list;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= list.clipIds.length) return list;
      const copy = [...list.clipIds];
      const [item] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, item);
      return { ...list, clipIds: copy, updatedAtMs: now };
    }),
    updatedAtMs: now,
  };
}

export function addSearchHistoryEntry(
  history: SearchHistoryEntry[],
  query: string,
  now = Date.now()
): SearchHistoryEntry[] {
  const clean = query.trim().slice(0, 120);
  if (clean.length < 2) return history;
  const key = clean.toLowerCase();
  const filtered = history.filter((entry) => entry.query.toLowerCase() !== key);
  return [{ query: clean, searchedAt: now }, ...filtered].slice(0, MAX_SEARCH_HISTORY);
}

export function removeSearchHistoryEntry(
  history: SearchHistoryEntry[],
  query: string
): SearchHistoryEntry[] {
  const key = query.trim().toLowerCase();
  return history.filter((entry) => entry.query.toLowerCase() !== key);
}

export function mergeLibraryStates(
  local: UserLibraryState,
  remote: UserLibraryState
): UserLibraryState {
  const preferRemote = remote.updatedAtMs > local.updatedAtMs;
  const mergeUnique = (a: string[], b: string[], max: number) =>
    uniqueIds([...a, ...b], max);

  const listMap = new Map<string, CustomList>();
  for (const list of [...local.customLists, ...remote.customLists]) {
    const existing = listMap.get(list.id);
    if (!existing || list.updatedAtMs >= existing.updatedAtMs) {
      listMap.set(list.id, list);
    }
  }

  const searchMap = new Map<string, SearchHistoryEntry>();
  for (const entry of [...local.searchHistory, ...remote.searchHistory]) {
    const key = entry.query.toLowerCase();
    const existing = searchMap.get(key);
    if (!existing || entry.searchedAt > existing.searchedAt) {
      searchMap.set(key, entry);
    }
  }

  const ratings = preferRemote
    ? { ...local.ratings, ...remote.ratings }
    : { ...remote.ratings, ...local.ratings };

  return {
    favorites: mergeUnique(
      preferRemote ? remote.favorites : local.favorites,
      preferRemote ? local.favorites : remote.favorites,
      MAX_SAVED_IDS
    ),
    watchLater: mergeUnique(
      preferRemote ? remote.watchLater : local.watchLater,
      preferRemote ? local.watchLater : remote.watchLater,
      MAX_SAVED_IDS
    ),
    watched: mergeUnique(
      preferRemote ? remote.watched : local.watched,
      preferRemote ? local.watched : remote.watched,
      MAX_SAVED_IDS
    ),
    ratings,
    customLists: Array.from(listMap.values())
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      .slice(0, MAX_CUSTOM_LISTS),
    searchHistory: Array.from(searchMap.values())
      .sort((a, b) => b.searchedAt - a.searchedAt)
      .slice(0, MAX_SEARCH_HISTORY),
    readNotificationIds: mergeUnique(
      local.readNotificationIds,
      remote.readNotificationIds,
      MAX_READ_NOTIFICATIONS
    ),
    notificationPrefs: preferRemote ? remote.notificationPrefs : local.notificationPrefs,
    updatedAtMs: Math.max(local.updatedAtMs, remote.updatedAtMs),
  };
}
