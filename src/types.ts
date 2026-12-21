import { ContentWarningType } from './utils/contentWarning';
import { VideoSource } from './utils/videoParser';

export type ProductionType = 'filme' | 'serie';

export interface SeriesEpisodeItem {
  id: string;
  season: string;
  episode: string;
  title: string;
  videoUrlSubtitled?: string;
  videoUrlDubbed?: string;
}

export interface ClipItem {
  id: string;
  title: string;
  productionType: ProductionType;
  seasonEpisode: string;
  videoUrl: string;
  videoSource: VideoSource;
  videoUrlSubtitled?: string;
  videoUrlDubbed?: string;
  episodes?: SeriesEpisodeItem[];
  driveFileId: string;
  posterUrl: string;
  description: string;
  characters: string;
  categoryIds: string[];
  representation: string;
  year: string;
  duration: string;
  curatorNote: string;
  embeddable: boolean;
  isFeatured: boolean;
  isDemo: boolean;
  contentWarning?: ContentWarningType;
  contentWarningNote?: string;
  authorId: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface RecommendationItem {
  id: string;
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
  authorId: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  order: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SiteSettings {
  heroClipId: string;
  heroTagline: string;
  heroDescription: string;
  whatsappUrl: string;
  instagramUrl: string;
  xUrl: string;
  tiktokUrl: string;
}

export type SortOrder = 'newest' | 'oldest' | 'title_asc';

export interface CatalogFilterState {
  search: string;
  productionType: 'all' | ProductionType;
  categorySlug: string;
  representation: string;
  sortOrder: SortOrder;
}

export interface DriveCheckResult {
  status:
    | 'accessible'
    | 'permission_required'
    | 'not_found'
    | 'quota_exceeded'
    | 'unsupported_format'
    | 'invalid_link'
    | 'unknown';
  fileId: string | null;
  embedUrl: string | null;
  contentType: string | null;
  message: string;
}

export interface DriveFolderEntry {
  id: string;
  name: string;
  displayName: string;
  isVideo: boolean;
  isFolder: boolean;
  mimeHint: string;
  embedUrl: string;
  viewUrl: string;
  folderName?: string;
}

export interface DriveFolderItemsResult {
  status: 'ok' | 'empty' | 'permission_required' | 'not_found' | 'unknown';
  folderId: string;
  folderTitle: string | null;
  videos: DriveFolderEntry[];
  subfolders: DriveFolderEntry[];
  message: string;
}

export type TitleSuggestionStatus = 'pending' | 'added';

export interface TitleSuggestionItem {
  id: string;
  title: string;
  productionType: ProductionType;
  note: string;
  contact: string;
  status: TitleSuggestionStatus;
  createdAtMs: number;
  updatedAtMs: number;
}
