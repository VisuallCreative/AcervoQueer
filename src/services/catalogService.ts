import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_SITE_SETTINGS,
} from '../data/demoData';
import {
  createLegacyFirestoreSession,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  AppNotificationItem,
  CategoryItem,
  ClipEngagementItem,
  ClipItem,
  DriveCheckResult,
  DriveFolderItemsResult,
  EndingType,
  NotificationKind,
  ProductionType,
  RecommendationItem,
  SeriesEpisodeItem,
  SiteSettings,
  TitleSuggestionItem,
  TitleSuggestionStatus,
  UserLibraryState,
  VideoBackupLink,
  VideoReportItem,
  VideoReportReason,
  VideoReportStatus,
} from '../types';
import { sanitizeBackupLinkEntries } from '../utils/backupLinks';
import { sanitizeLibraryState } from '../utils/userLibrary';
import {
  isValidReportReason,
  validateVideoReportInput,
} from '../utils/videoReports';
import {
  ContentWarningType,
  hasContentWarning,
  normalizeContentWarning,
} from '../utils/contentWarning';
import {
  buildDriveFolderFallbackResult,
  isJsonContentType,
  isValidDriveFolderId,
} from '../utils/driveFolderApi';
import { isValidPosterDataUrl, MAX_POSTER_DATA_URL_LENGTH } from '../utils/imageUpload';
import { resolveOriginalTitle } from '../utils/originalTitles';
import { parseVideoLink, slugifyCategory } from '../utils/videoParser';
import { MAX_WATCH_HISTORY, WatchHistoryEntry } from '../utils/watchHistory';

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? Date.now() : parsed;
  }
  return Date.now();
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function clampString(val: string | undefined, max: number): string {
  return (val || '').trim().slice(0, max);
}

function sanitizePosterUrl(val: string | undefined): string {
  const clean = (val || '').trim();
  if (!clean) return '';
  if (clean.startsWith('data:image/')) {
    return isValidPosterDataUrl(clean) ? clean.slice(0, MAX_POSTER_DATA_URL_LENGTH) : '';
  }
  return clean.slice(0, 600);
}

function sanitizeCategoryIds(ids: string[]): string[] {
  const clean = ids
    .map((id) => slugifyCategory(id))
    .filter((id) => id.length >= 1 && id.length <= 80);
  return Array.from(new Set(clean)).slice(0, 10);
}

function mapClipDoc(id: string, data: Record<string, unknown>): ClipItem {
  const title = String(data.title || '');
  const rawOriginalTitle = typeof data.originalTitle === 'string' ? data.originalTitle : '';
  return {
    id,
    title,
    originalTitle: resolveOriginalTitle({ id, title, originalTitle: rawOriginalTitle }),
    productionType: data.productionType === 'serie' ? 'serie' : 'filme',
    seasonEpisode: String(data.seasonEpisode || ''),
    videoUrl: String(data.videoUrl || ''),
    videoSource:
      data.videoSource === 'gdrive' ||
      data.videoSource === 'youtube' ||
      data.videoSource === 'vimeo'
        ? data.videoSource
        : 'external',
    videoUrlSubtitled: typeof data.videoUrlSubtitled === 'string' ? data.videoUrlSubtitled : '',
    videoUrlDubbed: typeof data.videoUrlDubbed === 'string' ? data.videoUrlDubbed : '',
    backupLinks: sanitizeBackupLinkEntries(data.backupLinks),
    episodes: Array.isArray(data.episodes)
      ? data.episodes
          .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
          .map((item, idx) => {
            const epBackups = sanitizeBackupLinkEntries(item.backupLinks);
            return {
              id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `ep-${idx + 1}`,
              season: typeof item.season === 'string' ? item.season : '',
              episode: typeof item.episode === 'string' ? item.episode : '',
              title: typeof item.title === 'string' ? item.title : '',
              videoUrlSubtitled: typeof item.videoUrlSubtitled === 'string' ? item.videoUrlSubtitled : '',
              videoUrlDubbed: typeof item.videoUrlDubbed === 'string' ? item.videoUrlDubbed : '',
              ...(epBackups.length > 0 ? { backupLinks: epBackups } : {}),
            };
          })
      : [],
    driveFileId: String(data.driveFileId || ''),
    posterUrl: String(data.posterUrl || ''),
    description: String(data.description || ''),
    characters: String(data.characters || ''),
    categoryIds: Array.isArray(data.categoryIds)
      ? data.categoryIds.map((c) => String(c))
      : [],
    representation: String(data.representation || 'Representatividade LGBTQIAPN+'),
    year: String(data.year || ''),
    duration: String(data.duration || ''),
    curatorNote: String(data.curatorNote || ''),
    country: typeof data.country === 'string' ? data.country : '',
    endingType:
      data.endingType === 'happy' ||
      data.endingType === 'bittersweet' ||
      data.endingType === 'open' ||
      data.endingType === 'tragic'
        ? data.endingType
        : 'none',
    isUpcoming: Boolean(data.isUpcoming),
    releaseDate: typeof data.releaseDate === 'string' ? data.releaseDate : '',
    embeddable: Boolean(data.embeddable),
    isFeatured: Boolean(data.isFeatured),
    isDemo: Boolean(data.isDemo),
    contentWarning: normalizeContentWarning(data.contentWarning),
    contentWarningNote: typeof data.contentWarningNote === 'string' ? data.contentWarningNote : '',
    authorId: String(data.authorId || ''),
    createdAtMs: toMs(data.createdAt),
    updatedAtMs: toMs(data.updatedAt),
  };
}

function mapRecDoc(id: string, data: Record<string, unknown>): RecommendationItem {
  return {
    id,
    title: String(data.title || ''),
    productionType: data.productionType === 'serie' ? 'serie' : 'filme',
    year: String(data.year || ''),
    posterUrl: String(data.posterUrl || ''),
    synopsis: String(data.synopsis || ''),
    representation: String(data.representation || ''),
    curatorReview: String(data.curatorReview || ''),
    rating: String(data.rating || ''),
    categoryIds: Array.isArray(data.categoryIds)
      ? data.categoryIds.map((c) => String(c))
      : [],
    externalUrl: String(data.externalUrl || ''),
    isFeatured: Boolean(data.isFeatured),
    isDemo: Boolean(data.isDemo),
    contentWarning: normalizeContentWarning(data.contentWarning),
    contentWarningNote: typeof data.contentWarningNote === 'string' ? data.contentWarningNote : '',
    authorId: String(data.authorId || ''),
    createdAtMs: toMs(data.createdAt),
    updatedAtMs: toMs(data.updatedAt),
  };
}

