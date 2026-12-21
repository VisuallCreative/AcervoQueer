/**
 * Data e hora oficial de abertura do Acervo Queer (horário de Brasília, UTC-3).
 * Ao chegar neste instante, o site abre automaticamente sem novo deploy.
 */
export const SITE_LAUNCH_ISO = '2026-12-21T13:00:00-03:00';
export const SITE_LAUNCH_MS = Date.parse(SITE_LAUNCH_ISO);

export interface CountdownParts {
  remainingMs: number;
  isLaunched: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export function getCountdownParts(
  nowMs: number,
  targetMs: number = SITE_LAUNCH_MS
): CountdownParts {
  const raw = targetMs - nowMs;
  if (!Number.isFinite(raw) || raw <= 0) {
    return {
      remainingMs: 0,
      isLaunched: true,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    };
  }

  const totalSeconds = Math.floor(raw / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    remainingMs: raw,
    isLaunched: false,
    days,
    hours,
    minutes,
    seconds,
  };
}

export function padTwo(value: number): string {
  const safe = Math.max(0, Math.floor(value));
  return String(safe).padStart(2, '0');
}

export function formatLaunchSchedule(targetMs: number = SITE_LAUNCH_MS): string {
  try {
    const datePart = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: 'long',
    }).format(new Date(targetMs));
    const timePart = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
      .format(new Date(targetMs))
      .replace(':', 'h');
    return `${datePart} às ${timePart} (horário de Brasília)`;
  } catch {
    return '21 de dezembro às 13h00 (horário de Brasília)';
  }
}

export function formatLaunchShort(targetMs: number = SITE_LAUNCH_MS): string {
  try {
    const datePart = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
    }).format(new Date(targetMs));
    const timePart = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
      .format(new Date(targetMs))
      .replace(':', 'h');
    return `${datePart} às ${timePart}`;
  } catch {
    return '21/12 às 13h00';
  }
}
