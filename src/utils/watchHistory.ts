import { ClipItem } from '../types';

export interface WatchHistoryEntry {
  clipId: string;
  watchedAt: number;
  stoppedAtSec?: number;
  durationSec?: number;
}

export const WATCH_HISTORY_KEY = 'acervo_queer_watch_history_v1';
export const MAX_WATCH_HISTORY = 24;

export function formatTimestamp(totalSeconds?: number): string {
  if (typeof totalSeconds !== 'number' || !Number.isFinite(totalSeconds) || totalSeconds <= 0) {
    return '';
  }
  const sec = Math.floor(totalSeconds);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (h > 0) return `${h}:${pad(m)}:${pad(s)}`;
  return `${pad(m)}:${pad(s)}`;
}

export function parseTimestampInput(raw: string): number | null {
  const clean = raw.trim().toLowerCase();
  if (!clean) return null;

  // Formats like "1h20m15s", "1h 20m", "02h39", "45m", "30s"
  if (/[hms]/.test(clean) && !clean.includes(':')) {
    const hMatch = clean.match(/(\d+)\s*h/);
    const mMatch = clean.match(/(\d+)\s*m/);
    const trailingMinMatch = !mMatch && hMatch ? clean.match(/h\s*(\d+)(?!\s*s)/) : null;
    const sMatch = clean.match(/(\d+)\s*s/);
    if (hMatch || mMatch || sMatch) {
      const h = hMatch ? Number(hMatch[1]) : 0;
      const m = mMatch ? Number(mMatch[1]) : trailingMinMatch ? Number(trailingMinMatch[1]) : 0;
      const s = sMatch ? Number(sMatch[1]) : 0;
      const total = h * 3600 + m * 60 + s;
      return Number.isFinite(total) && total >= 0 && total <= 86400 ? total : null;
    }
  }

  // Formats like "HH:MM:SS" or "MM:SS"
  if (clean.includes(':')) {
    const parts = clean.split(':').map((p) => p.trim());
    if (parts.length < 2 || parts.length > 3) return null;
    const nums = parts.map((p) => Number(p));
    if (nums.some((n) => !Number.isFinite(n) || n < 0 || !Number.isInteger(n))) return null;
    if (parts.length === 2) {
      const [m, s] = nums;
      if (s >= 60) return null;
      const total = m * 60 + s;
      return total <= 86400 ? total : null;
    }
    const [h, m, s] = nums;
    if (m >= 60 || s >= 60) return null;
    const total = h * 3600 + m * 60 + s;
    return total <= 86400 ? total : null;
  }

  // Plain minutes (e.g. "42" -> 42 minutes)
  if (/^\d+$/.test(clean)) {
    const minutes = Number(clean);
    if (Number.isFinite(minutes) && minutes >= 0 && minutes <= 1440) {
      return minutes * 60;
    }
  }

  return null;
}

export function getProgressPercent(stoppedAtSec?: number, durationSec?: number): number {
  if (
    typeof stoppedAtSec !== 'number' ||
    typeof durationSec !== 'number' ||
    !Number.isFinite(stoppedAtSec) ||
    !Number.isFinite(durationSec) ||
    durationSec <= 0 ||
    stoppedAtSec <= 0
  ) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round((stoppedAtSec / durationSec) * 100)));
}

export function parseWatchHistory(raw: string | null): WatchHistoryEntry[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const valid: WatchHistoryEntry[] = [];
    for (const item of parsed) {
      if (
        item &&
        typeof item === 'object' &&
        typeof (item as WatchHistoryEntry).clipId === 'string' &&
        (item as WatchHistoryEntry).clipId.trim().length > 0 &&
        typeof (item as WatchHistoryEntry).watchedAt === 'number' &&
        Number.isFinite((item as WatchHistoryEntry).watchedAt)
      ) {
        const entry = item as WatchHistoryEntry;
        const id = entry.clipId.trim();
        if (!seen.has(id)) {
          seen.add(id);
          const next: WatchHistoryEntry = {
            clipId: id,
            watchedAt: entry.watchedAt,
          };
          if (typeof entry.stoppedAtSec === 'number' && Number.isFinite(entry.stoppedAtSec) && entry.stoppedAtSec > 0) {
            next.stoppedAtSec = Math.floor(entry.stoppedAtSec);
          }
          if (typeof entry.durationSec === 'number' && Number.isFinite(entry.durationSec) && entry.durationSec > 0) {
            next.durationSec = Math.floor(entry.durationSec);
          }
          valid.push(next);
        }
      }
    }
    return valid
      .sort((a, b) => b.watchedAt - a.watchedAt)
      .slice(0, MAX_WATCH_HISTORY);
  } catch {
    return [];
  }
}

