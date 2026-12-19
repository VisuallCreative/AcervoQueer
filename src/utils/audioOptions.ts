import { ClipItem } from '../types';

export type AudioVariant = 'subtitled' | 'dubbed';

export interface ClipAudioOption {
  id: AudioVariant;
  label: string;
  shortLabel: string;
  url: string;
}

export function getClipAudioOptions(
  clip: Pick<ClipItem, 'videoUrl' | 'videoUrlSubtitled' | 'videoUrlDubbed'>
): ClipAudioOption[] {
  const options: ClipAudioOption[] = [];
  const sub = (clip.videoUrlSubtitled || '').trim();
  const dub = (clip.videoUrlDubbed || '').trim();

  if (sub) {
    options.push({
      id: 'subtitled',
      label: 'Legendado',
      shortLabel: 'LEG',
      url: sub,
    });
  }
  if (dub) {
    options.push({
      id: 'dubbed',
      label: 'Dublado',
      shortLabel: 'DUB',
      url: dub,
    });
  }

  return options;
}

export function formatAudioSummary(
  clip: Pick<ClipItem, 'videoUrl' | 'videoUrlSubtitled' | 'videoUrlDubbed'>
): string {
  const opts = getClipAudioOptions(clip);
  if (opts.length === 0) return '';
  return opts.map((o) => o.shortLabel).join(' / ');
}

export function resolvePrimaryVideoUrl(
  videoUrlSubtitled: string,
  videoUrlDubbed: string,
  fallbackUrl: string = ''
): string {
  const sub = videoUrlSubtitled.trim();
  if (sub) return sub;
  const dub = videoUrlDubbed.trim();
  if (dub) return dub;
  return fallbackUrl.trim();
}
