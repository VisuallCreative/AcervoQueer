import {
  AppNotificationItem,
  ClipItem,
  NotificationKind,
  NotificationPrefs,
} from '../types';
import { getClipPath } from './clipSlug';

export const NOTIFICATION_KIND_LABELS: Record<NotificationKind, string> = {
  new_title: 'Novos títulos',
  release: 'Lançamentos e estreias',
  update: 'Atualizações do catálogo',
  announcement: 'Comunicados',
  editorial: 'Destaques editoriais',
};

const NEW_TITLE_WINDOW_MS = 45 * 24 * 60 * 60 * 1000;

export function buildNotificationsFeed(
  adminNotifications: AppNotificationItem[],
  clips: ClipItem[],
  now = Date.now(),
  maxCatalogItems = 12
): AppNotificationItem[] {
  const feed: AppNotificationItem[] = [...adminNotifications];

  // Auto-generate catalog notifications strictly from real catalog records
  const upcoming = clips
    .filter((c) => c.isUpcoming)
    .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
    .slice(0, 4);

  for (const clip of upcoming) {
    feed.push({
      id: `cat-upcoming-${clip.id}`,
      title: `Em breve: ${clip.title}`,
      message: clip.releaseDate
        ? `Estreia prevista para ${clip.releaseDate} · ${clip.productionType === 'serie' ? 'Série' : 'Filme'}.`
        : `${clip.productionType === 'serie' ? 'Série' : 'Filme'} LGBTQIAPN+ chegando ao catálogo.`,
      kind: 'release',
      clipId: clip.id,
      href: `/novidades`,
      source: 'catalog',
      createdAtMs: clip.updatedAtMs,
    });
  }

  const recentClips = clips
    .filter((c) => !c.isUpcoming && now - c.createdAtMs <= NEW_TITLE_WINDOW_MS)
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .slice(0, Math.max(0, maxCatalogItems - upcoming.length));

  for (const clip of recentClips) {
    const label = clip.productionType === 'serie' ? 'Nova série' : 'Novo filme';
    feed.push({
      id: `cat-new-${clip.id}`,
      title: `${label}: ${clip.title}`,
      message: `${clip.representation || 'Representatividade LGBTQIAPN+'}${clip.year ? ` · ${clip.year}` : ''}`,
      kind: 'new_title',
      clipId: clip.id,
      href: getClipPath(clip, clips),
      source: 'catalog',
      createdAtMs: clip.createdAtMs,
    });
  }

  // Fallback recent featured editorial highlights if catalog has older items
  if (recentClips.length === 0) {
    const featured = clips
      .filter((c) => !c.isUpcoming && c.isFeatured)
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      .slice(0, 3);
    for (const clip of featured) {
      feed.push({
        id: `cat-feat-${clip.id}`,
        title: `Destaque editorial: ${clip.title}`,
        message: clip.curatorNote || clip.description.slice(0, 140),
        kind: 'editorial',
        clipId: clip.id,
        href: getClipPath(clip, clips),
        source: 'catalog',
        createdAtMs: clip.updatedAtMs,
      });
    }
  }

  // Deduplicate by id and sort newest first
  const seen = new Set<string>();
  return feed
    .filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    })
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export function filterNotificationsByPrefs(
  feed: AppNotificationItem[],
  prefs: NotificationPrefs
): AppNotificationItem[] {
  return feed.filter((item) => prefs[item.kind] !== false);
}

export function countUnreadNotifications(
  feed: AppNotificationItem[],
  readIds: string[],
  prefs: NotificationPrefs
): number {
  const readSet = new Set(readIds);
  return filterNotificationsByPrefs(feed, prefs).filter((item) => !readSet.has(item.id)).length;
}