export function addWatchEntry(
  entries: WatchHistoryEntry[],
  clipId: string,
  timestamp: number = Date.now(),
  maxItems: number = MAX_WATCH_HISTORY,
  progress?: { stoppedAtSec?: number; durationSec?: number }
): WatchHistoryEntry[] {
  const cleanId = clipId.trim();
  if (!cleanId) return entries;
  const existing = entries.find((entry) => entry.clipId === cleanId);
  const filtered = entries.filter((entry) => entry.clipId !== cleanId);

  const stoppedAtSec =
    typeof progress?.stoppedAtSec === 'number' && Number.isFinite(progress.stoppedAtSec)
      ? Math.max(0, Math.floor(progress.stoppedAtSec))
      : existing?.stoppedAtSec;

  const durationSec =
    typeof progress?.durationSec === 'number' && Number.isFinite(progress.durationSec) && progress.durationSec > 0
      ? Math.floor(progress.durationSec)
      : existing?.durationSec;

  const updated: WatchHistoryEntry = {
    clipId: cleanId,
    watchedAt: timestamp,
    ...(typeof stoppedAtSec === 'number' && stoppedAtSec > 0 ? { stoppedAtSec } : {}),
    ...(typeof durationSec === 'number' && durationSec > 0 ? { durationSec } : {}),
  };

  return [updated, ...filtered].slice(0, maxItems);
}

export function mergeWatchHistories(
  local: WatchHistoryEntry[],
  remote: WatchHistoryEntry[],
  maxItems: number = MAX_WATCH_HISTORY
): WatchHistoryEntry[] {
  const map = new Map<string, WatchHistoryEntry>();
  for (const entry of [...local, ...remote]) {
    const prev = map.get(entry.clipId);
    if (!prev || entry.watchedAt > prev.watchedAt) {
      map.set(entry.clipId, {
        clipId: entry.clipId,
        watchedAt: entry.watchedAt,
        stoppedAtSec: entry.stoppedAtSec ?? prev?.stoppedAtSec,
        durationSec: entry.durationSec ?? prev?.durationSec,
      });
    } else if (prev && !prev.stoppedAtSec && entry.stoppedAtSec) {
      map.set(entry.clipId, {
        ...prev,
        stoppedAtSec: entry.stoppedAtSec,
        durationSec: prev.durationSec ?? entry.durationSec,
      });
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.watchedAt - a.watchedAt)
    .slice(0, maxItems);
}

export function removeWatchEntry(
  entries: WatchHistoryEntry[],
  clipId: string
): WatchHistoryEntry[] {
  return entries.filter((entry) => entry.clipId !== clipId);
}

export interface ContinueWatchingItem {
  clip: ClipItem;
  entry: WatchHistoryEntry;
}

export function resolveContinueWatching(
  entries: WatchHistoryEntry[],
  clips: ClipItem[],
  limit: number = 8
): ClipItem[] {
  return resolveContinueWatchingWithProgress(entries, clips, limit).map((item) => item.clip);
}

export function resolveContinueWatchingWithProgress(
  entries: WatchHistoryEntry[],
  clips: ClipItem[],
  limit: number = 8
): ContinueWatchingItem[] {
  const clipMap = new Map(clips.map((c) => [c.id, c]));
  const result: ContinueWatchingItem[] = [];
  for (const entry of entries) {
    const clip = clipMap.get(entry.clipId);
    if (clip) {
      result.push({ clip, entry });
      if (result.length >= limit) break;
    }
  }
  return result;
}

export function shuffleItems<T>(items: T[], randomFn: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createSeededRandom(seed: string): () => number {
  let state = hashSeed(seed) || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleWithSeed<T>(items: T[], seed: string): T[] {
  return shuffleItems(items, createSeededRandom(seed));
}

export function loadWatchHistory(): WatchHistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    return parseWatchHistory(window.localStorage.getItem(WATCH_HISTORY_KEY));
  } catch {
    return [];
  }
}

export function saveLocalWatchHistory(entries: WatchHistoryEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      WATCH_HISTORY_KEY,
      JSON.stringify(entries.slice(0, MAX_WATCH_HISTORY))
    );
  } catch {
    // ignore storage errors
  }
}

export function recordWatchHistory(
  clipId: string,
  progress?: { stoppedAtSec?: number; durationSec?: number }
): WatchHistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const current = loadWatchHistory();
    const updated = addWatchEntry(current, clipId, Date.now(), MAX_WATCH_HISTORY, progress);
    saveLocalWatchHistory(updated);
    return updated;
  } catch {
    return [];
  }
}

export function removeFromWatchHistory(clipId: string): WatchHistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const current = loadWatchHistory();
    const updated = removeWatchEntry(current, clipId);
    saveLocalWatchHistory(updated);
    return updated;
  } catch {
    return [];
  }
}

export function clearWatchHistory(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(WATCH_HISTORY_KEY);
  } catch {
    // ignore storage errors
  }
}