function mapCategoryDoc(id: string, data: Record<string, unknown>): CategoryItem {
  return {
    id,
    name: String(data.name || ''),
    slug: String(data.slug || id),
    description: String(data.description || ''),
    order: typeof data.order === 'number' ? data.order : 99,
    createdAtMs: toMs(data.createdAt),
    updatedAtMs: toMs(data.updatedAt),
  };
}

export async function fetchClipById(clipId: string): Promise<ClipItem | null> {
  try {
    const snap = await getDoc(doc(db, 'clips', clipId));
    if (!snap.exists()) return null;
    return mapClipDoc(snap.id, snap.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

export function formatFirestoreWriteError(
  error: unknown,
  fallback = 'Erro ao salvar no banco de dados. Confira as permissões e os campos preenchidos.'
): string {
  const raw = error instanceof Error ? error.message : String(error || '');
  let detail = raw;
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed && typeof parsed.error === 'string' && parsed.error.trim()) {
      detail = parsed.error.trim();
    }
  } catch {
    // plain error text
  }

  const lower = detail.toLowerCase();
  if (lower.includes('permission') || lower.includes('insufficient')) {
    return 'Permissão negada pelo Firestore. Confira se você publicou as regras mais recentes no projeto acervo-queer (banco default) e se entrou com a conta admin verificada.';
  }
  if (lower.includes('quota')) {
    return 'Limite diário gratuito do Firestore atingido. Aguarde a renovação da cota.';
  }
  if (lower.includes('maximum') || lower.includes('too large') || lower.includes('1048576')) {
    return 'Este título ficou grande demais para salvar (geralmente pôster muito pesado). Tente enviar uma capa mais leve.';
  }
  if (lower.includes('offline') || lower.includes('unavailable') || lower.includes('network')) {
    return 'Sem conexão com o banco de dados agora. Verifique sua internet e tente novamente.';
  }
  if (detail && detail.length <= 180) {
    return `${fallback} (${detail})`;
  }
  return fallback;
}

export async function fetchClips(options?: { throwOnError?: boolean }): Promise<ClipItem[]> {
  try {
    const clipSnap = await getDocs(
      query(collection(db, 'clips'), limit(120))
    ).catch((error) => {
      handleFirestoreError(error, OperationType.LIST, 'clips');
    });
    return clipSnap.docs
      .map((d) => mapClipDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (err) {
    console.warn('Could not load clips from Firestore:', err);
    if (options?.throwOnError) throw err;
    return [];
  }
}

export async function fetchRecommendations(options?: { throwOnError?: boolean }): Promise<RecommendationItem[]> {
  try {
    const recSnap = await getDocs(
      query(collection(db, 'recommendations'), limit(80))
    ).catch((error) => {
      handleFirestoreError(error, OperationType.LIST, 'recommendations');
    });
    return recSnap.docs
      .map((d) => mapRecDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (err) {
    console.warn('Could not load recommendations from Firestore:', err);
    if (options?.throwOnError) throw err;
    return [];
  }
}

export async function fetchCategories(options?: { throwOnError?: boolean }): Promise<CategoryItem[]> {
  try {
    const catSnap = await getDocs(
      query(collection(db, 'categories'), limit(40))
    ).catch((error) => {
      handleFirestoreError(error, OperationType.LIST, 'categories');
    });
    return catSnap.docs
      .map((d) => mapCategoryDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.order - b.order);
  } catch (err) {
    console.warn('Could not load categories from Firestore:', err);
    if (options?.throwOnError) throw err;
    return [];
  }
}

export async function fetchSiteSettings(options?: { throwOnError?: boolean }): Promise<SiteSettings> {
  let settings: SiteSettings = { ...DEFAULT_SITE_SETTINGS };
  try {
    const settingsSnap = await getDoc(doc(db, 'settings', 'site')).catch((error) => {
      handleFirestoreError(error, OperationType.GET, 'settings/site');
    });
    if (settingsSnap.exists()) {
      const data = settingsSnap.data() as Record<string, unknown>;
      settings = {
        heroClipId: String(data.heroClipId || DEFAULT_SITE_SETTINGS.heroClipId),
        heroTagline: String(data.heroTagline || DEFAULT_SITE_SETTINGS.heroTagline),
        heroDescription: String(data.heroDescription || DEFAULT_SITE_SETTINGS.heroDescription),
        whatsappUrl: String(data.whatsappUrl || DEFAULT_SITE_SETTINGS.whatsappUrl),
        instagramUrl: String(data.instagramUrl || ''),
        xUrl: String(data.xUrl || ''),
        tiktokUrl: String(data.tiktokUrl || ''),
      };
    }
  } catch (err) {
    console.warn('Could not load site settings from Firestore:', err);
    if (options?.throwOnError) throw err;
  }
  return settings;
}

export async function fetchAllCatalogData(): Promise<{
  clips: ClipItem[];
  recommendations: RecommendationItem[];
  categories: CategoryItem[];
  settings: SiteSettings;
  hasRealClips: boolean;
  hasRealRecommendations: boolean;
  hasRealCategories: boolean;
}> {
  const [clips, recommendations, categories, settings] = await Promise.all([
    fetchClips(),
    fetchRecommendations(),
    fetchCategories(),
    fetchSiteSettings(),
  ]);

  return {
    clips,
    recommendations,
    categories,
    settings,
    hasRealClips: clips.length > 0,
    hasRealRecommendations: recommendations.length > 0,
    hasRealCategories: categories.length > 0,
  };
}

export interface ClipInput {
  title: string;
  originalTitle?: string;
  productionType: ProductionType;
  seasonEpisode: string;
  videoUrl: string;
  videoUrlSubtitled?: string;
  videoUrlDubbed?: string;
  backupLinks?: VideoBackupLink[];
  episodes?: SeriesEpisodeItem[];
  posterUrl: string;
  description: string;
  characters: string;
  categoryIds: string[];
  representation: string;
  year: string;
  duration: string;
  curatorNote: string;
  country?: string;
  endingType?: EndingType;
  isUpcoming?: boolean;
  releaseDate?: string;
  isFeatured: boolean;
  isDemo: boolean;
  contentWarning?: ContentWarningType;
  contentWarningNote?: string;
}

function normalizeOptionalVideoUrl(raw: string | undefined): string {
  const clean = (raw || '').trim();
  if (!clean) return '';
  const parsed = parseVideoLink(clean);
  return clampString(parsed.isValid ? parsed.normalizedUrl : clean, 600);
}

function sanitizeBackupLinks(list: VideoBackupLink[] | undefined): VideoBackupLink[] {
  return sanitizeBackupLinkEntries(list).map((item) => ({
    ...item,
    url: normalizeOptionalVideoUrl(item.url),
  })).filter((item) => Boolean(item.url));
}

function sanitizeEpisodes(list: SeriesEpisodeItem[] | undefined): SeriesEpisodeItem[] {
  if (!Array.isArray(list)) return [];
  return list
    .map((item, idx) => {
      const epBackups = sanitizeBackupLinks(item.backupLinks);
      return {
        id: clampString(item.id || `ep-${idx + 1}`, 64).replace(/[^a-zA-Z0-9_-]/g, '') || `ep-${idx + 1}`,
        season: clampString(item.season, 40),
        episode: clampString(item.episode, 24),
        title: clampString(item.title, 120),
        videoUrlSubtitled: normalizeOptionalVideoUrl(item.videoUrlSubtitled),
        videoUrlDubbed: normalizeOptionalVideoUrl(item.videoUrlDubbed),
        ...(epBackups.length > 0 ? { backupLinks: epBackups } : {}),
      };
    })
    .filter((item) => Boolean(item.videoUrlSubtitled || item.videoUrlDubbed))
    .slice(0, 100);
}

function pickPrimaryClipUrl(
  subUrl: string,
  dubUrl: string,
  episodes: SeriesEpisodeItem[],
  fallbackUrl: string
): string {
  if (subUrl) return subUrl;
  if (dubUrl) return dubUrl;
  for (const ep of episodes) {
    if (ep.videoUrlSubtitled) return ep.videoUrlSubtitled;
    if (ep.videoUrlDubbed) return ep.videoUrlDubbed;
  }
  return fallbackUrl;
}

export async function createClip(input: ClipInput, authorId: string): Promise<string> {
  const subUrl = normalizeOptionalVideoUrl(input.videoUrlSubtitled);
  const dubUrl = normalizeOptionalVideoUrl(input.videoUrlDubbed);
  const backupLinks = sanitizeBackupLinks(input.backupLinks);
  const episodes = sanitizeEpisodes(input.episodes);
  const primaryRaw = pickPrimaryClipUrl(subUrl, dubUrl, episodes, input.videoUrl);
  const parsed = parseVideoLink(primaryRaw);
  const clipId = makeDocId('clip');
  const payload = {
    title: clampString(input.title, 160),
    ...(input.originalTitle?.trim() ? { originalTitle: clampString(input.originalTitle, 160) } : {}),
    productionType: input.productionType === 'serie' ? 'serie' : 'filme',
    seasonEpisode: clampString(input.seasonEpisode, 40),
    videoUrl: clampString(parsed.isValid ? parsed.normalizedUrl : primaryRaw, 600),
    videoSource: parsed.source,
    videoUrlSubtitled: subUrl,
    videoUrlDubbed: dubUrl,
    ...(backupLinks.length > 0 ? { backupLinks } : {}),
    episodes,
    driveFileId: clampString(parsed.driveFileId || '', 128),
    posterUrl: sanitizePosterUrl(input.posterUrl),
    description: clampString(input.description, 1200),
    characters: clampString(input.characters, 300),
    categoryIds: sanitizeCategoryIds(input.categoryIds),
    representation: clampString(input.representation || 'Representatividade LGBTQIAPN+', 120),
    year: clampString(input.year, 10),
    duration: clampString(input.duration, 20),
    curatorNote: clampString(input.curatorNote, 400),
    ...(input.country?.trim() ? { country: clampString(input.country, 80) } : {}),
    ...(input.endingType && input.endingType !== 'none' ? { endingType: input.endingType } : {}),
    ...(input.isUpcoming ? { isUpcoming: true } : {}),
    ...(input.releaseDate?.trim() ? { releaseDate: clampString(input.releaseDate, 40) } : {}),
    embeddable: Boolean(parsed.embeddable),
    isFeatured: Boolean(input.isFeatured),
    isDemo: Boolean(input.isDemo),
    ...(hasContentWarning(input.contentWarning) || (input.contentWarningNote || '').trim()
      ? {
          contentWarning: normalizeContentWarning(input.contentWarning),
          contentWarningNote: clampString(input.contentWarningNote, 160),
        }
      : {}),
    authorId: clampString(authorId, 128),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'clips', clipId), payload);
    return clipId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `clips/${clipId}`);
  }
}

export async function updateClip(
  clipId: string,
  input: ClipInput,
  existingClip?: Partial<ClipItem> | null
): Promise<void> {
  const subUrl = normalizeOptionalVideoUrl(input.videoUrlSubtitled);
  const dubUrl = normalizeOptionalVideoUrl(input.videoUrlDubbed);
  const backupLinks = sanitizeBackupLinks(input.backupLinks);
  const shouldIncludeBackupLinks =
    backupLinks.length > 0 || Boolean(existingClip?.backupLinks && existingClip.backupLinks.length > 0);
  const episodes = sanitizeEpisodes(input.episodes);
  const primaryRaw = pickPrimaryClipUrl(subUrl, dubUrl, episodes, input.videoUrl);
  const parsed = parseVideoLink(primaryRaw);
  const normalizedWarning = normalizeContentWarning(input.contentWarning);
  const cleanWarningNote = clampString(input.contentWarningNote, 160);
  const cleanCountry = clampString(input.country, 80);
  const cleanReleaseDate = clampString(input.releaseDate, 40);
  const normalizedEnding =
    input.endingType === 'happy' ||
    input.endingType === 'bittersweet' ||
    input.endingType === 'open' ||
    input.endingType === 'tragic'
      ? input.endingType
      : ('none' as const);
  const shouldIncludeEnding =
    normalizedEnding !== 'none' ||
    Boolean(existingClip?.endingType && existingClip.endingType !== 'none');
  const shouldIncludeCountry = Boolean(cleanCountry || existingClip?.country);
  const shouldIncludeUpcoming = Boolean(input.isUpcoming || existingClip?.isUpcoming);
  const shouldIncludeReleaseDate = Boolean(cleanReleaseDate || existingClip?.releaseDate);
  const shouldIncludeWarning =
    hasContentWarning(normalizedWarning) ||
    Boolean(cleanWarningNote) ||
    hasContentWarning(existingClip?.contentWarning) ||
    Boolean(existingClip?.contentWarningNote);

  const payload = {
    title: clampString(input.title, 160),
    ...(input.originalTitle?.trim() ? { originalTitle: clampString(input.originalTitle, 160) } : {}),
    productionType: input.productionType === 'serie' ? 'serie' : 'filme',
    seasonEpisode: clampString(input.seasonEpisode, 40),
    videoUrl: clampString(parsed.isValid ? parsed.normalizedUrl : primaryRaw, 600),
    videoSource: parsed.source,
    videoUrlSubtitled: subUrl,
    videoUrlDubbed: dubUrl,
    ...(shouldIncludeBackupLinks ? { backupLinks } : {}),
    episodes,
    driveFileId: clampString(parsed.driveFileId || '', 128),
    posterUrl: sanitizePosterUrl(input.posterUrl),
    description: clampString(input.description, 1200),
    characters: clampString(input.characters, 300),
    categoryIds: sanitizeCategoryIds(input.categoryIds),
    representation: clampString(input.representation || 'Representatividade LGBTQIAPN+', 120),
    year: clampString(input.year, 10),
    duration: clampString(input.duration, 20),
    curatorNote: clampString(input.curatorNote, 400),
    ...(shouldIncludeCountry ? { country: cleanCountry } : {}),
    ...(shouldIncludeEnding ? { endingType: normalizedEnding } : {}),
    ...(shouldIncludeUpcoming ? { isUpcoming: Boolean(input.isUpcoming) } : {}),
    ...(shouldIncludeReleaseDate ? { releaseDate: cleanReleaseDate } : {}),
    embeddable: Boolean(parsed.embeddable),
    isFeatured: Boolean(input.isFeatured),
    isDemo: Boolean(input.isDemo),
    ...(shouldIncludeWarning
      ? {
          contentWarning: hasContentWarning(normalizedWarning) ? normalizedWarning : 'none',
          contentWarningNote: cleanWarningNote,
        }
      : {}),
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'clips', clipId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `clips/${clipId}`);
  }
}

export async function deleteClip(clipId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'clips', clipId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `clips/${clipId}`);
  }
}

