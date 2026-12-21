import {
  ClipEngagementItem,
  ClipItem,
  CommunityStatSummary,
  UserLibraryState,
} from '../types';

export type RankingTab =
  | 'most_favorited'
  | 'most_watched'
  | 'top_rated'
  | 'weekly_highlights'
  | 'monthly_popular';

export interface RankedClipEntry {
  rank: number;
  clip: ClipItem;
  stats: CommunityStatSummary;
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const MONTH_MS = 30 * 24 * 60 * 60 * 1000;

export function buildCommunityStatsMap(
  engagements: ClipEngagementItem[],
  localLibrary?: UserLibraryState,
  currentUid?: string | null,
  now = Date.now()
): Map<string, CommunityStatSummary> {
  const byClip = new Map<
    string,
    {
      favoritesCount: number;
      watchedCount: number;
      ratingSum: number;
      ratingCount: number;
      recentScore: number;
      hasCurrentUserDoc: boolean;
    }
  >();

  const ensure = (clipId: string) => {
    let bucket = byClip.get(clipId);
    if (!bucket) {
      bucket = {
        favoritesCount: 0,
        watchedCount: 0,
        ratingSum: 0,
        ratingCount: 0,
        recentScore: 0,
        hasCurrentUserDoc: false,
      };
      byClip.set(clipId, bucket);
    }
    return bucket;
  };

  for (const item of engagements) {
    if (!item.clipId) continue;
    const bucket = ensure(item.clipId);
    if (currentUid && item.uid === currentUid) {
      bucket.hasCurrentUserDoc = true;
    }
    if (item.favorite) bucket.favoritesCount += 1;
    if (item.watched) bucket.watchedCount += 1;
    if (typeof item.rating === 'number' && Number.isFinite(item.rating)) {
      bucket.ratingSum += Math.max(0, Math.min(10, item.rating));
      bucket.ratingCount += 1;
    }
    const ageMs = Math.max(0, now - item.updatedAtMs);
    const weight = ageMs <= WEEK_MS ? 3 : ageMs <= MONTH_MS ? 1.5 : 0.5;
    if (item.favorite) bucket.recentScore += 2 * weight;
    if (item.watched) bucket.recentScore += 1.5 * weight;
    if (typeof item.rating === 'number' && item.rating >= 7) bucket.recentScore += 1 * weight;
  }

  // Include current visitor's local library when not already represented in engagements
  if (localLibrary) {
    const localIds = new Set<string>([
      ...localLibrary.favorites,
      ...localLibrary.watched,
      ...Object.keys(localLibrary.ratings),
    ]);
    for (const clipId of localIds) {
      const bucket = ensure(clipId);
      if (bucket.hasCurrentUserDoc) continue;
      if (localLibrary.favorites.includes(clipId)) {
        bucket.favoritesCount += 1;
        bucket.recentScore += 2;
      }
      if (localLibrary.watched.includes(clipId)) {
        bucket.watchedCount += 1;
        bucket.recentScore += 1.5;
      }
      const rating = localLibrary.ratings[clipId];
      if (typeof rating === 'number' && Number.isFinite(rating)) {
        bucket.ratingSum += Math.max(0, Math.min(10, rating));
        bucket.ratingCount += 1;
        if (rating >= 7) bucket.recentScore += 1;
      }
    }
  }

  const result = new Map<string, CommunityStatSummary>();
  for (const [clipId, bucket] of byClip.entries()) {
    result.set(clipId, {
      clipId,
      favoritesCount: bucket.favoritesCount,
      watchedCount: bucket.watchedCount,
      ratingCount: bucket.ratingCount,
      averageRating:
        bucket.ratingCount > 0
          ? Math.round((bucket.ratingSum / bucket.ratingCount) * 10) / 10
          : null,
      recentScore: Math.round(bucket.recentScore * 10) / 10,
    });
  }
  return result;
}

function emptyStats(clipId: string): CommunityStatSummary {
  return {
    clipId,
    favoritesCount: 0,
    watchedCount: 0,
    ratingCount: 0,
    averageRating: null,
    recentScore: 0,
  };
}

export function computeCommunityRanking(
  clips: ClipItem[],
  statsMap: Map<string, CommunityStatSummary>,
  tab: RankingTab,
  limit = 12,
  now = Date.now()
): RankedClipEntry[] {
  const scored = clips
    .filter((clip) => !clip.isUpcoming)
    .map((clip) => ({
      clip,
      stats: statsMap.get(clip.id) ?? emptyStats(clip.id),
    }));

  const sorted = [...scored].sort((a, b) => {
    if (tab === 'most_favorited') {
      return (
        b.stats.favoritesCount - a.stats.favoritesCount ||
        (b.stats.averageRating ?? -1) - (a.stats.averageRating ?? -1) ||
        b.clip.createdAtMs - a.clip.createdAtMs
      );
    }
    if (tab === 'most_watched') {
      return (
        b.stats.watchedCount - a.stats.watchedCount ||
        b.stats.favoritesCount - a.stats.favoritesCount ||
        b.clip.createdAtMs - a.clip.createdAtMs
      );
    }
    if (tab === 'top_rated') {
      return (
        (b.stats.averageRating ?? -1) - (a.stats.averageRating ?? -1) ||
        b.stats.ratingCount - a.stats.ratingCount ||
        b.stats.favoritesCount - a.stats.favoritesCount ||
        b.clip.createdAtMs - a.clip.createdAtMs
      );
    }
    if (tab === 'weekly_highlights') {
      const aFeatured = a.clip.isFeatured ? 4 : 0;
      const bFeatured = b.clip.isFeatured ? 4 : 0;
      const aFresh = now - a.clip.createdAtMs <= WEEK_MS ? 3 : 0;
      const bFresh = now - b.clip.createdAtMs <= WEEK_MS ? 3 : 0;
      return (
        b.stats.recentScore + bFeatured + bFresh - (a.stats.recentScore + aFeatured + aFresh) ||
        b.clip.createdAtMs - a.clip.createdAtMs
      );
    }
    // monthly_popular
    const aMonth = now - a.clip.createdAtMs <= MONTH_MS ? 2 : 0;
    const bMonth = now - b.clip.createdAtMs <= MONTH_MS ? 2 : 0;
    const aPop = a.stats.favoritesCount * 2 + a.stats.watchedCount * 1.5 + a.stats.ratingCount + aMonth;
    const bPop = b.stats.favoritesCount * 2 + b.stats.watchedCount * 1.5 + b.stats.ratingCount + bMonth;
    return bPop - aPop || b.clip.createdAtMs - a.clip.createdAtMs;
  });

  // For strictly engagement-driven tabs, only show items that actually have that signal when any exist
  let filtered = sorted;
  if (tab === 'most_favorited' && sorted.some((s) => s.stats.favoritesCount > 0)) {
    filtered = sorted.filter((s) => s.stats.favoritesCount > 0);
  } else if (tab === 'most_watched' && sorted.some((s) => s.stats.watchedCount > 0)) {
    filtered = sorted.filter((s) => s.stats.watchedCount > 0);
  } else if (tab === 'top_rated' && sorted.some((s) => s.stats.averageRating !== null)) {
    filtered = sorted.filter((s) => s.stats.averageRating !== null);
  }

  return filtered.slice(0, limit).map((entry, idx) => ({
    rank: idx + 1,
    clip: entry.clip,
    stats: entry.stats,
  }));
}
