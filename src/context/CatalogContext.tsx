import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { DEFAULT_CATEGORIES, DEFAULT_SITE_SETTINGS } from '../data/demoData';
import {
  auth,
  db,
  googleProvider,
  isBootstrappedAdminEmail,
  testConnection,
} from '../lib/firebase';
import {
  clearUserWatchHistory,
  deleteUserWatchProgress,
  fetchCategories,
  fetchClips,
  fetchRecommendations,
  fetchSiteSettings,
  fetchUserWatchHistory,
  saveUserWatchProgress,
} from '../services/catalogService';
import { CategoryItem, ClipItem, RecommendationItem, SiteSettings } from '../types';
import { formatAuthErrorMessage, shouldFallbackToRedirect } from '../utils/authErrors';
import {
  isCacheFresh,
  loadCatalogCache,
  saveCatalogCache,
} from '../utils/catalogCache';
import {
  extractPosterEntries,
  loadAllCachedPosters,
  mergeCachedPosters,
  saveCachedPosters,
  shouldSkipFirestoreFetch,
} from '../utils/posterCache';
import { resolveOriginalTitle } from '../utils/originalTitles';
import {
  addWatchEntry,
  clearWatchHistory as clearLocalWatchHistory,
  loadWatchHistory,
  MAX_WATCH_HISTORY,
  mergeWatchHistories,
  removeWatchEntry,
  saveLocalWatchHistory,
  WatchHistoryEntry,
} from '../utils/watchHistory';

interface CatalogContextValue {
  clips: ClipItem[];
  recommendations: RecommendationItem[];
  categories: CategoryItem[];
  settings: SiteSettings;
  isUsingDefaultCategories: boolean;
  loading: boolean;
  error: string | null;
  authReady: boolean;
  authRedirectError: string | null;
  user: User | null;
  isAdmin: boolean;
  watchHistory: WatchHistoryEntry[];
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  refreshCatalog: () => Promise<void>;
  getCategoryName: (slug: string) => string;
  recordProgress: (
    clipId: string,
    progress?: { stoppedAtSec?: number; durationSec?: number }
  ) => void;
  removeHistoryItem: (clipId: string) => void;
  clearHistory: () => void;
}

const CatalogContext = createContext<CatalogContextValue | undefined>(undefined);

