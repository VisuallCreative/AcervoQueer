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
import { shouldFallbackToRedirect } from '../utils/authErrors';
import {
  isCacheFresh,
  loadCatalogCache,
  saveCatalogCache,
} from '../utils/catalogCache';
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
  const [error, setError] = useState<string | null>(null);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [watchHistory, setWatchHistory] = useState<WatchHistoryEntry[]>(() => loadWatchHistory());

  const fetchAndCacheCatalog = useCallback(async (showSpinnerIfEmpty: boolean) => {
    if (showSpinnerIfEmpty) {
      setLoading(true);
    }
    setError(null);
    const recPromise = fetchRecommendations();
    const settingsPromise = fetchSiteSettings();

    let nextClips: ClipItem[] | null = null;
    let nextCategories: CategoryItem[] | null = null;

    try {
      const [loadedClips, loadedCategories] = await Promise.all([
        fetchClips(),
        fetchCategories(),
      ]);
      nextClips = loadedClips.filter((c) => !c.isDemo);
      const hasRealCategories = loadedCategories.length > 0;
      nextCategories = hasRealCategories ? loadedCategories : DEFAULT_CATEGORIES;

      setClips(nextClips);
      setCategories(nextCategories);
      setIsUsingDefaultCategories(!hasRealCategories);

      // Salva imediatamente os dados principais no cache
      saveCatalogCache({
        clips: nextClips,
        categories: hasRealCategories ? loadedCategories : [],
        recommendations: initialCacheRef.current?.recommendations ?? [],
        settings: initialCacheRef.current?.settings ?? null,
      });
    } catch (err) {
      console.error('Failed to refresh catalog:', err);
      if (showSpinnerIfEmpty) {
        setError('Não foi possível carregar o acervo no momento.');
      }
    } finally {
      setLoading(false);
    }

    Promise.all([recPromise, settingsPromise])
      .then(([loadedRecs, loadedSettings]) => {
        const cleanRecs = loadedRecs.filter((r) => !r.isDemo);
        setRecommendations(cleanRecs);
        setSettings(loadedSettings);
        if (nextClips !== null) {
          saveCatalogCache({
            clips: nextClips,
            categories:
              nextCategories && nextCategories !== DEFAULT_CATEGORIES ? nextCategories : [],
            recommendations: cleanRecs,
            settings: loadedSettings,
          });
        }
      })
      .catch(() => {
        // Non-blocking secondary catalog metadata
      });
  }, []);

  const refreshCatalog = useCallback(async () => {
    await fetchAndCacheCatalog(clips.length === 0);
  }, [fetchAndCacheCatalog, clips.length]);

  useEffect(() => {
    if (import.meta.env.DEV) {
      testConnection();
    }
    const cached = initialCacheRef.current;
    if (
      cached &&
      cached.clips.length > 0 &&
      !cached.postersStripped &&
      isCacheFresh(cached.savedAtMs)
    ) {
      return;
    }
    fetchAndCacheCatalog(!cached || cached.clips.length === 0);
  }, [fetchAndCacheCatalog]);

  useEffect(() => {
    getRedirectResult(auth).catch((err) => {
      console.error('Google redirect sign-in error:', err);
    });
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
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
