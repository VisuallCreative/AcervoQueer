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
  FIREBASE_CONFIG,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  CategoryItem,
  ClipItem,
  DriveCheckResult,
  DriveFolderItemsResult,
  ProductionType,
  RecommendationItem,
  SeriesEpisodeItem,
  SiteSettings,
  TitleSuggestionItem,
  TitleSuggestionStatus,
} from '../types';
import {
  ContentWarningType,
  hasContentWarning,
  normalizeContentWarning,
} from '../utils/contentWarning';
import {
  buildDriveFileMetaUrl,
  buildDriveFolderFallbackResult,
  buildDriveFolderListUrl,
  classifyDriveApiError,
  dedupeDriveVideos,
  isJsonContentType,
  isValidDriveFolderId,
  parseDriveApiFileList,
} from '../utils/driveFolderApi';
import { isValidPosterDataUrl, MAX_POSTER_DATA_URL_LENGTH } from '../utils/imageUpload';
import { buildDriveCheckMessage, parseVideoLink, slugifyCategory } from '../utils/videoParser';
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
  return {
    id,
    title: String(data.title || ''),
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
    episodes: Array.isArray(data.episodes)
      ? data.episodes
          .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
          .map((item, idx) => ({
            id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `ep-${idx + 1}`,
            season: typeof item.season === 'string' ? item.season : '',
            episode: typeof item.episode === 'string' ? item.episode : '',
            title: typeof item.title === 'string' ? item.title : '',
            videoUrlSubtitled: typeof item.videoUrlSubtitled === 'string' ? item.videoUrlSubtitled : '',
            videoUrlDubbed: typeof item.videoUrlDubbed === 'string' ? item.videoUrlDubbed : '',
          }))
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

export async function fetchClips(): Promise<ClipItem[]> {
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
    return [];
  }
}

export async function fetchRecommendations(): Promise<RecommendationItem[]> {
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
    return [];
  }
}

export async function fetchCategories(): Promise<CategoryItem[]> {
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
    return [];
  }
}

