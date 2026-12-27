import { BackupLinkAudio, VideoBackupLink } from '../types';
import { AudioVariant } from './audioOptions';

export const MAX_BACKUP_LINKS = 6;

export interface PlaybackOption {
  id: string;
  label: string;
  url: string;
  isPrimary: boolean;
}

export function makeBackupLinkId(): string {
  return `alt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function normalizeAudio(raw: unknown): BackupLinkAudio {
  if (raw === 'subtitled' || raw === 'dubbed') return raw;
  return 'all';
}

export function sanitizeBackupLinkEntries(raw: unknown): VideoBackupLink[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: VideoBackupLink[] = [];

  for (let i = 0; i < raw.length; i += 1) {
    if (cleaned.length >= MAX_BACKUP_LINKS) break;
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const url = typeof rec.url === 'string' ? rec.url.trim().slice(0, 600) : '';
    if (!url) continue;

    const rawId = typeof rec.id === 'string' ? rec.id.trim().slice(0, 64) : '';
    const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '') || `alt-${i + 1}`;
    const label = typeof rec.label === 'string' ? rec.label.trim().slice(0, 40) : '';
    const audio = normalizeAudio(rec.audio);

    cleaned.push({
      id: safeId,
      ...(label ? { label } : {}),
      url,
      audio,
    });
  }

  return cleaned;
}

export function buildPlaybackOptions(
  primaryUrl: string,
  backupLinks: ReadonlyArray<VideoBackupLink> | undefined,
  activeAudio: AudioVariant | null
): PlaybackOption[] {
  const options: PlaybackOption[] = [];
  const cleanPrimary = (primaryUrl || '').trim();

  if (cleanPrimary) {
    options.push({
      id: 'primary',
      label: 'Opção 1',
      url: cleanPrimary,
      isPrimary: true,
    });
  }

  const extras = Array.isArray(backupLinks) ? backupLinks : [];
  let extraIndex = options.length + 1;

  for (const item of extras) {
    const cleanUrl = (item.url || '').trim();
    if (!cleanUrl) continue;
    if (
      item.audio &&
      item.audio !== 'all' &&
      activeAudio &&
      item.audio !== activeAudio
    ) {
      continue;
    }

    const customLabel = (item.label || '').trim();
    options.push({
      id: item.id || `alt-${extraIndex}`,
      label: customLabel || `Opção ${extraIndex}`,
      url: cleanUrl,
      isPrimary: false,
    });
    extraIndex += 1;
  }

  return options;
}

export function formatBackupCountLabel(count: number): string {
  if (count <= 0) return 'Opções extras';
  if (count === 1) return '1 opção extra';
  return `${count} opções extras`;
}
