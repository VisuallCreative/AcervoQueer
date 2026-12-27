import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchClipEngagements,
  fetchNotifications,
  fetchUserLibrary,
  saveUserLibrary,
  upsertClipEngagement,
} from '../services/catalogService';
import {
  AppNotificationItem,
  ClipEngagementItem,
  CommunityStatSummary,
  NotificationKind,
  UserLibraryState,
} from '../types';
import { buildCommunityStatsMap } from '../utils/communityRanking';
import {
  COMMUNITY_FRESH_TTL_MS,
  isCacheFresh,
  loadCommunityCache,
  saveCommunityCache,
} from '../utils/catalogCache';
import {
  buildNotificationsFeed,
  countUnreadNotifications,
  filterNotificationsByPrefs,
} from '../utils/notificationsFeed';
import {
  addSearchHistoryEntry,
  createListInLibrary,
  deleteListInLibrary,
  loadLocalLibrary,
  mergeLibraryStates,
  moveClipInCustomList,
  removeSearchHistoryEntry,
  renameListInLibrary,
  saveLocalLibrary,
  setRatingInLibrary,
  toggleClipInCustomList,
  toggleIdInList,
} from '../utils/userLibrary';
import { useCatalog } from './CatalogContext';

interface LibraryContextValue {
  library: UserLibraryState;
  engagements: ClipEngagementItem[];
  statsMap: Map<string, CommunityStatSummary>;
  adminNotifications: AppNotificationItem[];
  notificationsFeed: AppNotificationItem[];
  visibleNotifications: AppNotificationItem[];
  unreadCount: number;
  isFavorite: (clipId: string) => boolean;
  isWatchLater: (clipId: string) => boolean;
  isWatched: (clipId: string) => boolean;
  getUserRating: (clipId: string) => number | null;
  getClipStats: (clipId: string) => CommunityStatSummary | null;
  toggleFavorite: (clipId: string) => void;
  toggleWatchLater: (clipId: string) => void;
  toggleWatched: (clipId: string) => void;
  setRating: (clipId: string, rating: number | null) => void;
  createCustomList: (name: string, description?: string) => string | null;
  renameCustomList: (listId: string, name: string, description?: string) => void;
  deleteCustomList: (listId: string) => void;
  toggleInCustomList: (listId: string, clipId: string) => void;
  moveInCustomList: (listId: string, clipId: string, direction: 'up' | 'down') => void;
  addSearchQuery: (query: string) => void;
  removeSearchQuery: (query: string) => void;
  clearSearchHistory: () => void;
  markNotificationRead: (notifId: string, read: boolean) => void;
  markAllNotificationsRead: () => void;
  toggleNotificationPref: (kind: NotificationKind) => void;
  refreshCommunityData: () => Promise<void>;
}

