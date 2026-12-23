export interface ShortcutTargetLike {
  tagName?: string;
  isContentEditable?: boolean;
}

export interface PlayerIframeConfig {
  allow: string;
  allowFullScreen: boolean;
  sandbox?: string;
  referrerPolicy: 'no-referrer-when-downgrade';
}

export function getAdjacentIndices(
  currentIndex: number,
  total: number
): { prevIndex: number | null; nextIndex: number | null } {
  if (total <= 1 || currentIndex < 0 || currentIndex >= total) {
    return { prevIndex: null, nextIndex: null };
  }
  return {
    prevIndex: currentIndex > 0 ? currentIndex - 1 : null,
    nextIndex: currentIndex < total - 1 ? currentIndex + 1 : null,
  };
}

export function formatEpisodeCounter(currentIndex: number, total: number): string {
  if (total <= 0 || currentIndex < 0 || currentIndex >= total) return '';
  return `${currentIndex + 1} de ${total}`;
}

export function shouldHandlePlayerShortcut(target: ShortcutTargetLike | null): boolean {
  if (!target) return true;
  if (target.isContentEditable) return false;
  const tag = (target.tagName || '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'OPTION') {
    return false;
  }
  return true;
}

export function getAdjacentVideoId(
  currentId: string | null,
  items: ReadonlyArray<{ id: string }>,
  delta: -1 | 1
): string | null {
  if (!currentId || items.length <= 1) return null;
  const index = items.findIndex((item) => item.id === currentId);
  if (index === -1) return null;
  const nextIndex = index + delta;
  if (nextIndex < 0 || nextIndex >= items.length) return null;
  return items[nextIndex].id;
}

/**
 * Mobile-safe iframe permissions for embedded players: enables native fullscreen,
 * screen wake lock, and internal form controls without allowing popups or top
 * navigation that bounce visitors away from the site.
 */
export function buildPlayerIframeConfig(
  source?: 'gdrive' | 'youtube' | 'vimeo' | 'external'
): PlayerIframeConfig {
  const isTrustedDrive = source === 'gdrive';
  return {
    allow: 'autoplay; fullscreen; encrypted-media; picture-in-picture; screen-wake-lock',
    allowFullScreen: true,
    ...(isTrustedDrive
      ? {}
      : { sandbox: 'allow-scripts allow-same-origin allow-presentation allow-forms' }),
    referrerPolicy: 'no-referrer-when-downgrade',
  };
}

export function isLikelyMobileDevice(params: {
  userAgent?: string;
  maxTouchPoints?: number;
  viewportWidth?: number;
}): boolean {
  const ua = (params.userAgent || '').toLowerCase();
  if (/android|iphone|ipad|ipod|mobile|samsungbrowser|wv\)/.test(ua)) return true;
  if ((params.maxTouchPoints ?? 0) > 1 && (params.viewportWidth ?? 1440) <= 1024) return true;
  return false;
}

export function shouldAutoOpenStageOnBlur(params: {
  isIframeFocused: boolean;
  stageOpen: boolean;
  isExpanded: boolean;
  hasAutoExpanded: boolean;
}): boolean {
  if (!params.isIframeFocused) return false;
  if (params.stageOpen || params.isExpanded || params.hasAutoExpanded) return false;
  return true;
}
