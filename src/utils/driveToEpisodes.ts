import { ClipItem, DriveFolderEntry, SeriesEpisodeItem } from '../types';
import {
  extractEpisodeNumberKey,
  filterDriveVideosByGroup,
  getDriveFolderGroups,
  isValidDriveFolderId,
} from './driveFolderApi';
import { parseVideoLink } from './videoParser';

export const MAX_CLIP_EPISODES = 100;

export interface ConvertedClipPayload {
  title: string;
  originalTitle?: string;
  productionType: 'filme' | 'serie';
  seasonEpisode: string;
  videoUrl: string;
  videoUrlSubtitled: string;
  videoUrlDubbed: string;
  episodes: SeriesEpisodeItem[];
  posterUrl: string;
  description: string;
  characters: string;
  categoryIds: string[];
  representation: string;
  year: string;
  duration: string;
  curatorNote: string;
  country?: string;
  endingType?: ClipItem['endingType'];
  isUpcoming?: boolean;
  releaseDate?: string;
  isFeatured: boolean;
  isDemo: boolean;
  contentWarning: NonNullable<ClipItem['contentWarning']>;
  contentWarningNote: string;
}

export interface ClipConversionResult {
  input: ConvertedClipPayload;
  changed: boolean;
  extractedCount: number;
  failedFolders: string[];
  warnings: string[];
}

export function extractDriveFolderId(url: string | undefined): string | null {
  const clean = (url || '').trim();
  if (!clean) return null;
  const parsed = parseVideoLink(clean);
  if (
    parsed.isValid &&
    parsed.source === 'gdrive' &&
    parsed.isFolder &&
    parsed.driveFileId &&
    isValidDriveFolderId(parsed.driveFileId)
  ) {
    return parsed.driveFileId;
  }
  return null;
}

export function collectClipFolderIds(
  clip: Pick<ClipItem, 'videoUrl' | 'videoUrlSubtitled' | 'videoUrlDubbed' | 'episodes'>
): string[] {
  const ids = new Set<string>();
  const add = (url: string | undefined) => {
    const id = extractDriveFolderId(url);
    if (id) ids.add(id);
  };

  add(clip.videoUrlSubtitled);
  add(clip.videoUrlDubbed);
  if (!clip.videoUrlSubtitled?.trim() && !clip.videoUrlDubbed?.trim()) {
    add(clip.videoUrl);
  }
  if (Array.isArray(clip.episodes)) {
    for (const ep of clip.episodes) {
      add(ep.videoUrlSubtitled);
      add(ep.videoUrlDubbed);
    }
  }
  return Array.from(ids);
}

export function clipHasDriveFolders(
  clip: Pick<ClipItem, 'videoUrl' | 'videoUrlSubtitled' | 'videoUrlDubbed' | 'episodes'>
): boolean {
  return collectClipFolderIds(clip).length > 0;
}

export function splitFolderVideosByKind(videos: DriveFolderEntry[]): {
  subVideos: DriveFolderEntry[];
  dubVideos: DriveFolderEntry[];
  groupLabels?: [string, string];
} {
  if (videos.length === 0) {
    return { subVideos: [], dubVideos: [] };
  }

  const groups = getDriveFolderGroups(videos);
  if (groups.length <= 1) {
    return { subVideos: videos, dubVideos: [] };
  }

  const subGroup = groups.find((g) => g.kind === 'subtitled');
  const dubGroup = groups.find((g) => g.kind === 'dubbed');

  if (subGroup || dubGroup) {
    const subVideos = subGroup
      ? filterDriveVideosByGroup(videos, subGroup.key)
      : [];
    const dubVideos = dubGroup
      ? filterDriveVideosByGroup(videos, dubGroup.key)
      : [];

    // If only one labeled group exists alongside an unlabeled group, keep the other group accessible too
    if (subVideos.length > 0 && dubVideos.length === 0) {
      const otherGroup = groups.find((g) => g.key !== subGroup?.key);
      if (otherGroup) {
        return {
          subVideos,
          dubVideos: filterDriveVideosByGroup(videos, otherGroup.key),
          groupLabels: [subGroup!.label, otherGroup.label],
        };
      }
    }
    if (dubVideos.length > 0 && subVideos.length === 0) {
      const otherGroup = groups.find((g) => g.key !== dubGroup?.key);
      if (otherGroup) {
        return {
          subVideos: filterDriveVideosByGroup(videos, otherGroup.key),
          dubVideos,
          groupLabels: [otherGroup.label, dubGroup!.label],
        };
      }
    }

    return {
      subVideos,
      dubVideos,
      groupLabels: subGroup && dubGroup ? [subGroup.label, dubGroup.label] : undefined,
    };
  }

  // Fallback for 2 generic subfolders such as "Player 1" / "Player 2"
  if (groups.length === 2) {
    return {
      subVideos: filterDriveVideosByGroup(videos, groups[0].key),
      dubVideos: filterDriveVideosByGroup(videos, groups[1].key),
      groupLabels: [groups[0].label, groups[1].label],
    };
  }

  return { subVideos: videos, dubVideos: [] };
}

