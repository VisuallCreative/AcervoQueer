import { ProductionType, VideoReportReason } from '../types';

export interface VideoReportReasonOption {
  id: VideoReportReason;
  label: string;
  description: string;
}

export const VIDEO_REPORT_REASON_OPTIONS: VideoReportReasonOption[] = [
  {
    id: 'wrong_video',
    label: 'Vídeo errado',
    description: 'O título é um, mas ao dar play aparece outro filme ou série.',
  },
  {
    id: 'no_subtitles',
    label: 'Sem legenda ou dessincronizada',
    description: 'Falta legenda em português ou ela está fora de tempo.',
  },
  {
    id: 'no_audio',
    label: 'Sem áudio ou áudio com problema',
    description: 'Sem som, muito baixo ou dessincronizado.',
  },
  {
    id: 'not_playing',
    label: 'Não carrega ou não reproduz',
    description: 'Tela preta, erro de reprodução ou vídeo indisponível.',
  },
  {
    id: 'wrong_episode',
    label: 'Episódio trocado',
    description: 'A numeração, temporada ou ordem do episódio está errada.',
  },
  {
    id: 'other',
    label: 'Outro problema',
    description: 'Qualidade muito baixa, vídeo cortado ou outro detalhe.',
  },
];

const REASON_LABELS: Record<VideoReportReason, string> = {
  wrong_video: 'Vídeo errado',
  no_subtitles: 'Sem legenda ou dessincronizada',
  no_audio: 'Sem áudio ou áudio com problema',
  not_playing: 'Não carrega ou não reproduz',
  wrong_episode: 'Episódio trocado',
  other: 'Outro problema',
};

export function isValidReportReason(value: unknown): value is VideoReportReason {
  return (
    value === 'wrong_video' ||
    value === 'no_subtitles' ||
    value === 'no_audio' ||
    value === 'not_playing' ||
    value === 'wrong_episode' ||
    value === 'other'
  );
}

export function getReportReasonLabel(reason: VideoReportReason): string {
  return REASON_LABELS[reason] || REASON_LABELS.other;
}

export function formatReportEpisodeLabel(episode?: {
  season?: string;
  episode?: string;
  title?: string;
} | null): string {
  if (!episode) return '';
  return [episode.season, episode.episode, episode.title]
    .map((part) => (part || '').trim())
    .filter(Boolean)
    .join(' · ')
    .slice(0, 120);
}

export interface VideoReportDraft {
  clipId: string;
  clipTitle: string;
  productionType: ProductionType;
  episodeLabel?: string;
  reason: VideoReportReason;
  details?: string;
  contact?: string;
}

export interface ValidatedVideoReport {
  clipId: string;
  clipTitle: string;
  productionType: ProductionType;
  episodeLabel: string;
  reason: VideoReportReason;
  details: string;
  contact: string;
}

export function validateVideoReportInput(
  input: VideoReportDraft
): { ok: true; data: ValidatedVideoReport } | { ok: false; error: string } {
  const clipId = input.clipId.trim().slice(0, 128);
  const clipTitle = input.clipTitle.trim().slice(0, 160);
  const episodeLabel = (input.episodeLabel || '').trim().slice(0, 120);
  const details = (input.details || '').trim().slice(0, 500);
  const contact = (input.contact || '').trim().slice(0, 120);

  if (!clipId || !/^[a-zA-Z0-9_-]+$/.test(clipId)) {
    return { ok: false, error: 'Título inválido para enviar o aviso.' };
  }
  if (!clipTitle) {
    return { ok: false, error: 'Título não identificado.' };
  }
  if (!isValidReportReason(input.reason)) {
    return { ok: false, error: 'Escolha o tipo de problema antes de enviar.' };
  }
  if (input.reason === 'other' && details.length < 4) {
    return { ok: false, error: 'Descreva brevemente qual problema você encontrou.' };
  }

  return {
    ok: true,
    data: {
      clipId,
      clipTitle,
      productionType: input.productionType === 'serie' ? 'serie' : 'filme',
      episodeLabel,
      reason: input.reason,
      details,
      contact,
    },
  };
}

export function buildWhatsappReportUrl(params: {
  baseUrl: string;
  clipTitle: string;
  episodeLabel?: string;
  reason: VideoReportReason;
  details?: string;
}): string | null {
  const clean = params.baseUrl.trim();
  if (!clean || (!clean.startsWith('https://') && !clean.startsWith('http://'))) {
    return null;
  }
  const ep = params.episodeLabel ? ` (${params.episodeLabel})` : '';
  const details = params.details?.trim() ? ` Detalhes: ${params.details.trim()}` : '';
  const text = `Olá! Encontrei um problema em "${params.clipTitle}"${ep}: ${getReportReasonLabel(params.reason)}.${details}`;
  if (clean.includes('wa.me/') || clean.includes('api.whatsapp.com')) {
    const sep = clean.includes('?') ? '&' : '?';
    return `${clean}${sep}text=${encodeURIComponent(text)}`;
  }
  return clean;
}
