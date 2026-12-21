import {
  CatalogFilterState,
  ClipItem,
  CommunityStatSummary,
  DurationBucket,
  EndingType,
} from '../types';
import { normalizeText } from './catalogFilters';

export const ENDING_TYPE_LABELS: Record<EndingType, string> = {
  none: 'Não informado',
  happy: 'Final feliz',
  bittersweet: 'Agridoce',
  open: 'Em aberto',
  tragic: 'Dramático / triste',
};

export function getEndingTypeLabel(ending?: EndingType): string {
  if (!ending || ending === 'none') return '';
  return ENDING_TYPE_LABELS[ending] || '';
}

export function parseDurationMinutes(raw?: string): number | null {
  if (!raw) return null;
  const text = normalizeText(raw);

  // Format: "01h59", "2h 10", "1h30min"
  const hourMinMatch = text.match(/(\d+)\s*h(?:\s*(\d+))?/);
  if (hourMinMatch) {
    const hours = Number.parseInt(hourMinMatch[1], 10);
    const mins = hourMinMatch[2] ? Number.parseInt(hourMinMatch[2], 10) : 0;
    if (Number.isFinite(hours) && Number.isFinite(mins)) {
      return hours * 60 + mins;
    }
  }

  // Format: "49 min", "Aprox. 49 min por ep", "120min"
  const minMatch = text.match(/(\d+)\s*min/);
  if (minMatch) {
    const mins = Number.parseInt(minMatch[1], 10);
    if (Number.isFinite(mins)) return mins;
  }

  // Format: "1:59:00" or "95:00"
  const colonMatch = text.match(/^(\d+):(\d{2})(?::(\d{2}))?$/);
  if (colonMatch) {
    if (colonMatch[3] !== undefined) {
      return Number.parseInt(colonMatch[1], 10) * 60 + Number.parseInt(colonMatch[2], 10);
    }
    return Number.parseInt(colonMatch[1], 10);
  }

  return null;
}

export function matchesDurationBucket(clip: ClipItem, bucket: DurationBucket | undefined): boolean {
  if (!bucket || bucket === 'all') return true;
  if (bucket === 'series') {
    return clip.productionType === 'serie';
  }
  const mins = parseDurationMinutes(clip.duration);
  if (mins === null) return false;
  if (bucket === 'short') return mins <= 90;
  if (bucket === 'medium') return mins > 90 && mins <= 120;
  if (bucket === 'long') return mins > 120;
  return true;
}

export function getUniqueCountries(clips: ClipItem[]): string[] {
  const seen = new Map<string, string>();
  for (const clip of clips) {
    const clean = (clip.country || '').trim();
    if (!clean) continue;
    const key = normalizeText(clean);
    if (!seen.has(key)) {
      seen.set(key, clean);
    }
  }
  return Array.from(seen.values()).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

export function getUniqueYears(clips: ClipItem[]): string[] {
  const years = new Set<string>();
  for (const clip of clips) {
    const clean = (clip.year || '').trim();
    if (/^\d{4}/.test(clean)) {
      years.add(clean.slice(0, 4));
    }
  }
  return Array.from(years).sort((a, b) => Number(b) - Number(a));
}

export function filterAndSortAdvanced(
  clips: ClipItem[],
  filters: CatalogFilterState,
  statsMap: Map<string, CommunityStatSummary> = new Map()
): ClipItem[] {
  const query = normalizeText(filters.search);
  const repFilter = normalizeText(filters.representation);
  const countryFilter = normalizeText(filters.country || '');
  const yearFilter = (filters.year || '').trim();
  const endingFilter = filters.endingType && filters.endingType !== 'all' ? filters.endingType : '';
  const minRating = typeof filters.minRating === 'number' && filters.minRating > 0 ? filters.minRating : 0;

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

    if (countryFilter && !normalizeText(clip.country || '').includes(countryFilter)) {
      return false;
    }

    if (yearFilter && !(clip.year || '').trim().startsWith(yearFilter)) {
      return false;
    }

    if (!matchesDurationBucket(clip, filters.durationBucket)) {
      return false;
    }

    if (endingFilter && (clip.endingType || 'none') !== endingFilter) {
      return false;
    }

    if (minRating > 0) {
      const stat = statsMap.get(clip.id);
      if (!stat || stat.averageRating === null || stat.averageRating < minRating) {
        return false;
      }
    }

    if (query) {
      const haystack = normalizeText(
        `${clip.title} ${clip.originalTitle || ''} ${clip.characters} ${clip.description} ${clip.representation} ${clip.seasonEpisode} ${clip.curatorNote} ${clip.country || ''} ${clip.year || ''}`
      );
      if (!haystack.includes(query)) {
        return false;
      }
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    const statA = statsMap.get(a.id);
    const statB = statsMap.get(b.id);

    if (filters.sortOrder === 'oldest') {
      return a.createdAtMs - b.createdAtMs;
    }
    if (filters.sortOrder === 'title_asc') {
      return a.title.localeCompare(b.title, 'pt-BR');
    }
    if (filters.sortOrder === 'top_rated') {
      const avgDiff = (statB?.averageRating ?? -1) - (statA?.averageRating ?? -1);
      if (avgDiff !== 0) return avgDiff;
      return (statB?.ratingCount ?? 0) - (statA?.ratingCount ?? 0) || b.createdAtMs - a.createdAtMs;
    }
    if (filters.sortOrder === 'most_favorited') {
      const favDiff = (statB?.favoritesCount ?? 0) - (statA?.favoritesCount ?? 0);
      if (favDiff !== 0) return favDiff;
      return b.createdAtMs - a.createdAtMs;
    }
    if (filters.sortOrder === 'most_watched') {
      const watchDiff = (statB?.watchedCount ?? 0) - (statA?.watchedCount ?? 0);
      if (watchDiff !== 0) return watchDiff;
      return b.createdAtMs - a.createdAtMs;
    }
    return b.createdAtMs - a.createdAtMs;
  });
}
