import { CatalogFilterState, ClipItem, RecommendationItem } from '../types';

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function filterAndSortClips(
  clips: ClipItem[],
  filters: CatalogFilterState
): ClipItem[] {
  const query = normalizeText(filters.search);
  const repFilter = normalizeText(filters.representation);

  const filtered = clips.filter((clip) => {
    if (filters.productionType !== 'all' && clip.productionType !== filters.productionType) {
      return false;
    }

    if (filters.categorySlug && !clip.categoryIds.includes(filters.categorySlug)) {
      return false;
    }

    if (repFilter && !normalizeText(clip.representation).includes(repFilter)) {
      return false;
    }

    if (query) {
      const haystack = normalizeText(
        `${clip.title} ${clip.originalTitle || ''} ${clip.characters} ${clip.description} ${clip.representation} ${clip.seasonEpisode} ${clip.curatorNote}`
      );
      if (!haystack.includes(query)) {
        return false;
      }
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    if (filters.sortOrder === 'oldest') {
      return a.createdAtMs - b.createdAtMs;
    }
    if (filters.sortOrder === 'title_asc') {
      return a.title.localeCompare(b.title, 'pt-BR');
    }
    return b.createdAtMs - a.createdAtMs;
  });
}

export function getRelatedClips(
  currentClip: ClipItem,
  allClips: ClipItem[],
  limit = 4
): ClipItem[] {
  const currentCategories = new Set(currentClip.categoryIds);

  return allClips
    .filter((item) => item.id !== currentClip.id)
    .map((item) => {
      const sharedCategories = item.categoryIds.filter((c) => currentCategories.has(c)).length;
      const sameRep = normalizeText(item.representation) === normalizeText(currentClip.representation) ? 2 : 0;
      const sameType = item.productionType === currentClip.productionType ? 1 : 0;
      return { item, score: sharedCategories * 3 + sameRep + sameType };
    })
    .sort((a, b) => b.score - a.score || b.item.createdAtMs - a.item.createdAtMs)
    .slice(0, limit)
    .map((entry) => entry.item);
}

export function getSimilarRecommendations(
  currentClip: ClipItem,
  recommendations: RecommendationItem[],
  limit = 3
): RecommendationItem[] {
  const currentCategories = new Set(currentClip.categoryIds);

  return recommendations
    .map((rec) => {
      const sharedCategories = rec.categoryIds.filter((c) => currentCategories.has(c)).length;
      const sameRep = normalizeText(rec.representation) === normalizeText(currentClip.representation) ? 2 : 0;
      const sameType = rec.productionType === currentClip.productionType ? 1 : 0;
      return { rec, score: sharedCategories * 3 + sameRep + sameType };
    })
    .sort((a, b) => b.score - a.score || b.rec.createdAtMs - a.rec.createdAtMs)
    .slice(0, limit)
    .map((entry) => entry.rec);
}

export function getUniqueRepresentations(clips: ClipItem[]): string[] {
  const seen = new Map<string, string>();
  for (const clip of clips) {
    const key = normalizeText(clip.representation);
    if (key && !seen.has(key)) {
      seen.set(key, clip.representation.trim());
    }
  }
  return Array.from(seen.values()).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}
