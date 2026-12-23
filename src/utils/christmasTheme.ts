export const SNOW_PREF_KEY = 'acervo_queer_snow_enabled_v1';

export interface SnowflakeSpec {
  id: number;
  leftPct: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  opacity: number;
  driftPx: number;
}

export interface FairyLightSpec {
  id: number;
  color: string;
  glow: string;
  delaySec: number;
  durationSec: number;
}

const FAIRY_LIGHT_PALETTE: ReadonlyArray<{ color: string; glow: string }> = [
  { color: '#fde68a', glow: 'rgba(251, 191, 36, 0.78)' },
  { color: '#fb7185', glow: 'rgba(244, 63, 94, 0.72)' },
  { color: '#6ee7b7', glow: 'rgba(16, 185, 129, 0.72)' },
  { color: '#bae6fd', glow: 'rgba(56, 189, 248, 0.72)' },
];

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

export function buildSnowflakes(count: number = 32, seed: number = 20261225): SnowflakeSpec[] {
  const safeCount = Math.max(0, Math.min(80, Math.round(count)));
  const rand = createSeededRandom(seed);
  const flakes: SnowflakeSpec[] = [];

  for (let i = 0; i < safeCount; i += 1) {
    const leftPct = Number((rand() * 100).toFixed(2));
    const sizePx = Number((2 + rand() * 4.5).toFixed(2));
    const durationSec = Number((9 + rand() * 11).toFixed(2));
    const delaySec = Number((-rand() * 20).toFixed(2));
    const opacity = Number((0.28 + rand() * 0.52).toFixed(2));
    const driftPx = Math.round((rand() * 2 - 1) * 44);
    flakes.push({ id: i, leftPct, sizePx, durationSec, delaySec, opacity, driftPx });
  }

  return flakes;
}

export function buildFairyLights(count: number = 24, seed: number = 1225): FairyLightSpec[] {
  const safeCount = Math.max(0, Math.min(48, Math.round(count)));
  const rand = createSeededRandom(seed);
  const lights: FairyLightSpec[] = [];

  for (let i = 0; i < safeCount; i += 1) {
    const swatch = FAIRY_LIGHT_PALETTE[i % FAIRY_LIGHT_PALETTE.length];
    lights.push({
      id: i,
      color: swatch.color,
      glow: swatch.glow,
      delaySec: Number((rand() * 2.8).toFixed(2)),
      durationSec: Number((2.1 + rand() * 1.6).toFixed(2)),
    });
  }

  return lights;
}

export function parseSnowPreference(raw: string | null | undefined): boolean {
  if (raw === '0' || raw === 'false') return false;
  return true;
}

export function loadSnowPreference(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return parseSnowPreference(window.localStorage.getItem(SNOW_PREF_KEY));
  } catch {
    return true;
  }
}

export function saveSnowPreference(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SNOW_PREF_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage write errors (e.g. private browsing)
  }
}