const LibraryContext = createContext<LibraryContextValue | undefined>(undefined);

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const { user, clips } = useCatalog();
  const initialCommunityRef = useRef(loadCommunityCache());
  const [library, setLibrary] = useState<UserLibraryState>(() => loadLocalLibrary());
  const [engagements, setEngagements] = useState<ClipEngagementItem[]>(
    () => initialCommunityRef.current?.engagements ?? []
  );
  const [adminNotifications, setAdminNotifications] = useState<AppNotificationItem[]>(
    () => initialCommunityRef.current?.adminNotifications ?? []
  );
  const saveTimerRef = useRef<number | null>(null);
  const lastSyncedUidRef = useRef<string | null>(null);

  const refreshCommunityData = useCallback(async () => {
    try {
      const [loadedEngagements, loadedNotifications] = await Promise.all([
        fetchClipEngagements({ throwOnError: true }),
        fetchNotifications({ throwOnError: true }),
      ]);
      setEngagements(loadedEngagements);
      setAdminNotifications(loadedNotifications);
      saveCommunityCache({
        engagements: loadedEngagements,
        adminNotifications: loadedNotifications,
      });
    } catch {
      // Keep cached community state intact when quota or network fails
    }
  }, []);

  useEffect(() => {
    const cached = initialCommunityRef.current;
    if (cached && isCacheFresh(cached.savedAtMs, Date.now(), COMMUNITY_FRESH_TTL_MS)) {
      return;
    }
    void refreshCommunityData();
  }, [refreshCommunityData]);

  // Sync user library on sign-in
  useEffect(() => {
    const uid = user?.uid ?? null;
    if (!uid) {
      lastSyncedUidRef.current = null;
      return;
    }
    if (lastSyncedUidRef.current === uid) return;
    lastSyncedUidRef.current = uid;

    let cancelled = false;
    fetchUserLibrary(uid).then((remote) => {
      if (cancelled) return;
      if (remote) {
        setLibrary((local) => {
          const merged = mergeLibraryStates(local, remote);
          saveLocalLibrary(merged);
          return merged;
        });
      } else {
        const local = loadLocalLibrary();
        if (
          local.favorites.length > 0 ||
          local.watched.length > 0 ||
          local.watchLater.length > 0 ||
          local.customLists.length > 0 ||
          Object.keys(local.ratings).length > 0
        ) {
          saveUserLibrary(uid, local);
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [user]);

  const commitLibrary = useCallback(
    (updater: (prev: UserLibraryState) => UserLibraryState) => {
      setLibrary((prev) => {
        const next = updater(prev);
        saveLocalLibrary(next);
        if (user) {
          if (saveTimerRef.current !== null) {
            window.clearTimeout(saveTimerRef.current);
          }
          saveTimerRef.current = window.setTimeout(() => {
            saveUserLibrary(user.uid, next);
          }, 500);
        }
        return next;
      });
    },
    [user]
  );

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const syncEngagement = useCallback(
    (clipId: string, nextState: UserLibraryState) => {
      if (!user) return;
      const favorite = nextState.favorites.includes(clipId);
      const watched = nextState.watched.includes(clipId);
      const rating = typeof nextState.ratings[clipId] === 'number' ? nextState.ratings[clipId] : null;
      const engagementId = `${clipId}_${user.uid}`;
      const now = Date.now();

      setEngagements((prev) => {
        const filtered = prev.filter((item) => item.id !== engagementId);
        if (!favorite && !watched && rating === null) return filtered;
        return [
          {
            id: engagementId,
            clipId,
            uid: user.uid,
            favorite,
            watched,
            rating,
            updatedAtMs: now,
          },
          ...filtered,
        ];
      });

      upsertClipEngagement(user.uid, clipId, { favorite, watched, rating });
    },
    [user]
  );

  const toggleFavorite = useCallback(
    (clipId: string) => {
      commitLibrary((prev) => {
        const next: UserLibraryState = {
          ...prev,
          favorites: toggleIdInList(prev.favorites, clipId),
          updatedAtMs: Date.now(),
        };
        syncEngagement(clipId, next);
        return next;
      });
    },
    [commitLibrary, syncEngagement]
  );

  const toggleWatchLater = useCallback(
    (clipId: string) => {
      commitLibrary((prev) => ({
        ...prev,
        watchLater: toggleIdInList(prev.watchLater, clipId),
        updatedAtMs: Date.now(),
      }));
    },
    [commitLibrary]
  );

  const toggleWatched = useCallback(
    (clipId: string) => {
      commitLibrary((prev) => {
        const next: UserLibraryState = {
          ...prev,
          watched: toggleIdInList(prev.watched, clipId),
          updatedAtMs: Date.now(),
        };
        syncEngagement(clipId, next);
        return next;
      });
    },
    [commitLibrary, syncEngagement]
  );

  const setRating = useCallback(
    (clipId: string, rating: number | null) => {
      commitLibrary((prev) => {
        const next = setRatingInLibrary(prev, clipId, rating, Date.now());
        syncEngagement(clipId, next);
        return next;
      });
    },
    [commitLibrary, syncEngagement]
  );

  const createCustomList = useCallback(
    (name: string, description = ''): string | null => {
      let createdId: string | null = null;
      commitLibrary((prev) => {
        const res = createListInLibrary(prev, name, description, Date.now());
        createdId = res.createdId;
        return res.state;
      });
      return createdId;
    },
    [commitLibrary]
  );

  const renameCustomList = useCallback(
    (listId: string, name: string, description?: string) => {
      commitLibrary((prev) => renameListInLibrary(prev, listId, name, description, Date.now()));
    },
    [commitLibrary]
  );

  const deleteCustomList = useCallback(
    (listId: string) => {
      commitLibrary((prev) => deleteListInLibrary(prev, listId, Date.now()));
    },
    [commitLibrary]
  );

  const toggleInCustomList = useCallback(
    (listId: string, clipId: string) => {
      commitLibrary((prev) => toggleClipInCustomList(prev, listId, clipId, Date.now()));
    },
    [commitLibrary]
  );

  const moveInCustomList = useCallback(
    (listId: string, clipId: string, direction: 'up' | 'down') => {
      commitLibrary((prev) => moveClipInCustomList(prev, listId, clipId, direction, Date.now()));
    },
    [commitLibrary]
  );

  const addSearchQuery = useCallback(
    (query: string) => {
      if (query.trim().length < 2) return;
      commitLibrary((prev) => ({
        ...prev,
        searchHistory: addSearchHistoryEntry(prev.searchHistory, query, Date.now()),
        updatedAtMs: Date.now(),
      }));
    },
    [commitLibrary]
  );

  const removeSearchQuery = useCallback(
    (query: string) => {
      commitLibrary((prev) => ({
        ...prev,
        searchHistory: removeSearchHistoryEntry(prev.searchHistory, query),
        updatedAtMs: Date.now(),
      }));
    },
    [commitLibrary]
  );

  const clearSearchHistory = useCallback(() => {
    commitLibrary((prev) => ({
      ...prev,
      searchHistory: [],
      updatedAtMs: Date.now(),
    }));
  }, [commitLibrary]);

  const notificationsFeed = useMemo(
    () => buildNotificationsFeed(adminNotifications, clips),
    [adminNotifications, clips]
  );

  const visibleNotifications = useMemo(
    () => filterNotificationsByPrefs(notificationsFeed, library.notificationPrefs),
    [notificationsFeed, library.notificationPrefs]
  );

  const unreadCount = useMemo(
    () => countUnreadNotifications(notificationsFeed, library.readNotificationIds, library.notificationPrefs),
    [notificationsFeed, library.readNotificationIds, library.notificationPrefs]
  );

  const markNotificationRead = useCallback(
    (notifId: string, read: boolean) => {
      commitLibrary((prev) => {
        const current = new Set(prev.readNotificationIds);
        if (read) current.add(notifId);
        else current.delete(notifId);
        return {
          ...prev,
          readNotificationIds: Array.from(current).slice(0, 250),
          updatedAtMs: Date.now(),
        };
      });
    },
    [commitLibrary]
  );

  const markAllNotificationsRead = useCallback(() => {
    const allIds = notificationsFeed.map((n) => n.id);
    commitLibrary((prev) => ({
      ...prev,
      readNotificationIds: Array.from(new Set([...allIds, ...prev.readNotificationIds])).slice(0, 250),
      updatedAtMs: Date.now(),
    }));
  }, [commitLibrary, notificationsFeed]);

  const toggleNotificationPref = useCallback(
    (kind: NotificationKind) => {
      commitLibrary((prev) => ({
        ...prev,
        notificationPrefs: {
          ...prev.notificationPrefs,
          [kind]: !prev.notificationPrefs[kind],
        },
        updatedAtMs: Date.now(),
      }));
    },
    [commitLibrary]
  );

  const statsMap = useMemo(
    () => buildCommunityStatsMap(engagements, library, user?.uid ?? null),
    [engagements, library, user?.uid]
  );

  const isFavorite = useCallback(
    (clipId: string) => library.favorites.includes(clipId),
    [library.favorites]
  );

  const isWatchLater = useCallback(
    (clipId: string) => library.watchLater.includes(clipId),
    [library.watchLater]
  );

  const isWatched = useCallback(
    (clipId: string) => library.watched.includes(clipId),
    [library.watched]
  );

  const getUserRating = useCallback(
    (clipId: string) =>
      typeof library.ratings[clipId] === 'number' ? library.ratings[clipId] : null,
    [library.ratings]
  );

  const getClipStats = useCallback(
    (clipId: string) => statsMap.get(clipId) ?? null,
    [statsMap]
  );

  return (
    <LibraryContext.Provider
      value={{
        library,
        engagements,
        statsMap,
        adminNotifications,
        notificationsFeed,
        visibleNotifications,
        unreadCount,
        isFavorite,
        isWatchLater,
        isWatched,
        getUserRating,
        getClipStats,
        toggleFavorite,
        toggleWatchLater,
        toggleWatched,
        setRating,
        createCustomList,
        renameCustomList,
        deleteCustomList,
        toggleInCustomList,
        moveInCustomList,
        addSearchQuery,
        removeSearchQuery,
        clearSearchHistory,
        markNotificationRead,
        markAllNotificationsRead,
        toggleNotificationPref,
        refreshCommunityData,
      }}
    >
      {children}
    </LibraryContext.Provider>
  );
}

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) {
    throw new Error('useLibrary deve ser usado dentro de LibraryProvider');
  }
  return ctx;
}