export async function fetchSiteSettings(): Promise<SiteSettings> {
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
  productionType: ProductionType;
  seasonEpisode: string;
  videoUrl: string;
  videoUrlSubtitled?: string;
  videoUrlDubbed?: string;
  episodes?: SeriesEpisodeItem[];
  posterUrl: string;
  description: string;
  characters: string;
  categoryIds: string[];
  representation: string;
  year: string;
  duration: string;
  curatorNote: string;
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

function sanitizeEpisodes(list: SeriesEpisodeItem[] | undefined): SeriesEpisodeItem[] {
  if (!Array.isArray(list)) return [];
  return list
    .map((item, idx) => ({
      id: clampString(item.id || `ep-${idx + 1}`, 64).replace(/[^a-zA-Z0-9_-]/g, '') || `ep-${idx + 1}`,
      season: clampString(item.season, 40),
      episode: clampString(item.episode, 24),
      title: clampString(item.title, 120),
      videoUrlSubtitled: normalizeOptionalVideoUrl(item.videoUrlSubtitled),
      videoUrlDubbed: normalizeOptionalVideoUrl(item.videoUrlDubbed),
    }))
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
  const episodes = sanitizeEpisodes(input.episodes);
  const primaryRaw = pickPrimaryClipUrl(subUrl, dubUrl, episodes, input.videoUrl);
  const parsed = parseVideoLink(primaryRaw);
  const clipId = makeDocId('clip');
  const payload = {
    title: clampString(input.title, 160),
    productionType: input.productionType === 'serie' ? 'serie' : 'filme',
    seasonEpisode: clampString(input.seasonEpisode, 40),
    videoUrl: clampString(parsed.isValid ? parsed.normalizedUrl : primaryRaw, 600),
    videoSource: parsed.source,
    videoUrlSubtitled: subUrl,
    videoUrlDubbed: dubUrl,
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

export async function updateClip(clipId: string, input: ClipInput): Promise<void> {
  const subUrl = normalizeOptionalVideoUrl(input.videoUrlSubtitled);
  const dubUrl = normalizeOptionalVideoUrl(input.videoUrlDubbed);
  const episodes = sanitizeEpisodes(input.episodes);
  const primaryRaw = pickPrimaryClipUrl(subUrl, dubUrl, episodes, input.videoUrl);
  const parsed = parseVideoLink(primaryRaw);
  const normalizedWarning = normalizeContentWarning(input.contentWarning);
  const cleanWarningNote = clampString(input.contentWarningNote, 160);
  const payload = {
    title: clampString(input.title, 160),
    productionType: input.productionType === 'serie' ? 'serie' : 'filme',
    seasonEpisode: clampString(input.seasonEpisode, 40),
    videoUrl: clampString(parsed.isValid ? parsed.normalizedUrl : primaryRaw, 600),
    videoSource: parsed.source,
    videoUrlSubtitled: subUrl,
    videoUrlDubbed: dubUrl,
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
    embeddable: Boolean(parsed.embeddable),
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

async function fetchDriveFolderListViaApi(
  folderId: string,
  apiKey: string,
  folderName?: string
): Promise<
  | { kind: 'ok'; videos: DriveFolderItemsResult['videos']; subfolders: DriveFolderItemsResult['subfolders'] }
  | { kind: 'permission_required' | 'not_found' | 'service_disabled' | 'unknown' }
> {
  const response = await fetch(buildDriveFolderListUrl(folderId, apiKey));
  if (!response.ok) {
    const errBody = await response.json().catch(() => null);
    return { kind: classifyDriveApiError(response.status, errBody) };
  }
  const data = (await response.json().catch(() => null)) as { files?: unknown } | null;
  if (!data) return { kind: 'unknown' };
  const parsed = parseDriveApiFileList(data.files, folderName);
  return { kind: 'ok', videos: parsed.videos, subfolders: parsed.subfolders };
}

async function fetchDriveFolderItemsViaApi(folderId: string): Promise<DriveFolderItemsResult> {
  const apiKey = FIREBASE_CONFIG.apiKey;
  if (!apiKey || !isValidDriveFolderId(folderId)) {
    return buildDriveFolderFallbackResult(
      folderId,
      'not_found',
      'ID da pasta do Google Drive inválido.'
    );
  }

  try {
    const [listResult, metaResult] = await Promise.all([
      fetchDriveFolderListViaApi(folderId, apiKey),
      fetch(buildDriveFileMetaUrl(folderId, apiKey))
        .then(async (res) => {
          if (!res.ok) return null;
          const json = (await res.json().catch(() => null)) as { name?: unknown } | null;
          return typeof json?.name === 'string' && json.name.trim() ? json.name.trim() : null;
        })
        .catch(() => null),
    ]);

    if (listResult.kind !== 'ok') {
      if (listResult.kind === 'service_disabled') {
        return buildDriveFolderFallbackResult(
          folderId,
          'unknown',
          'Não foi possível listar automaticamente os vídeos desta pasta agora.'
        );
      }
      return buildDriveFolderFallbackResult(
        folderId,
        listResult.kind,
        buildDriveCheckMessage(listResult.kind)
      );
    }

    let videos = listResult.videos;
    if (videos.length === 0 && listResult.subfolders.length > 0) {
      const targets = listResult.subfolders.slice(0, 6);
      const nested = await Promise.all(
        targets.map(async (sub) => {
          const subRes = await fetchDriveFolderListViaApi(sub.id, apiKey, sub.name).catch(() => ({
            kind: 'unknown' as const,
          }));
          if (subRes.kind !== 'ok') return [];
          return subRes.videos;
        })
      );
      videos = dedupeDriveVideos(nested.flat());
    }

    return {
      status: videos.length > 0 ? 'ok' : 'empty',
      folderId,
      folderTitle: metaResult,
      videos,
      subfolders: listResult.subfolders,
      message:
        videos.length > 0
          ? `${videos.length} vídeo(s) encontrado(s) na pasta.`
          : 'Nenhum arquivo de vídeo foi encontrado diretamente nesta pasta.',
    };
  } catch {
    return buildDriveFolderFallbackResult(
      folderId,
      'unknown',
      'Não foi possível carregar os arquivos desta pasta agora.'
    );
  }
}

export async function checkDriveLinkPermission(url: string): Promise<DriveCheckResult> {
  try {
    const response = await fetch('/api/drive/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });

    if (!response.ok || !isJsonContentType(response.headers.get('content-type'))) {
      return {
        status: 'unknown',
        fileId: null,
        embedUrl: null,
        contentType: null,
        message: 'Não foi possível contatar o verificador do Google Drive agora.',
      };
    }

    return (await response.json()) as DriveCheckResult;
  } catch {
    return {
      status: 'unknown',
      fileId: null,
      embedUrl: null,
      contentType: null,
      message: 'Não foi possível contatar o verificador do Google Drive agora.',
    };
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
      'ID da pasta do Google Drive inválido.'
    );
  }

  if (!options?.bypassCache) {
    const cached = clientFolderCache.get(cleanId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.payload;
    }
  }

  try {
    const response = await fetch(
      `/api/drive/folder-items?folderId=${encodeURIComponent(cleanId)}`
    );
    if (response.ok && isJsonContentType(response.headers.get('content-type'))) {
      const payload = (await response.json()) as DriveFolderItemsResult;
      cacheFolderResult(cleanId, payload);
      return payload;
    }
  } catch {
    // Fall back to Google Drive API v3 on static hosts without /api routes
  }

  const fallbackResult = await fetchDriveFolderItemsViaApi(cleanId);
  cacheFolderResult(cleanId, fallbackResult);
  return fallbackResult;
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

export { limit, orderBy };