export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const initialCacheRef = useRef(loadCatalogCache());
  const initialCache = initialCacheRef.current;

  const [clips, setClips] = useState<ClipItem[]>(() =>
    (initialCache?.clips ?? []).map((clip) => ({
      ...clip,
      originalTitle: resolveOriginalTitle(clip),
    }))
  );
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>(
    () => initialCache?.recommendations ?? []
  );
  const [categories, setCategories] = useState<CategoryItem[]>(() =>
    initialCache && initialCache.categories.length > 0
      ? initialCache.categories
      : DEFAULT_CATEGORIES
  );
  const [settings, setSettings] = useState<SiteSettings>(
    () => initialCache?.settings ?? DEFAULT_SITE_SETTINGS
  );
  const [isUsingDefaultCategories, setIsUsingDefaultCategories] = useState(
    () => !(initialCache && initialCache.categories.length > 0)
  );
  const [loading, setLoading] = useState(() => !initialCache || initialCache.clips.length === 0);
  const [authRedirectError, setAuthRedirectError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [watchHistory, setWatchHistory] = useState<WatchHistoryEntry[]>(() => loadWatchHistory());

  const latestRecsRef = useRef<RecommendationItem[]>(initialCache?.recommendations ?? []);
  const latestSettingsRef = useRef<SiteSettings | null>(initialCache?.settings ?? null);
  const hasFreshClipsRef = useRef(false);
  const hasFreshRecsRef = useRef(false);
  const inFlightCatalogRef = useRef<Promise<void> | null>(null);

  const fetchAndCacheCatalog = useCallback((showSpinnerIfEmpty: boolean): Promise<void> => {
    if (inFlightCatalogRef.current) {
      return inFlightCatalogRef.current;
    }

    const run = (async () => {
      if (showSpinnerIfEmpty) {
        setLoading(true);
      }
      setError(null);
      const recPromise = fetchRecommendations({ throwOnError: true });
      const settingsPromise = fetchSiteSettings({ throwOnError: true });

      let nextClips: ClipItem[] | null = null;
      let nextCategories: CategoryItem[] | null = null;

      try {
        const [loadedClips, loadedCategories] = await Promise.all([
          fetchClips({ throwOnError: true }),
          fetchCategories({ throwOnError: true }),
        ]);
        nextClips = loadedClips.filter((c) => !c.isDemo);
        const hasRealCategories = loadedCategories.length > 0;
        nextCategories = hasRealCategories ? loadedCategories : DEFAULT_CATEGORIES;
        hasFreshClipsRef.current = true;

        setClips(nextClips);
        setCategories(nextCategories);
        setIsUsingDefaultCategories(!hasRealCategories);

        // Salva metadados leves no localStorage e capas em IndexedDB persistente
        saveCatalogCache({
          clips: nextClips,
          categories: hasRealCategories ? loadedCategories : [],
          recommendations: latestRecsRef.current,
          settings: latestSettingsRef.current,
        });
        void saveCachedPosters(extractPosterEntries('clip', nextClips), 'clip');
      } catch (err) {
        console.error('Failed to refresh catalog:', err);
        if (showSpinnerIfEmpty) {
          setError('Não foi possível carregar o acervo no momento.');
        }
      } finally {
        setLoading(false);
      }

      try {
        const [loadedRecs, loadedSettings] = await Promise.all([recPromise, settingsPromise]);
        const cleanRecs = loadedRecs.filter((r) => !r.isDemo);
        hasFreshRecsRef.current = true;
        latestRecsRef.current = cleanRecs;
        latestSettingsRef.current = loadedSettings;
        setRecommendations(cleanRecs);
        setSettings(loadedSettings);
        void saveCachedPosters(extractPosterEntries('rec', cleanRecs), 'rec');
        if (nextClips !== null) {
          saveCatalogCache({
            clips: nextClips,
            categories:
              nextCategories && nextCategories !== DEFAULT_CATEGORIES ? nextCategories : [],
            recommendations: cleanRecs,
            settings: loadedSettings,
          });
        }
      } catch {
        // Non-blocking secondary catalog metadata: keep cached recommendations/settings intact
      }
    })();

    inFlightCatalogRef.current = run;
    void run.finally(() => {
      if (inFlightCatalogRef.current === run) {
        inFlightCatalogRef.current = null;
      }
    });
    return run;
  }, []);

  const refreshCatalog = useCallback(async () => {
    await fetchAndCacheCatalog(clips.length === 0);
  }, [fetchAndCacheCatalog, clips.length]);

  useEffect(() => {
    if (import.meta.env.DEV) {
      testConnection();
    }
    let cancelled = false;
    const cached = initialCacheRef.current;

    if (!cached || cached.clips.length === 0) {
      void fetchAndCacheCatalog(true);
      return () => {
        cancelled = true;
      };
    }

    const cachedFresh = isCacheFresh(cached.savedAtMs);
    if (!cached.postersStripped && cachedFresh) {
      return () => {
        cancelled = true;
      };
    }

    void (async () => {
      const posterMap = await loadAllCachedPosters();
      if (cancelled) return;

      if (posterMap.size > 0) {
        if (!hasFreshClipsRef.current) {
          setClips((prev) => {
            const merged = mergeCachedPosters('clip', prev, posterMap);
            return merged.changed ? merged.items : prev;
          });
        }
        if (!hasFreshRecsRef.current) {
          setRecommendations((prev) => {
            const merged = mergeCachedPosters('rec', prev, posterMap);
            if (merged.changed) {
              latestRecsRef.current = merged.items;
              return merged.items;
            }
            return prev;
          });
        }
      }

      if (
        shouldSkipFirestoreFetch({
          cachedFresh,
          postersStripped: Boolean(cached.postersStripped),
          strippedKeys: cached.strippedPosterKeys ?? [],
          posterMap,
        })
      ) {
        return;
      }

      // Avoid repeated full catalog refetches in one session when IndexedDB is unavailable/cleared.
      if (cachedFresh) {
        try {
          if (window.sessionStorage.getItem('acervo_poster_refetch_v1') === '1') {
            return;
          }
          window.sessionStorage.setItem('acervo_poster_refetch_v1', '1');
        } catch {
          return;
        }
      }

      void fetchAndCacheCatalog(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [fetchAndCacheCatalog]);

  useEffect(() => {
    getRedirectResult(auth).catch((err) => {
      console.error('Google redirect sign-in error:', err);
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      setAuthRedirectError(formatAuthErrorMessage(err, host));
    });
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        setAuthRedirectError(null);
      }
      if (!nextUser) {
        setIsAdmin(false);
        setWatchHistory(loadWatchHistory());
        setAuthReady(true);
        return;
      }

      // Check admin status
      let adminStatus = false;
      if (nextUser.emailVerified && isBootstrappedAdminEmail(nextUser.email)) {
        adminStatus = true;
      } else {
        try {
          const adminDoc = await getDoc(doc(db, 'admins', nextUser.uid));
          adminStatus = adminDoc.exists();
        } catch {
          adminStatus = false;
        }
      }
      setIsAdmin(adminStatus);

      // Sync & merge personal watch history with Firestore
      try {
        const local = loadWatchHistory();
        const remote = await fetchUserWatchHistory(nextUser.uid);
        const merged = mergeWatchHistories(local, remote);
        setWatchHistory(merged);
        saveLocalWatchHistory(merged);
        // Push local-only or newer entries back to cloud quietly
        const remoteMap = new Map(remote.map((r) => [r.clipId, r]));
        for (const item of merged.slice(0, 6)) {
          const r = remoteMap.get(item.clipId);
          if (!r || item.watchedAt > r.watchedAt || (item.stoppedAtSec && !r.stoppedAtSec)) {
            saveUserWatchProgress(nextUser.uid, item);
          }
        }
      } catch {
        setWatchHistory(loadWatchHistory());
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  const recordProgress = useCallback(
    (clipId: string, progress?: { stoppedAtSec?: number; durationSec?: number }) => {
      setWatchHistory((prev) => {
        const updated = addWatchEntry(prev, clipId, Date.now(), MAX_WATCH_HISTORY, progress);
        saveLocalWatchHistory(updated);
        const latest = updated.find((e) => e.clipId === clipId);
        if (user && latest) {
          saveUserWatchProgress(user.uid, latest);
        }
        return updated;
      });
    },
    [user]
  );

  const removeHistoryItem = useCallback(
    (clipId: string) => {
      setWatchHistory((prev) => {
        const updated = removeWatchEntry(prev, clipId);
        saveLocalWatchHistory(updated);
        return updated;
      });
      if (user) {
        deleteUserWatchProgress(user.uid, clipId);
      }
    },
    [user]
  );

  const clearHistory = useCallback(() => {
    setWatchHistory([]);
    clearLocalWatchHistory();
    if (user) {
      clearUserWatchHistory(user.uid);
    }
  }, [user]);

  const signInWithGoogle = useCallback(async () => {
    setAuthRedirectError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
      if (shouldFallbackToRedirect(err, isInIframe)) {
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      console.error('Google sign-in error:', err);
      throw err;
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  const getCategoryName = useCallback(
    (slug: string) => {
      const match = categories.find((cat) => cat.slug === slug || cat.id === slug);
      return match ? match.name : slug;
    },
    [categories]
  );

  return (
    <CatalogContext.Provider
      value={{
        clips,
        recommendations,
        categories,
        settings,
        isUsingDefaultCategories,
        loading,
        error,
        authReady,
        authRedirectError,
        user,
        isAdmin,
        watchHistory,
        signInWithGoogle,
        signOutUser,
        refreshCatalog,
        getCategoryName,
        recordProgress,
        removeHistoryItem,
        clearHistory,
      }}
    >
      {children}
    </CatalogContext.Provider>
  );
}

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext);
  if (!ctx) {
    throw new Error('useCatalog deve ser usado dentro de CatalogProvider');
  }
  return ctx;
}