export async function syncOriginalTitlesToFirestore(
  clips: ClipItem[],
  onProgress?: (current: number, total: number, title: string) => void
): Promise<{ updated: number; failed: number; errorSample?: string }> {
  const candidates = clips
    .map((clip) => ({
      clip,
      originalTitle: resolveOriginalTitle(clip),
    }))
    .filter((entry) => Boolean(entry.originalTitle));

  let updated = 0;
  let failed = 0;
  let errorSample: string | undefined;

  for (let i = 0; i < candidates.length; i += 1) {
    const { clip, originalTitle } = candidates[i];
    onProgress?.(i + 1, candidates.length, clip.title);
    try {
      await updateDoc(doc(db, 'clips', clip.id), {
        originalTitle: clampString(originalTitle, 160),
        updatedAt: serverTimestamp(),
      });
      updated += 1;
    } catch (err) {
      failed += 1;
      if (!errorSample) {
        errorSample = formatFirestoreWriteError(err, 'Falha ao atualizar título original.');
      }
      console.warn(`Could not sync originalTitle for ${clip.id}:`, err);
    }
  }

  return { updated, failed, errorSample };
}

export interface RecommendationInput {
  title: string;
  productionType: ProductionType;
  year: string;
  posterUrl: string;
  synopsis: string;
  representation: string;
  curatorReview: string;
  rating: string;
  categoryIds: string[];
  externalUrl: string;
  isFeatured: boolean;
  isDemo: boolean;
  contentWarning?: ContentWarningType;
  contentWarningNote?: string;
}

