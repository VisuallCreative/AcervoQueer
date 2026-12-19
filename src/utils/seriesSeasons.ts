import { ClipItem, SeriesEpisodeItem } from '../types';

function extractSeasonNumber(label: string): number | null {
  const clean = label.trim();
  if (!clean) return null;
  const match = clean.match(/(?:temporada|temp|season|t)\s*0*(\d+)/i) || clean.match(/^0*(\d+)$/);
  if (!match) return null;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function getNextSeasonLabel(
  entries: SeriesEpisodeItem[],
  hasTopLevelLink = false
): string {
  let maxNum = hasTopLevelLink ? 1 : 0;
  for (const ep of entries) {
    const num = extractSeasonNumber(ep.season);
    if (num !== null && num > maxNum) {
      maxNum = num;
    }
  }
  return `Temporada ${maxNum + 1}`;
}

export function getCurrentOrDefaultSeasonLabel(entries: SeriesEpisodeItem[]): string {
  const last = entries[entries.length - 1];
  if (last?.season?.trim()) return last.season.trim();
  return 'Temporada 1';
}

export function buildSeasonSelectorItems(clip: ClipItem | undefined): SeriesEpisodeItem[] {
  if (!clip) return [];
  const episodes = Array.isArray(clip.episodes) ? clip.episodes : [];
  if (episodes.length === 0) return [];

  const topSub = (clip.videoUrlSubtitled || '').trim();
  const topDub = (clip.videoUrlDubbed || '').trim();
  if (!topSub && !topDub) return episodes;

  const existingUrls = new Set<string>();
  for (const ep of episodes) {
    if (ep.videoUrlSubtitled?.trim()) existingUrls.add(ep.videoUrlSubtitled.trim());
    if (ep.videoUrlDubbed?.trim()) existingUrls.add(ep.videoUrlDubbed.trim());
  }

  const hasUniqueTopSub = Boolean(topSub && !existingUrls.has(topSub));
  const hasUniqueTopDub = Boolean(topDub && !existingUrls.has(topDub));
  if (!hasUniqueTopSub && !hasUniqueTopDub) {
    return episodes;
  }

  const firstSeasonLabel = clip.seasonEpisode?.trim() || 'Temporada 1';
  const topEntry: SeriesEpisodeItem = {
    id: `${clip.id}-principal`,
    season: firstSeasonLabel,
    episode: '',
    title: 'Temporada completa',
    videoUrlSubtitled: hasUniqueTopSub ? topSub : '',
    videoUrlDubbed: hasUniqueTopDub ? topDub : '',
  };

  return [topEntry, ...episodes];
}
