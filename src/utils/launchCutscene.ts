export const CUTSCENE_VERSION = 2;
export const CUTSCENE_STORAGE_KEY = `acervo_queer_launch_cutscene_v${CUTSCENE_VERSION}`;
export const CUTSCENE_DURATION_MS = 9200;

export type CutsceneAct = 'awakening' | 'brand' | 'manifesto' | 'welcome';

export const CUTSCENE_THRESHOLDS = {
  brandStartMs: 1900,
  manifestoStartMs: 4300,
  welcomeStartMs: 6500,
} as const;

export function getCutsceneAct(elapsedMs: number): CutsceneAct {
  if (!Number.isFinite(elapsedMs) || elapsedMs < CUTSCENE_THRESHOLDS.brandStartMs) {
    return 'awakening';
  }
  if (elapsedMs < CUTSCENE_THRESHOLDS.manifestoStartMs) {
    return 'brand';
  }
  if (elapsedMs < CUTSCENE_THRESHOLDS.welcomeStartMs) {
    return 'manifesto';
  }
  return 'welcome';
}

export function getCutsceneProgress(
  elapsedMs: number,
  durationMs: number = CUTSCENE_DURATION_MS
): number {
  if (!Number.isFinite(elapsedMs) || durationMs <= 0) return 0;
  return Math.max(0, Math.min(100, (elapsedMs / durationMs) * 100));
}

export function shouldPlayCutsceneOnLaunch(params: {
  isLaunched: boolean;
  isLegalPath: boolean;
  hasSeen: boolean;
  justUnlockedLive?: boolean;
}): boolean {
  if (!params.isLaunched || params.isLegalPath) {
    return false;
  }
  if (params.justUnlockedLive) {
    return true;
  }
  return !params.hasSeen;
}

export function hasSeenLaunchCutscene(): boolean {
  try {
    return window.localStorage.getItem(CUTSCENE_STORAGE_KEY) === 'seen';
  } catch {
    return false;
  }
}

export function markLaunchCutsceneSeen(): void {
  try {
    window.localStorage.setItem(CUTSCENE_STORAGE_KEY, 'seen');
  } catch {
    // Ignora falha em navegação privada / storage restrito
  }
}