export async function createRecommendation(
  input: RecommendationInput,
  authorId: string
): Promise<string> {
  const recId = makeDocId('rec');
  const payload = {
    title: clampString(input.title, 160),
    productionType: input.productionType === 'serie' ? 'serie' : 'filme',
    year: clampString(input.year, 10),
    posterUrl: sanitizePosterUrl(input.posterUrl),
    synopsis: clampString(input.synopsis, 800),
    representation: clampString(input.representation, 160),
    curatorReview: clampString(input.curatorReview, 800),
    rating: clampString(input.rating, 30),
    categoryIds: sanitizeCategoryIds(input.categoryIds),
    externalUrl: clampString(input.externalUrl, 600),
    isFeatured: Boolean(input.isFeatured),
    isDemo: Boolean(input.isDemo),
    ...(hasContentWarning(input.contentWarning) || (input.contentWarningNote || '').trim()
      ? {
          contentWarning: normalizeContentWarning(input.contentWarning),
          contentWarningNote: clampString(input.contentWarningNote, 160),
        }
      : {}),
    authorId: clampString(authorId, 128),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'recommendations', recId), payload);
    return recId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `recommendations/${recId}`);
  }
}

export async function updateRecommendation(
  recId: string,
  input: RecommendationInput
): Promise<void> {
  const normalizedWarning = normalizeContentWarning(input.contentWarning);
  const cleanWarningNote = clampString(input.contentWarningNote, 160);
  const payload = {
    title: clampString(input.title, 160),
    productionType: input.productionType === 'serie' ? 'serie' : 'filme',
    year: clampString(input.year, 10),
    posterUrl: sanitizePosterUrl(input.posterUrl),
    synopsis: clampString(input.synopsis, 800),
    representation: clampString(input.representation, 160),
    curatorReview: clampString(input.curatorReview, 800),
    rating: clampString(input.rating, 30),
    categoryIds: sanitizeCategoryIds(input.categoryIds),
    externalUrl: clampString(input.externalUrl, 600),
    isFeatured: Boolean(input.isFeatured),
    isDemo: Boolean(input.isDemo),
    ...(hasContentWarning(normalizedWarning) || cleanWarningNote
      ? {
          contentWarning: normalizedWarning,
          contentWarningNote: cleanWarningNote,
        }
      : {
          contentWarning: 'none' as const,
          contentWarningNote: '',
        }),
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'recommendations', recId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `recommendations/${recId}`);
  }
}

export async function deleteRecommendation(recId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'recommendations', recId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `recommendations/${recId}`);
  }
}

