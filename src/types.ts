import { ContentWarningType } from './utils/contentWarning';
import { VideoSource } from './utils/videoParser';

export type ProductionType = 'filme' | 'serie';

export type EndingType = 'none' | 'happy' | 'bittersweet' | 'open' | 'tragic';

export type DurationBucket = 'all' | 'short' | 'medium' | 'long' | 'series';

export type BackupLinkAudio = 'all' | 'subtitled' | 'dubbed';

export interface VideoBackupLink {
  id: string;
  label?: string;
  url: string;
  audio?: BackupLinkAudio;
}

export interface SeriesEpisodeItem {
  id: string;
  season: string;
  episode: string;
  title: string;
  videoUrlSubtitled?: string;
  videoUrlDubbed?: string;
  backupLinks?: VideoBackupLink[];
}

export interface ClipItem {
  id: string;
  title: string;
  originalTitle?: string;
  productionType: ProductionType;
  seasonEpisode: string;
  videoUrl: string;
  videoSource: VideoSource;
  videoUrlSubtitled?: string;
  videoUrlDubbed?: string;
  backupLinks?: VideoBackupLink[];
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
  country?: string;
  endingType?: EndingType;
  isUpcoming?: boolean;
  releaseDate?: string;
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

export type SortOrder =
  | 'newest'
  | 'oldest'
  | 'title_asc'
  | 'top_rated'
  | 'most_favorited'
  | 'most_watched';

export interface CatalogFilterState {
  search: string;
  productionType: 'all' | ProductionType;
  categorySlug: string;
  representation: string;
  country?: string;
  year?: string;
  durationBucket?: DurationBucket;
  endingType?: 'all' | EndingType;
  minRating?: number;
  sortOrder: SortOrder;
}

export interface CustomList {
  id: string;
  name: string;
  description?: string;
  clipIds: string[];
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SearchHistoryEntry {
  query: string;
  searchedAt: number;
}

export type NotificationKind =
  | 'new_title'
  | 'release'
  | 'update'
  | 'announcement'
  | 'editorial';

export interface NotificationPrefs {
  new_title: boolean;
  release: boolean;
  update: boolean;
  announcement: boolean;
  editorial: boolean;
}

export interface UserLibraryState {
  favorites: string[];
  watchLater: string[];
  watched: string[];
  ratings: Record<string, number>;
  customLists: CustomList[];
  searchHistory: SearchHistoryEntry[];
  readNotificationIds: string[];
  notificationPrefs: NotificationPrefs;
  updatedAtMs: number;
}

export interface ClipEngagementItem {
  id: string;
  clipId: string;
  uid: string;
  favorite: boolean;
  watched: boolean;
  rating: number | null;
  updatedAtMs: number;
}

export interface CommunityStatSummary {
  clipId: string;
  favoritesCount: number;
  watchedCount: number;
  ratingCount: number;
  averageRating: number | null;
  recentScore: number;
}

export interface AppNotificationItem {
  id: string;
  title: string;
  message: string;
  kind: NotificationKind;
  clipId?: string;
  href?: string;
  source: 'admin' | 'catalog';
  createdAtMs: number;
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

export type VideoReportReason =
  | 'wrong_video'
  | 'no_subtitles'
  | 'no_audio'
  | 'not_playing'
  | 'wrong_episode'
  | 'other';

export type VideoReportStatus = 'open' | 'resolved';

export interface VideoReportItem {
  id: string;
  clipId: string;
  clipTitle: string;
  productionType: ProductionType;
  episodeLabel: string;
  reason: VideoReportReason;
  details: string;
  contact: string;
  status: VideoReportStatus;
  createdAtMs: number;
  updatedAtMs: number;
}

export type PixKeyType = 'email' | 'cpf' | 'cnpj' | 'phone' | 'random' | 'copia_cola';

export interface SupportConfig {
  enabled: boolean;
  pixKey: string;
  pixKeyType: PixKeyType;
  pixHolderName: string;
  pixCity: string;
  externalUrl: string;
  externalLabel: string;
  monthlyGoalBrl: number;
  goalLabel: string;
  introMessage: string;
  instructions: string;
  updatedAtMs: number;
}

export interface DonationEntry {
  id: string;
  donorName: string;
  amountBrl: number;
  message: string;
  donatedAt: string; // YYYY-MM-DD
  isAnonymous: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface RankedDonor {
  rank: number;
  displayName: string;
  totalBrl: number;
  donationCount: number;
  latestMessage: string;
  latestDonatedAt: string;
  tier: 'ouro' | 'prata' | 'bronze' | 'apoiador';
}

