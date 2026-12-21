import {
  ClipItem,
  CommunityStatSummary,
  UserLibraryState,
} from '../types';
import { normalizeText } from './catalogFilters';

export interface PersonalizedShelves {
  fromFavorites: ClipItem[];
  fromPreferredGenres: ClipItem[];
  fromRatings: ClipItem[];
  similarToWatched: ClipItem[];
  hiddenGems: ClipItem[];
  topPreferredGenreSlugs: string[];
}

function scoreSimilarity(
  candidate: ClipItem,
  seedClips: ClipItem[]
): number {
  if (seedClips.length === 0) return 0;
  let score = 0;
  for (const seed of seedClips) {
    const sharedCats = candidate.categoryIds.filter((cat) => seed.categoryIds.includes(cat)).length;
    score += sharedCats * 3;
    if (
      candidate.representation &&
      seed.representation &&
      normalizeText(candidate.representation) === normalizeText(seed.representation)
    ) {
      score += 2;
    }
    if (candidate.productionType === seed.productionType) {
      score += 1;
    }
    if (
      candidate.country &&
      seed.country &&
      normalizeText(candidate.country) === normalizeText(seed.country)
    ) {
      score += 1;
    }
  }
  return score;
}

export function computePersonalizedRecommendations(
  clips: ClipItem[],
  library: UserLibraryState,
  statsMap: Map<string, CommunityStatSummary> = new Map(),
  watchedHistoryIds: string[] = [],
  limit = 6
): PersonalizedShelves {
  const clipById = new Map(clips.map((c) => [c.id, c]));
  const available = clips.filter((c) => !c.isUpcoming);

  const favoriteClips = library.favorites
    .map((id) => clipById.get(id))
    .filter((c): c is ClipItem => Boolean(c));

  const watchedIdsSet = new Set<string>([...library.watched, ...watchedHistoryIds]);
  const watchedClips = Array.from(watchedIdsSet)
    .map((id) => clipById.get(id))
    .filter((c): c is ClipItem => Boolean(c));

  const highRatedClips = Object.entries(library.ratings)
    .filter(([, score]) => score >= 7)
    .sort(([, a], [, b]) => b - a)
    .map(([id]) => clipById.get(id))
    .filter((c): c is ClipItem => Boolean(c));

  const unseen = available.filter(
    (c) =>
      !library.favorites.includes(c.id) &&
      !library.watched.includes(c.id)
  );
  const pool = unseen.length > 0 ? unseen : available;

  // 1. Based on favorites
  const fromFavorites =
    favoriteClips.length === 0
      ? []
      : [...pool]
          .filter((c) => !library.favorites.includes(c.id))
          .map((c) => ({ c, score: scoreSimilarity(c, favoriteClips) }))
          .filter((x) => x.score > 0)
          .sort((a, b) => b.score - a.score || b.c.createdAtMs - a.c.createdAtMs)
          .slice(0, limit)
          .map((x) => x.c);

  // 2. Preferred genres (weighted from favorites, high ratings, and watched)
  const genreWeights = new Map<string, number>();
  for (const clip of favoriteClips) {
    for (const slug of clip.categoryIds) {
      genreWeights.set(slug, (genreWeights.get(slug) ?? 0) + 3);
    }
  }
  for (const clip of highRatedClips) {
    for (const slug of clip.categoryIds) {
      genreWeights.set(slug, (genreWeights.get(slug) ?? 0) + 3);
    }
  }
  for (const clip of watchedClips) {
    for (const slug of clip.categoryIds) {
      genreWeights.set(slug, (genreWeights.get(slug) ?? 0) + 1);
    }
  }
  const topPreferredGenreSlugs = Array.from(genreWeights.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([slug]) => slug);

  const fromPreferredGenres =
    topPreferredGenreSlugs.length === 0
      ? []
      : [...pool]
          .map((c) => {
            const weight = c.categoryIds.reduce(
              (acc, slug) => acc + (genreWeights.get(slug) ?? 0),
              0
            );
            return { c, weight };
          })
          .filter((x) => x.weight > 0)
          .sort((a, b) => b.weight - a.weight || b.c.createdAtMs - a.c.createdAtMs)
          .slice(0, limit)
          .map((x) => x.c);

  // 3. Based on ratings (7-10)
  const fromRatings =
    highRatedClips.length === 0
      ? []
      : [...pool]
          .filter((c) => library.ratings[c.id] === undefined)
          .map((c) => ({ c, score: scoreSimilarity(c, highRatedClips) }))
          .filter((x) => x.score > 0)
          .sort((a, b) => b.score - a.score || b.c.createdAtMs - a.c.createdAtMs)
          .slice(0, limit)
          .map((x) => x.c);

  // 4. Similar to watched
  const similarToWatched =
    watchedClips.length === 0
      ? []
      : [...pool]
          .filter((c) => !watchedIdsSet.has(c.id))
          .map((c) => ({ c, score: scoreSimilarity(c, watchedClips) }))
          .filter((x) => x.score > 0)
          .sort((a, b) => b.score - a.score || b.c.createdAtMs - a.c.createdAtMs)
          .slice(0, limit)
          .map((x) => x.c);

  // 5. Lesser-known gems (lowest engagement count, non-featured preferred, unseen preferred)
  const hiddenGems = [...pool]
    .map((c) => {
      const stat = statsMap.get(c.id);
      const popularity =
        (stat?.favoritesCount ?? 0) * 2 +
        (stat?.watchedCount ?? 0) * 1.5 +
        (stat?.ratingCount ?? 0) +
        (c.isFeatured ? 4 : 0);
      return { c, popularity };
    })
    .sort((a, b) => a.popularity - b.popularity || a.c.createdAtMs - b.c.createdAtMs)
    .slice(0, limit)
    .map((x) => x.c);

  return {
    fromFavorites,
    fromPreferredGenres,
    fromRatings,
    similarToWatched,
    hiddenGems,
    topPreferredGenreSlugs,
  };
}