function getCanonicalEpisodeNumber(name: string): number | null {
  const key = extractEpisodeNumberKey(name);
  if (!key) return null;
  const match = key.match(/e(\d+)$/) || key.match(/^ep(\d+)$/);
  if (!match) return null;
  const num = Number.parseInt(match[1], 10);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function normalizeEpisodeCode(num: number | null, fallbackIndex: number): string {
  const val = num ?? fallbackIndex + 1;
  return `E${String(val).padStart(2, '0')}`;
}

function makeEpisodeId(seasonLabel: string, index: number, epNum: number | null): string {
  const seasonSlug = seasonLabel
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 20) || 't1';
  const epPart = epNum !== null ? `e${String(epNum).padStart(2, '0')}` : `i${index + 1}`;
  return `ep-${seasonSlug}-${epPart}`.slice(0, 64);
}

function toDirectViewUrl(entry: DriveFolderEntry): string {
  if (entry.viewUrl && entry.viewUrl.startsWith('https://drive.google.com/file/d/')) {
    return entry.viewUrl;
  }
  return `https://drive.google.com/file/d/${encodeURIComponent(entry.id)}/view`;
}

export function mergeExtractedVideosIntoEpisodes(
  subVideos: DriveFolderEntry[],
  dubVideos: DriveFolderEntry[],
  seasonLabel = 'Temporada 1',
  usedIds: Set<string> = new Set()
): SeriesEpisodeItem[] {
  const safeSeason = seasonLabel.trim() || 'Temporada 1';

  interface PairBucket {
    sortNum: number;
    hasNum: boolean;
    order: number;
    epNum: number | null;
    sub?: DriveFolderEntry;
    dub?: DriveFolderEntry;
  }

  const buckets: PairBucket[] = [];
  const byKey = new Map<string, PairBucket>();

  const register = (video: DriveFolderEntry, slot: 'sub' | 'dub', orderOffset: number) => {
    const exactKey = extractEpisodeNumberKey(video.name);
    const num = getCanonicalEpisodeNumber(video.name);
    const lookupKey = exactKey || (num !== null ? `ep${num}` : null);

    let bucket: PairBucket | undefined;
    if (lookupKey) {
      bucket = byKey.get(lookupKey);
      if (!bucket && num !== null) {
        bucket = buckets.find((b) => b.epNum === num && !b[slot]);
      }
    }

    if (bucket && !bucket[slot]) {
      bucket[slot] = video;
      return;
    }

    const nextBucket: PairBucket = {
      sortNum: num ?? Number.MAX_SAFE_INTEGER,
      hasNum: num !== null,
      order: orderOffset,
      epNum: num,
      [slot]: video,
    };
    buckets.push(nextBucket);
    if (lookupKey && !byKey.has(lookupKey)) {
      byKey.set(lookupKey, nextBucket);
    }
  };

  const allSubHaveNoKey = subVideos.length > 0 && subVideos.every((v) => !extractEpisodeNumberKey(v.name));
  const allDubHaveNoKey = dubVideos.length > 0 && dubVideos.every((v) => !extractEpisodeNumberKey(v.name));

  if (allSubHaveNoKey && allDubHaveNoKey && subVideos.length === dubVideos.length) {
    subVideos.forEach((sub, idx) => {
      buckets.push({
        sortNum: idx + 1,
        hasNum: false,
        order: idx,
        epNum: idx + 1,
        sub,
        dub: dubVideos[idx],
      });
    });
  } else {
    subVideos.forEach((video, idx) => register(video, 'sub', idx));
    dubVideos.forEach((video, idx) => register(video, 'dub', subVideos.length + idx));
  }

  buckets.sort((a, b) => {
    if (a.hasNum && b.hasNum && a.sortNum !== b.sortNum) {
      return a.sortNum - b.sortNum;
    }
    const nameA = a.sub?.name || a.dub?.name || '';
    const nameB = b.sub?.name || b.dub?.name || '';
    if (a.hasNum !== b.hasNum) return a.hasNum ? -1 : 1;
    const cmp = nameA.localeCompare(nameB, 'pt-BR', { numeric: true, sensitivity: 'base' });
    if (cmp !== 0) return cmp;
    return a.order - b.order;
  });

  return buckets.map((bucket, idx) => {
    const primary = bucket.sub || bucket.dub!;
    let id = makeEpisodeId(safeSeason, idx, bucket.epNum);
    let suffix = 2;
    while (usedIds.has(id)) {
      id = `${makeEpisodeId(safeSeason, idx, bucket.epNum)}-${suffix}`.slice(0, 64);
      suffix += 1;
    }
    usedIds.add(id);

    const epCode = normalizeEpisodeCode(bucket.epNum, idx);
    const title = primary.displayName?.trim() || `Episódio ${String(bucket.epNum ?? idx + 1).padStart(2, '0')}`;

    return {
      id,
      season: safeSeason,
      episode: epCode,
      title: title.slice(0, 120),
      videoUrlSubtitled: bucket.sub ? toDirectViewUrl(bucket.sub) : '',
      videoUrlDubbed: bucket.dub ? toDirectViewUrl(bucket.dub) : '',
    };
  });
}