export async function saveCategory(input: {
  id?: string;
  name: string;
  description: string;
  order: number;
}): Promise<string> {
  const slug = slugifyCategory(input.name);
  const categoryId = input.id || slug || makeDocId('cat');
  const orderValue = Math.max(0, Math.min(1000, Math.round(Number(input.order) || 0)));

  try {
    if (input.id) {
      await updateDoc(doc(db, 'categories', categoryId), {
        name: clampString(input.name, 80),
        slug: clampString(slug || categoryId, 80),
        description: clampString(input.description, 280),
        order: orderValue,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'categories', categoryId), {
        name: clampString(input.name, 80),
        slug: clampString(slug || categoryId, 80),
        description: clampString(input.description, 280),
        order: orderValue,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return categoryId;
  } catch (error) {
    handleFirestoreError(
      error,
      input.id ? OperationType.UPDATE : OperationType.CREATE,
      `categories/${categoryId}`
    );
  }
}

export async function deleteCategory(categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${categoryId}`);
  }
}

export async function saveSiteSettings(settings: SiteSettings): Promise<void> {
  const payload = {
    heroClipId: clampString(settings.heroClipId, 128),
    heroTagline: clampString(settings.heroTagline, 240),
    heroDescription: clampString(settings.heroDescription, 400),
    whatsappUrl: clampString(settings.whatsappUrl, 300),
    instagramUrl: clampString(settings.instagramUrl, 300),
    xUrl: clampString(settings.xUrl, 300),
    tiktokUrl: clampString(settings.tiktokUrl, 300),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'settings', 'site'), payload, { merge: false });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/site');
  }
}

export async function seedDefaultCategoriesToFirestore(): Promise<void> {
  const batch = writeBatch(db);
  for (const cat of DEFAULT_CATEGORIES) {
    batch.set(doc(db, 'categories', cat.id), {
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      order: cat.order,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'categories');
  }
}

const CLIENT_FOLDER_CACHE_TTL_MS = 5 * 60 * 1000;
const clientFolderCache = new Map<
  string,
  { expiresAt: number; payload: DriveFolderItemsResult }
>();

function cacheFolderResult(folderId: string, payload: DriveFolderItemsResult): void {
  if (payload.status === 'unknown') return;
  if (clientFolderCache.size >= 100) {
    const firstKey = clientFolderCache.keys().next().value;
    if (firstKey) clientFolderCache.delete(firstKey);
  }
  clientFolderCache.set(folderId, {
    expiresAt: Date.now() + CLIENT_FOLDER_CACHE_TTL_MS,
    payload,
  });
}

let serverFolderApiAvailable: boolean | null = null;
let staticFolderCachePromise: Promise<Record<string, DriveFolderItemsResult>> | null = null;

export function resetStaticDriveFolderCache(): void {
  staticFolderCachePromise = null;
}

async function loadStaticDriveFolderCache(): Promise<Record<string, DriveFolderItemsResult>> {
  if (!staticFolderCachePromise) {
    staticFolderCachePromise = fetch(`/drive-folders-cache.json?t=${Date.now()}`, {
      cache: 'no-store',
    })
      .then(async (res) => {
        if (!res.ok || !isJsonContentType(res.headers.get('content-type'))) {
          staticFolderCachePromise = null;
          return {};
        }
        const json = (await res.json().catch(() => null)) as Record<string, DriveFolderItemsResult> | null;
        if (!json || typeof json !== 'object') {
          staticFolderCachePromise = null;
          return {};
        }
        return json;
      })
      .catch(() => {
        staticFolderCachePromise = null;
        return {};
      });
  }
  return staticFolderCachePromise;
}

export type ServerFolderExtractOutcome =
  | { status: 'ok'; result: DriveFolderItemsResult }
  | { status: 'unavailable' };

export async function extractDriveFolderViaServer(
  folderId: string
): Promise<ServerFolderExtractOutcome> {
  const cleanId = folderId.trim();
  if (!isValidDriveFolderId(cleanId)) {
    return {
      status: 'ok',
      result: buildDriveFolderFallbackResult(
        cleanId,
        'not_found',
        'ID da pasta inválido.'
      ),
    };
  }

  if (serverFolderApiAvailable !== false) {
    try {
      const response = await fetch(
        `/api/drive/folder-items?folderId=${encodeURIComponent(cleanId)}`
      );
      if (response.ok && isJsonContentType(response.headers.get('content-type'))) {
        serverFolderApiAvailable = true;
        const payload = (await response.json()) as DriveFolderItemsResult;
        cacheFolderResult(cleanId, payload);
        return { status: 'ok', result: payload };
      }
      serverFolderApiAvailable = false;
    } catch {
      serverFolderApiAvailable = false;
    }
  }

  // Fallback estático para acervoqueer.site (sem servidor Express):
  // permite puxar vídeos de pastas já indexadas direto no site.
  const staticCache = await loadStaticDriveFolderCache();
  const staticEntry = staticCache[cleanId];
  if (
    staticEntry &&
    staticEntry.status === 'ok' &&
    Array.isArray(staticEntry.videos) &&
    staticEntry.videos.length > 0
  ) {
    cacheFolderResult(cleanId, staticEntry);
    return { status: 'ok', result: staticEntry };
  }

  return { status: 'unavailable' };
}

async function checkDriveLinkLocally(url: string): Promise<DriveCheckResult> {
  const parsed = parseVideoLink(url);
  if (!parsed.isValid) {
    return {
      status: 'invalid_link',
      fileId: null,
      embedUrl: null,
      contentType: null,
      message: parsed.errorMessage || 'Link inválido. Confira o endereço informado.',
    };
  }

  if (parsed.isFolder && parsed.driveFileId) {
    const staticCache = await loadStaticDriveFolderCache();
    const cached = staticCache[parsed.driveFileId];
    if (cached && cached.status === 'ok' && Array.isArray(cached.videos) && cached.videos.length > 0) {
      return {
        status: 'accessible',
        fileId: parsed.driveFileId,
        embedUrl: parsed.embedUrl,
        contentType: 'folder',
        message: `Pasta válida! ${cached.videos.length} vídeo(s) prontos para o player do site.`,
      };
    }
    return {
      status: 'accessible',
      fileId: parsed.driveFileId,
      embedUrl: parsed.embedUrl,
      contentType: 'folder',
      message:
        'Formato de pasta válido! Se for uma pasta nova, cole o link direto do vídeo ou adicione os episódios separados abaixo para tocar no player do site.',
    };
  }

  return {
    status: 'accessible',
    fileId: parsed.driveFileId,
    embedUrl: parsed.embedUrl,
    contentType: 'video',
    message: 'Link válido e pronto para reprodução no player do site.',
  };
}

export async function checkDriveLinkPermission(url: string): Promise<DriveCheckResult> {
  if (serverFolderApiAvailable === false) {
    return checkDriveLinkLocally(url);
  }
  try {
    const response = await fetch('/api/drive/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });

    if (!response.ok || !isJsonContentType(response.headers.get('content-type'))) {
      serverFolderApiAvailable = false;
      return checkDriveLinkLocally(url);
    }

    serverFolderApiAvailable = true;
    return (await response.json()) as DriveCheckResult;
  } catch {
    serverFolderApiAvailable = false;
    return checkDriveLinkLocally(url);
  }
}

export async function fetchDriveFolderItems(
  folderId: string,
  options?: { bypassCache?: boolean }
): Promise<DriveFolderItemsResult> {
  const cleanId = folderId.trim();
  if (!isValidDriveFolderId(cleanId)) {
    return buildDriveFolderFallbackResult(
      cleanId,
      'not_found',
      'ID da pasta inválido.'
    );
  }

  if (!options?.bypassCache) {
    const cached = clientFolderCache.get(cleanId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.payload;
    }
  }

  const serverOutcome = await extractDriveFolderViaServer(cleanId);
  if (serverOutcome.status === 'ok') {
    return serverOutcome.result;
  }

  return buildDriveFolderFallbackResult(
    cleanId,
    'unknown',
    'Exibindo lista de episódios.'
  );
}

export async function fetchUserWatchHistory(uid: string): Promise<WatchHistoryEntry[]> {
  if (!uid) return [];
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'watchHistory'), limit(MAX_WATCH_HISTORY))
    );
    const items: WatchHistoryEntry[] = [];
    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      const clipId = typeof data.clipId === 'string' && data.clipId ? data.clipId : d.id;
      const watchedAt = toMs(data.updatedAt);
      const entry: WatchHistoryEntry = { clipId, watchedAt };
      if (typeof data.stoppedAtSec === 'number' && Number.isFinite(data.stoppedAtSec) && data.stoppedAtSec > 0) {
        entry.stoppedAtSec = Math.floor(data.stoppedAtSec);
      }
      if (typeof data.durationSec === 'number' && Number.isFinite(data.durationSec) && data.durationSec > 0) {
        entry.durationSec = Math.floor(data.durationSec);
      }
      items.push(entry);
    }
    return items.sort((a, b) => b.watchedAt - a.watchedAt).slice(0, MAX_WATCH_HISTORY);
  } catch (err) {
    console.warn('Could not load user watch history:', err);
    return [];
  }
}

export async function saveUserWatchProgress(
  uid: string,
  entry: WatchHistoryEntry
): Promise<void> {
  if (!uid || !entry.clipId) return;
  try {
    const payload: Record<string, unknown> = {
      clipId: clampString(entry.clipId, 128),
      stoppedAtSec:
        typeof entry.stoppedAtSec === 'number' && Number.isFinite(entry.stoppedAtSec) && entry.stoppedAtSec >= 0
          ? Math.min(86400, Math.floor(entry.stoppedAtSec))
          : 0,
      durationSec:
        typeof entry.durationSec === 'number' && Number.isFinite(entry.durationSec) && entry.durationSec >= 0
          ? Math.min(86400, Math.floor(entry.durationSec))
          : 0,
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', uid, 'watchHistory', entry.clipId), payload);
  } catch (err) {
    console.warn('Could not save user watch progress:', err);
  }
}

export async function deleteUserWatchProgress(uid: string, clipId: string): Promise<void> {
  if (!uid || !clipId) return;
  try {
    await deleteDoc(doc(db, 'users', uid, 'watchHistory', clipId));
  } catch (err) {
    console.warn('Could not delete user watch progress:', err);
  }
}

export async function clearUserWatchHistory(uid: string): Promise<void> {
  if (!uid) return;
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'watchHistory'), limit(MAX_WATCH_HISTORY))
    );
    if (snap.empty) return;
    const batch = writeBatch(db);
    for (const d of snap.docs) {
      batch.delete(d.ref);
    }
    await batch.commit();
  } catch (err) {
    console.warn('Could not clear user watch history:', err);
  }
}

export interface LegacyMigrationResult {
  clipsImported: number;
  recsImported: number;
  categoriesImported: number;
  settingsImported: boolean;
  skippedExisting: number;
}

export async function importCatalogFromLegacyDb(
  authorId: string
): Promise<LegacyMigrationResult> {
  const { legacyDb, cleanup } = createLegacyFirestoreSession();
  const result: LegacyMigrationResult = {
    clipsImported: 0,
    recsImported: 0,
    categoriesImported: 0,
    settingsImported: false,
    skippedExisting: 0,
  };

  try {
    const [
      oldClipsSnap,
      oldRecsSnap,
      oldCatsSnap,
      oldSettingsSnap,
      newClipsSnap,
      newRecsSnap,
      newCatsSnap,
      newSettingsSnap,
    ] = await Promise.all([
      getDocs(query(collection(legacyDb, 'clips'), limit(120))),
      getDocs(query(collection(legacyDb, 'recommendations'), limit(80))),
      getDocs(query(collection(legacyDb, 'categories'), limit(40))),
      getDoc(doc(legacyDb, 'settings', 'site')),
      getDocs(query(collection(db, 'clips'), limit(120))),
      getDocs(query(collection(db, 'recommendations'), limit(80))),
      getDocs(query(collection(db, 'categories'), limit(40))),
      getDoc(doc(db, 'settings', 'site')),
    ]);

    const existingClipIds = new Set(newClipsSnap.docs.map((d) => d.id));
    const existingRecIds = new Set(newRecsSnap.docs.map((d) => d.id));
    const existingCatIds = new Set(newCatsSnap.docs.map((d) => d.id));

    for (const d of oldCatsSnap.docs) {
      if (existingCatIds.has(d.id)) {
        result.skippedExisting += 1;
        continue;
      }
      const data = d.data() as Record<string, unknown>;
      const slug = slugifyCategory(String(data.slug || data.name || d.id)) || d.id.toLowerCase().replace(/[^a-z0-9-]/g, '-');
      const orderNum = Math.max(0, Math.min(1000, Math.round(Number(data.order) || 0)));
      await setDoc(doc(db, 'categories', d.id), {
        name: clampString(String(data.name || slug), 80) || slug,
        slug: clampString(slug, 80),
        description: clampString(typeof data.description === 'string' ? data.description : '', 280),
        order: orderNum,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      result.categoriesImported += 1;
    }

    for (const d of oldClipsSnap.docs) {
      if (existingClipIds.has(d.id)) {
        result.skippedExisting += 1;
        continue;
      }
      const data = d.data() as Record<string, unknown>;
      const rawUrl = clampString(typeof data.videoUrl === 'string' ? data.videoUrl : '', 600);
      const parsed = parseVideoLink(rawUrl);
      const episodesRaw = Array.isArray(data.episodes)
        ? (data.episodes as SeriesEpisodeItem[])
        : [];
      const episodes = sanitizeEpisodes(episodesRaw);
      await setDoc(doc(db, 'clips', d.id), {
        title: clampString(typeof data.title === 'string' ? data.title : '', 160) || 'Sem título',
        productionType: data.productionType === 'serie' ? 'serie' : 'filme',
        seasonEpisode: clampString(typeof data.seasonEpisode === 'string' ? data.seasonEpisode : '', 40),
        videoUrl: clampString(parsed.isValid ? parsed.normalizedUrl : rawUrl, 600) || 'https://drive.google.com',
        videoSource:
          data.videoSource === 'gdrive' ||
          data.videoSource === 'youtube' ||
          data.videoSource === 'vimeo' ||
          data.videoSource === 'external'
            ? data.videoSource
            : parsed.source,
        videoUrlSubtitled: clampString(typeof data.videoUrlSubtitled === 'string' ? data.videoUrlSubtitled : '', 600),
        videoUrlDubbed: clampString(typeof data.videoUrlDubbed === 'string' ? data.videoUrlDubbed : '', 600),
        ...(sanitizeBackupLinks(data.backupLinks as VideoBackupLink[] | undefined).length > 0
          ? { backupLinks: sanitizeBackupLinks(data.backupLinks as VideoBackupLink[] | undefined) }
          : {}),
        episodes,
        driveFileId: clampString(typeof data.driveFileId === 'string' ? data.driveFileId : parsed.driveFileId || '', 128),
        posterUrl: sanitizePosterUrl(typeof data.posterUrl === 'string' ? data.posterUrl : ''),
        description: clampString(typeof data.description === 'string' ? data.description : '', 1200) || 'Sem descrição.',
        characters: clampString(typeof data.characters === 'string' ? data.characters : '', 300),
        categoryIds: sanitizeCategoryIds(
          Array.isArray(data.categoryIds) ? data.categoryIds.map((c) => String(c)) : []
        ),
        representation:
          clampString(typeof data.representation === 'string' ? data.representation : '', 120) ||
          'Representatividade LGBTQIAPN+',
        year: clampString(typeof data.year === 'string' ? data.year : '', 10),
        duration: clampString(typeof data.duration === 'string' ? data.duration : '', 20),
        curatorNote: clampString(typeof data.curatorNote === 'string' ? data.curatorNote : '', 400),
        embeddable: Boolean(data.embeddable),
        isFeatured: Boolean(data.isFeatured),
        isDemo: Boolean(data.isDemo),
        authorId: clampString(authorId, 128),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      result.clipsImported += 1;
    }

    for (const d of oldRecsSnap.docs) {
      if (existingRecIds.has(d.id)) {
        result.skippedExisting += 1;
        continue;
      }
      const data = d.data() as Record<string, unknown>;
      await setDoc(doc(db, 'recommendations', d.id), {
        title: clampString(typeof data.title === 'string' ? data.title : '', 160) || 'Sem título',
        productionType: data.productionType === 'serie' ? 'serie' : 'filme',
        year: clampString(typeof data.year === 'string' ? data.year : '', 10) || '—',
        posterUrl: sanitizePosterUrl(typeof data.posterUrl === 'string' ? data.posterUrl : ''),
        synopsis: clampString(typeof data.synopsis === 'string' ? data.synopsis : '', 800) || 'Sem sinopse.',
        representation:
          clampString(typeof data.representation === 'string' ? data.representation : '', 160) ||
          'Representatividade LGBTQIAPN+',
        curatorReview:
          clampString(typeof data.curatorReview === 'string' ? data.curatorReview : '', 800) || 'Indicação do acervo.',
        rating: clampString(typeof data.rating === 'string' ? data.rating : '', 30),
        categoryIds: sanitizeCategoryIds(
          Array.isArray(data.categoryIds) ? data.categoryIds.map((c) => String(c)) : []
        ),
        externalUrl: clampString(typeof data.externalUrl === 'string' ? data.externalUrl : '', 600),
        isFeatured: Boolean(data.isFeatured),
        isDemo: Boolean(data.isDemo),
        authorId: clampString(authorId, 128),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      result.recsImported += 1;
    }

    if (oldSettingsSnap.exists() && !newSettingsSnap.exists()) {
      const data = oldSettingsSnap.data() as Record<string, unknown>;
      await setDoc(doc(db, 'settings', 'site'), {
        heroClipId: clampString(typeof data.heroClipId === 'string' ? data.heroClipId : '', 128),
        heroTagline: clampString(typeof data.heroTagline === 'string' ? data.heroTagline : '', 240),
        heroDescription: clampString(typeof data.heroDescription === 'string' ? data.heroDescription : '', 400),
        whatsappUrl: clampString(typeof data.whatsappUrl === 'string' ? data.whatsappUrl : '', 300),
        instagramUrl: clampString(typeof data.instagramUrl === 'string' ? data.instagramUrl : '', 300),
        xUrl: clampString(typeof data.xUrl === 'string' ? data.xUrl : '', 300),
        tiktokUrl: clampString(typeof data.tiktokUrl === 'string' ? data.tiktokUrl : '', 300),
        updatedAt: serverTimestamp(),
      });
      result.settingsImported = true;
    }

    return result;
  } finally {
    await cleanup().catch(() => {
      // Ignore cleanup errors for temporary migration app
    });
  }
}

export interface TitleSuggestionInput {
  title: string;
  productionType: ProductionType;
  note?: string;
  contact?: string;
}

function mapSuggestionDoc(id: string, data: Record<string, unknown>): TitleSuggestionItem {
  return {
    id,
    title: String(data.title || ''),
    productionType: data.productionType === 'serie' ? 'serie' : 'filme',
    note: typeof data.note === 'string' ? data.note : '',
    contact: typeof data.contact === 'string' ? data.contact : '',
    status: data.status === 'added' ? 'added' : 'pending',
    createdAtMs: toMs(data.createdAt),
    updatedAtMs: toMs(data.updatedAt),
  };
}

export async function createTitleSuggestion(input: TitleSuggestionInput): Promise<string> {
  const title = clampString(input.title, 160);
  if (title.length < 2) {
    throw new Error('Informe o nome do filme ou série (pelo menos 2 caracteres).');
  }
  const suggestionId = makeDocId('sug');
  const note = clampString(input.note, 400);
  const contact = clampString(input.contact, 120);

  const payload = {
    title,
    productionType: input.productionType === 'serie' ? 'serie' : 'filme',
    ...(note ? { note } : {}),
    ...(contact ? { contact } : {}),
    status: 'pending' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'suggestions', suggestionId), payload);
    return suggestionId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `suggestions/${suggestionId}`);
  }
}

export async function fetchTitleSuggestions(): Promise<TitleSuggestionItem[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'suggestions'), limit(100))
    ).catch((error) => {
      handleFirestoreError(error, OperationType.LIST, 'suggestions');
    });
    return snap.docs
      .map((d) => mapSuggestionDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    console.warn('Could not load suggestions from Firestore:', error);
    throw error;
  }
}

export async function updateTitleSuggestionStatus(
  suggestionId: string,
  status: TitleSuggestionStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'suggestions', suggestionId), {
      status: status === 'added' ? 'added' : 'pending',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `suggestions/${suggestionId}`);
  }
}

export async function deleteTitleSuggestion(suggestionId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'suggestions', suggestionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `suggestions/${suggestionId}`);
  }
}

export interface VideoReportInput {
  clipId: string;
  clipTitle: string;
  productionType: ProductionType;
  episodeLabel?: string;
  reason: VideoReportReason;
  details?: string;
  contact?: string;
}

function mapVideoReportDoc(id: string, data: Record<string, unknown>): VideoReportItem {
  const reason: VideoReportReason = isValidReportReason(data.reason) ? data.reason : 'other';
  return {
    id,
    clipId: typeof data.clipId === 'string' ? data.clipId : '',
    clipTitle: typeof data.clipTitle === 'string' ? data.clipTitle : '',
    productionType: data.productionType === 'serie' ? 'serie' : 'filme',
    episodeLabel: typeof data.episodeLabel === 'string' ? data.episodeLabel : '',
    reason,
    details: typeof data.details === 'string' ? data.details : '',
    contact: typeof data.contact === 'string' ? data.contact : '',
    status: data.status === 'resolved' ? 'resolved' : 'open',
    createdAtMs: toMs(data.createdAt),
    updatedAtMs: toMs(data.updatedAt),
  };
}

export async function createVideoReport(input: VideoReportInput): Promise<string> {
  const validated = validateVideoReportInput(input);
  if (!validated.ok) {
    throw new Error(validated.error);
  }
  const reportId = makeDocId('rep');
  const { clipId, clipTitle, productionType, episodeLabel, reason, details, contact } = validated.data;

  const payload = {
    clipId,
    clipTitle,
    productionType,
    ...(episodeLabel ? { episodeLabel } : {}),
    reason,
    ...(details ? { details } : {}),
    ...(contact ? { contact } : {}),
    status: 'open' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'reports', reportId), payload);
    return reportId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reports/${reportId}`);
  }
}

export async function fetchVideoReports(): Promise<VideoReportItem[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'reports'), limit(120))
    ).catch((error) => {
      handleFirestoreError(error, OperationType.LIST, 'reports');
    });
    return snap.docs
      .map((d) => mapVideoReportDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    console.warn('Could not load video reports from Firestore:', error);
    throw error;
  }
}

