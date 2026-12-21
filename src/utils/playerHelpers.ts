export interface ShortcutTargetLike {
  tagName?: string;
  isContentEditable?: boolean;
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
