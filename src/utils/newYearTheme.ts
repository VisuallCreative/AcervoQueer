export const NEW_YEAR_PREF_KEY = 'acervo_queer_newyear_effects_v1';

export type NewYearParticleKind = 'strip' | 'dot' | 'sparkle';

export interface ConfettiSpec {
  id: number;
  kind: NewYearParticleKind;
  leftPct: number;
  widthPx: number;
  heightPx: number;
  durationSec: number;
  delaySec: number;
  opacity: number;
  driftPx: number;
  rotateDeg: number;
  color: string;
}

export interface SparkleLightSpec {
  id: number;
  color: string;
  glow: string;
  delaySec: number;
  durationSec: number;
}

export interface FireworkBurstSpec {
  id: number;
  topPct: number;
  leftPct: number;
  sizePx: number;
  color: string;
  glow: string;
  delaySec: number;
  durationSec: number;
}

const CONFETTI_PALETTE: ReadonlyArray<string> = [
  '#fde68a', // champagne gold
  '#fff8e7', // warm ivory
  '#f5c451', // metallic gold
  '#e2e8f0', // starlight silver
  '#fbcfe8', // soft rose-gold shimmer
];

const NEW_YEAR_LIGHT_PALETTE: ReadonlyArray<{ color: string; glow: string }> = [
  { color: '#fde68a', glow: 'rgba(253, 224, 71, 0.82)' },
  { color: '#fff8e7', glow: 'rgba(255, 248, 231, 0.8)' },
  { color: '#f5c451', glow: 'rgba(245, 196, 81, 0.84)' },
  { color: '#f1f5f9', glow: 'rgba(226, 232, 240, 0.72)' },
];

const FIREWORK_ANCHORS: ReadonlyArray<{
  topPct: number;
  leftPct: number;
  sizePx: number;
  color: string;
  glow: string;
  delaySec: number;
  durationSec: number;
}> = [
  {
    topPct: 12,
    leftPct: 8,
    sizePx: 112,
    color: '#fde68a',
    glow: 'rgba(253, 224, 71, 0.5)',
    delaySec: -1.4,
    durationSec: 6.4,
  },
  {
    topPct: 16,
    leftPct: 91,
    sizePx: 124,
    color: '#fff8e7',
    glow: 'rgba(251, 191, 36, 0.45)',
    delaySec: -4.1,
    durationSec: 7.2,
  },
  {
    topPct: 30,
    leftPct: 86,
    sizePx: 92,
    color: '#f5c451',
    glow: 'rgba(245, 196, 81, 0.48)',
    delaySec: -2.2,
    durationSec: 8.1,
  },
  {
    topPct: 24,
    leftPct: 14,
    sizePx: 88,
    color: '#fbcfe8',
    glow: 'rgba(251, 207, 232, 0.42)',
    delaySec: -5.3,
    durationSec: 7.6,
  },
];

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

export function buildNewYearConfetti(
  count: number = 30,
  seed: number = 20270101,
): ConfettiSpec[] {
  const safeCount = Math.max(0, Math.min(72, Math.round(count)));
  const rand = createSeededRandom(seed);
  const particles: ConfettiSpec[] = [];

  for (let i = 0; i < safeCount; i += 1) {
    const roll = rand();
    const kind: NewYearParticleKind =
      roll < 0.44 ? 'strip' : roll < 0.74 ? 'dot' : 'sparkle';

    const leftPct = Number((rand() * 100).toFixed(2));
    const widthPx =
      kind === 'strip'
        ? Number((2.5 + rand() * 2.5).toFixed(2))
        : kind === 'dot'
          ? Number((2.5 + rand() * 3).toFixed(2))
          : Number((6 + rand() * 4.5).toFixed(2));
    const heightPx =
      kind === 'strip'
        ? Number((7 + rand() * 5.5).toFixed(2))
        : widthPx;
    const durationSec = Number((9.5 + rand() * 10.5).toFixed(2));
    const delaySec = Number((-rand() * 20).toFixed(2));
    const opacity =
      kind === 'sparkle'
        ? Number((0.45 + rand() * 0.4).toFixed(2))
        : Number((0.32 + rand() * 0.42).toFixed(2));
    const driftPx = Math.round((rand() * 2 - 1) * 48);
    const rotateDeg = Math.round(rand() * 360);
    const color = CONFETTI_PALETTE[Math.floor(rand() * CONFETTI_PALETTE.length)];

    particles.push({
      id: i,
      kind,
      leftPct,
      widthPx,
      heightPx,
      durationSec,
      delaySec,
      opacity,
      driftPx,
      rotateDeg,
      color,
    });
  }

  return particles;
}

export function buildNewYearLights(
  count: number = 24,
  seed: number = 2027,
): SparkleLightSpec[] {
  const safeCount = Math.max(0, Math.min(48, Math.round(count)));
  const rand = createSeededRandom(seed);
  const lights: SparkleLightSpec[] = [];

  for (let i = 0; i < safeCount; i += 1) {
    const swatch = NEW_YEAR_LIGHT_PALETTE[i % NEW_YEAR_LIGHT_PALETTE.length];
    lights.push({
      id: i,
      color: swatch.color,
      glow: swatch.glow,
      delaySec: Number((rand() * 2.8).toFixed(2)),
      durationSec: Number((1.9 + rand() * 1.8).toFixed(2)),
    });
  }

  return lights;
}

export function buildFireworkBursts(): FireworkBurstSpec[] {
  return FIREWORK_ANCHORS.map((anchor, id) => ({
    id,
    ...anchor,
  }));
}

export function parseNewYearPreference(raw: string | null | undefined): boolean {
  if (raw === '0' || raw === 'false') return false;
  return true;
}

export function loadNewYearPreference(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return parseNewYearPreference(window.localStorage.getItem(NEW_YEAR_PREF_KEY));
  } catch {
    return true;
  }
}

export function saveNewYearPreference(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NEW_YEAR_PREF_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage write errors (e.g. private browsing)
  }
}