export async function updateVideoReportStatus(
  reportId: string,
  status: VideoReportStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status: status === 'resolved' ? 'resolved' : 'open',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${reportId}`);
  }
}

export async function deleteVideoReport(reportId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'reports', reportId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `reports/${reportId}`);
  }
}

export async function fetchUserLibrary(uid: string): Promise<UserLibraryState | null> {
  if (!uid) return null;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'preferences', 'library'));
    if (!snap.exists()) return null;
    return sanitizeLibraryState(snap.data());
  } catch {
    return null;
  }
}

export async function saveUserLibrary(uid: string, state: UserLibraryState): Promise<void> {
  if (!uid) return;
  try {
    await setDoc(doc(db, 'users', uid, 'preferences', 'library'), {
      favorites: state.favorites.slice(0, 300),
      watchLater: state.watchLater.slice(0, 300),
      watched: state.watched.slice(0, 300),
      ratings: state.ratings,
      customLists: state.customLists.slice(0, 20),
      searchHistory: state.searchHistory.slice(0, 25),
      readNotificationIds: state.readNotificationIds.slice(0, 250),
      notificationPrefs: state.notificationPrefs,
      updatedAtMs: state.updatedAtMs || Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Graceful fallback when Firestore rules are not yet published
  }
}

export async function fetchClipEngagements(options?: {
  throwOnError?: boolean;
}): Promise<ClipEngagementItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'clipEngagement'), limit(300)));
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          clipId: typeof data.clipId === 'string' ? data.clipId : '',
          uid: typeof data.uid === 'string' ? data.uid : '',
          favorite: Boolean(data.favorite),
          watched: Boolean(data.watched),
          rating:
            typeof data.rating === 'number' && Number.isFinite(data.rating)
              ? Math.max(0, Math.min(10, Math.round(data.rating)))
              : null,
          updatedAtMs: toMs(data.updatedAt),
        };
      })
      .filter((item) => Boolean(item.clipId));
  } catch (err) {
    if (options?.throwOnError) throw err;
    return [];
  }
}

export async function upsertClipEngagement(
  uid: string,
  clipId: string,
  payload: { favorite: boolean; watched: boolean; rating: number | null }
): Promise<void> {
  if (!uid || !clipId) return;
  const engagementId = `${clipId}_${uid}`.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!payload.favorite && !payload.watched && payload.rating === null) {
    try {
      await deleteDoc(doc(db, 'clipEngagement', engagementId));
    } catch {
      // Ignore if not found or rules pending
    }
    return;
  }
  try {
    await setDoc(doc(db, 'clipEngagement', engagementId), {
      clipId: clampString(clipId, 128),
      uid: clampString(uid, 128),
      favorite: Boolean(payload.favorite),
      watched: Boolean(payload.watched),
      rating:
        payload.rating === null || !Number.isFinite(payload.rating)
          ? null
          : Math.max(0, Math.min(10, Math.round(payload.rating))),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Graceful fallback when Firestore rules are not yet published
  }
}

function mapNotificationDoc(id: string, data: Record<string, unknown>): AppNotificationItem {
  const rawKind = data.kind;
  const kind: NotificationKind =
    rawKind === 'new_title' ||
    rawKind === 'release' ||
    rawKind === 'update' ||
    rawKind === 'announcement' ||
    rawKind === 'editorial'
      ? rawKind
      : 'announcement';

  return {
    id,
    title: String(data.title || ''),
    message: String(data.message || ''),
    kind,
    clipId: typeof data.clipId === 'string' && data.clipId ? data.clipId : undefined,
    href: typeof data.href === 'string' && data.href ? data.href : undefined,
    source: 'admin',
    createdAtMs: toMs(data.createdAt),
  };
}

export async function fetchNotifications(options?: {
  throwOnError?: boolean;
}): Promise<AppNotificationItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'notifications'), limit(60)));
    return snap.docs
      .map((d) => mapNotificationDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (err) {
    if (options?.throwOnError) throw err;
    return [];
  }
}

export interface NotificationInput {
  title: string;
  message: string;
  kind: NotificationKind;
  clipId?: string;
  href?: string;
}

export async function createNotification(input: NotificationInput): Promise<string> {
  const notifId = makeDocId('notif');
  const payload = {
    title: clampString(input.title, 140),
    message: clampString(input.message, 600),
    kind: input.kind,
    ...(input.clipId?.trim() ? { clipId: clampString(input.clipId, 128) } : {}),
    ...(input.href?.trim() ? { href: clampString(input.href, 300) } : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'notifications', notifId), payload);
    return notifId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `notifications/${notifId}`);
  }
}

export async function deleteNotification(notifId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'notifications', notifId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `notifications/${notifId}`);
  }
}

export { limit, orderBy };