function inferSeasonLabel(rawSeasonEpisode: string | undefined): string {
  const clean = (rawSeasonEpisode || '').trim();
  const match = clean.match(/(?:temporada|temp|season|t)\s*0*(\d+)/i);
  if (match) {
    return `Temporada ${Number.parseInt(match[1], 10)}`;
  }
  return 'Temporada 1';
}

function baseClipInput(clip: ClipItem): ConvertedClipPayload {
  const hasSplit = Boolean(clip.videoUrlSubtitled?.trim() || clip.videoUrlDubbed?.trim());
  return {
    title: clip.title,
    originalTitle: clip.originalTitle || '',
    productionType: clip.productionType,
    seasonEpisode: clip.seasonEpisode,
    videoUrl: clip.videoUrl,
    videoUrlSubtitled: hasSplit ? clip.videoUrlSubtitled || '' : clip.videoUrl,
    videoUrlDubbed: hasSplit ? clip.videoUrlDubbed || '' : '',
    episodes: Array.isArray(clip.episodes) ? clip.episodes : [],
    posterUrl: clip.posterUrl,
    description: clip.description,
    characters: clip.characters,
    categoryIds: clip.categoryIds,
    representation: clip.representation,
    year: clip.year,
    duration: clip.duration,
    curatorNote: clip.curatorNote,
    country: clip.country || '',
    endingType: clip.endingType || 'none',
    isUpcoming: Boolean(clip.isUpcoming),
    releaseDate: clip.releaseDate || '',
    isFeatured: clip.isFeatured,
    isDemo: clip.isDemo,
    contentWarning: clip.contentWarning || 'none',
    contentWarningNote: clip.contentWarningNote || '',
  };
}

function pickBestSingleMovieVideo(videos: DriveFolderEntry[]): DriveFolderEntry | null {
  if (videos.length === 0) return null;
  if (videos.length === 1) return videos[0];
  const mp4 = videos.find((v) => /\.mp4$/i.test(v.name));
  if (mp4) return mp4;
  const webm = videos.find((v) => /\.(webm|m4v|mov)$/i.test(v.name));
  if (webm) return webm;
  return videos[0];
}

function resolvePairVideos(
  subUrl: string,
  dubUrl: string,
  folderMap: Map<string, DriveFolderEntry[]>,
  failedFolders: string[]
): {
  subFolderId: string | null;
  dubFolderId: string | null;
  subVideos: DriveFolderEntry[];
  dubVideos: DriveFolderEntry[];
  usedSingleFolderSplit: boolean;
} {
  const subFolderId = extractDriveFolderId(subUrl);
  const dubFolderId = extractDriveFolderId(dubUrl);

  const rawSub = subFolderId ? folderMap.get(subFolderId) || [] : [];
  const rawDub = dubFolderId ? folderMap.get(dubFolderId) || [] : [];

  if (subFolderId && rawSub.length === 0) failedFolders.push(subFolderId);
  if (dubFolderId && rawDub.length === 0) failedFolders.push(dubFolderId);

  if (subFolderId && dubFolderId && subFolderId === dubFolderId && rawSub.length > 0) {
    const split = splitFolderVideosByKind(rawSub);
    if (split.dubVideos.length > 0) {
      return {
        subFolderId,
        dubFolderId: null,
        subVideos: split.subVideos,
        dubVideos: split.dubVideos,
        usedSingleFolderSplit: true,
      };
    }
    return {
      subFolderId,
      dubFolderId: null,
      subVideos: split.subVideos,
      dubVideos: [],
      usedSingleFolderSplit: true,
    };
  }

  if (subFolderId && !dubFolderId && !dubUrl.trim() && rawSub.length > 0) {
    const split = splitFolderVideosByKind(rawSub);
    if (split.dubVideos.length > 0) {
      return {
        subFolderId,
        dubFolderId: null,
        subVideos: split.subVideos,
        dubVideos: split.dubVideos,
        usedSingleFolderSplit: true,
      };
    }
    return {
      subFolderId,
      dubFolderId: null,
      subVideos: split.subVideos,
      dubVideos: [],
      usedSingleFolderSplit: false,
    };
  }

  if (dubFolderId && !subFolderId && !subUrl.trim() && rawDub.length > 0) {
    const split = splitFolderVideosByKind(rawDub);
    if (split.dubVideos.length > 0) {
      return {
        subFolderId: null,
        dubFolderId,
        subVideos: split.subVideos,
        dubVideos: split.dubVideos,
        usedSingleFolderSplit: true,
      };
    }
    return {
      subFolderId: null,
      dubFolderId,
      subVideos: [],
      dubVideos: split.subVideos,
      usedSingleFolderSplit: false,
    };
  }

  return {
    subFolderId,
    dubFolderId,
    subVideos: rawSub,
    dubVideos: rawDub,
    usedSingleFolderSplit: false,
  };
}

export function buildConvertedClipInput(
  clip: ClipItem,
  folderMap: Map<string, DriveFolderEntry[]>
): ClipConversionResult {
  const input = baseClipInput(clip);
  const failedFolders: string[] = [];
  const warnings: string[] = [];
  let changed = false;
  let extractedCount = 0;

  if (clip.productionType === 'filme') {
    const resolved = resolvePairVideos(
      input.videoUrlSubtitled,
      input.videoUrlDubbed,
      folderMap,
      failedFolders
    );

    if (resolved.usedSingleFolderSplit) {
      if (resolved.subVideos.length === 1 && resolved.dubVideos.length === 1) {
        input.videoUrlSubtitled = toDirectViewUrl(resolved.subVideos[0]);
        input.videoUrlDubbed = toDirectViewUrl(resolved.dubVideos[0]);
        input.videoUrl = input.videoUrlSubtitled;
        extractedCount += 2;
        changed = true;
      } else if (resolved.subVideos.length >= 1 && resolved.dubVideos.length === 0) {
        const picked = pickBestSingleMovieVideo(resolved.subVideos)!;
        input.videoUrlSubtitled = toDirectViewUrl(picked);
        input.videoUrlDubbed = '';
        input.videoUrl = input.videoUrlSubtitled;
        extractedCount += 1;
        changed = true;
      } else if (resolved.dubVideos.length >= 1 && resolved.subVideos.length === 0) {
        const picked = pickBestSingleMovieVideo(resolved.dubVideos)!;
        input.videoUrlSubtitled = '';
        input.videoUrlDubbed = toDirectViewUrl(picked);
        input.videoUrl = input.videoUrlDubbed;
        extractedCount += 1;
        changed = true;
      } else {
        warnings.push('A pasta deste filme contém vários arquivos por subpasta; mantida como pasta.');
      }
    } else {
      if (resolved.subFolderId && resolved.subVideos.length >= 1) {
        const picked = pickBestSingleMovieVideo(resolved.subVideos)!;
        input.videoUrlSubtitled = toDirectViewUrl(picked);
        extractedCount += 1;
        changed = true;
      }

      if (resolved.dubFolderId && resolved.dubVideos.length >= 1) {
        const picked = pickBestSingleMovieVideo(resolved.dubVideos)!;
        input.videoUrlDubbed = toDirectViewUrl(picked);
        extractedCount += 1;
        changed = true;
      }

      if (changed) {
        input.videoUrl = input.videoUrlSubtitled || input.videoUrlDubbed || input.videoUrl;
      }
    }

    input.episodes = [];
    return {
      input,
      changed,
      extractedCount,
      failedFolders: Array.from(new Set(failedFolders)),
      warnings,
    };
  }

  // Series handling
  const usedIds = new Set<string>();
  const existingEpisodes = Array.isArray(input.episodes) ? input.episodes : [];
  const existingDirectIds = new Set<string>();
  for (const ep of existingEpisodes) {
    if (!extractDriveFolderId(ep.videoUrlSubtitled) && !extractDriveFolderId(ep.videoUrlDubbed)) {
      if (ep.id) existingDirectIds.add(ep.id);
    }
  }
  existingDirectIds.forEach((id) => usedIds.add(id));

  const topSubFolderId = extractDriveFolderId(input.videoUrlSubtitled);
  const topDubFolderId = extractDriveFolderId(input.videoUrlDubbed);
  const episodeFolderIds = new Set<string>();
  for (const ep of existingEpisodes) {
    const epSubId = extractDriveFolderId(ep.videoUrlSubtitled);
    const epDubId = extractDriveFolderId(ep.videoUrlDubbed);
    if (epSubId) episodeFolderIds.add(epSubId);
    if (epDubId) episodeFolderIds.add(epDubId);
  }
  const hasUniqueTopSub = Boolean(topSubFolderId && !episodeFolderIds.has(topSubFolderId));
  const hasUniqueTopDub = Boolean(topDubFolderId && !episodeFolderIds.has(topDubFolderId));
  const hasTopFolder = hasUniqueTopSub || hasUniqueTopDub;

  const nextEpisodes: SeriesEpisodeItem[] = [];
  let topConvertedSubUrl = input.videoUrlSubtitled;
  let topConvertedDubUrl = input.videoUrlDubbed;

  if (hasTopFolder) {
    const topSeasonLabel = inferSeasonLabel(input.seasonEpisode);
    const resolvedTop = resolvePairVideos(
      hasUniqueTopSub ? input.videoUrlSubtitled : '',
      hasUniqueTopDub ? input.videoUrlDubbed : '',
      folderMap,
      failedFolders
    );

    const hasSubVideos = resolvedTop.subVideos.length > 0;
    const hasDubVideos = resolvedTop.dubVideos.length > 0;
    const topFoldersAllResolved =
      (!resolvedTop.subFolderId || hasSubVideos) &&
      (!resolvedTop.dubFolderId || hasDubVideos || resolvedTop.usedSingleFolderSplit);

    if ((hasSubVideos || hasDubVideos) && topFoldersAllResolved) {
      const expanded = mergeExtractedVideosIntoEpisodes(
        resolvedTop.subVideos,
        resolvedTop.dubVideos,
        topSeasonLabel,
        usedIds
      );
      if (expanded.length > 0 && expanded.length <= MAX_CLIP_EPISODES) {
        nextEpisodes.push(...expanded);
        topConvertedSubUrl = expanded[0].videoUrlSubtitled || '';
        topConvertedDubUrl = expanded[0].videoUrlDubbed || '';
        extractedCount += resolvedTop.subVideos.length + resolvedTop.dubVideos.length;
        changed = true;
      } else if (expanded.length > MAX_CLIP_EPISODES) {
        warnings.push(`A pasta principal passa de ${MAX_CLIP_EPISODES} episódios; mantida como pasta.`);
      }
    } else if (hasSubVideos || hasDubVideos) {
      // Partial resolution: keep original folder URL on the unresolved side so nothing is lost
      warnings.push('Uma das pastas (Legendado/Dublado) não pôde ser lida; links mantidos intactos.');
    }
  }

  for (const ep of existingEpisodes) {
    const epSub = ep.videoUrlSubtitled || '';
    const epDub = ep.videoUrlDubbed || '';
    const epSubFolder = extractDriveFolderId(epSub);
    const epDubFolder = extractDriveFolderId(epDub);

    if (!epSubFolder && !epDubFolder) {
      nextEpisodes.push(ep);
      continue;
    }

    const resolvedEp = resolvePairVideos(epSub, epDub, folderMap, failedFolders);
    const hasAny = resolvedEp.subVideos.length > 0 || resolvedEp.dubVideos.length > 0;
    const allResolved =
      (!resolvedEp.subFolderId || resolvedEp.subVideos.length > 0) &&
      (!resolvedEp.dubFolderId || resolvedEp.dubVideos.length > 0 || resolvedEp.usedSingleFolderSplit);

    if (!hasAny || !allResolved) {
      nextEpisodes.push(ep);
      continue;
    }

    const seasonLabel = ep.season?.trim() || inferSeasonLabel(input.seasonEpisode);
    const expanded = mergeExtractedVideosIntoEpisodes(
      resolvedEp.subVideos,
      resolvedEp.dubVideos,
      seasonLabel,
      usedIds
    );

    if (nextEpisodes.length + expanded.length > MAX_CLIP_EPISODES) {
      warnings.push(
        `Limite de ${MAX_CLIP_EPISODES} episódios atingido; ${seasonLabel} foi mantida como pasta.`
      );
      nextEpisodes.push(ep);
      continue;
    }

    nextEpisodes.push(...expanded);
    extractedCount += resolvedEp.subVideos.length + resolvedEp.dubVideos.length;
    changed = true;
  }

  if (changed) {
    input.episodes = nextEpisodes.slice(0, MAX_CLIP_EPISODES);
    const fallbackEp = input.episodes[0];
    if (topSubFolderId && episodeFolderIds.has(topSubFolderId)) {
      topConvertedSubUrl = fallbackEp?.videoUrlSubtitled || '';
    }
    if (topDubFolderId && episodeFolderIds.has(topDubFolderId)) {
      topConvertedDubUrl = fallbackEp?.videoUrlDubbed || '';
    }
    input.videoUrlSubtitled = topConvertedSubUrl;
    input.videoUrlDubbed = topConvertedDubUrl;
    input.videoUrl =
      input.videoUrlSubtitled ||
      input.videoUrlDubbed ||
      fallbackEp?.videoUrlSubtitled ||
      fallbackEp?.videoUrlDubbed ||
      input.videoUrl;
  }

  return {
    input,
    changed,
    extractedCount,
    failedFolders: Array.from(new Set(failedFolders)),
    warnings,
  };
}
