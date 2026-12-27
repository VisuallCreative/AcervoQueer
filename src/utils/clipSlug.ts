import { ClipItem } from '../types';

export type ClipSlugInput = Pick<ClipItem, 'id' | 'title'> &
  Partial<Pick<ClipItem, 'year' | 'productionType' | 'createdAtMs'>>;

export const RESERVED_ROUTE_SLUGS = new Set([
  'catalogo',
  'trecho',
  'minha-lista',
  'ranking',
  'novidades',
  'historico',
  'notificacoes',
  'app',
  'baixar-app',
  'recomendacoes',
  'categorias',
  'privacidade',
  'cookies',
  'apoiar',
  'admin',
  'api',
  'assets',
  'robots.txt',
  'sitemap.xml',
  'manifest.webmanifest',
  'sw.js',
  'favicon.ico',
  'favicon.svg',
  'index.html',
]);

export function toClipSlugBase(title: string): string {
  return (title || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' e ')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96)
    .replace(/-+$/g, '');
}

export function isReservedSlug(slug: string): boolean {
  return RESERVED_ROUTE_SLUGS.has((slug || '').trim().toLowerCase());
}

function extractFourDigitYear(year?: string): string {
  const match = (year || '').match(/\b(19|20)\d{2}\b/);
  return match ? match[0] : '';
}

function pickUniqueSlug(clip: ClipSlugInput, used: Set<string>): string {
  const base = toClipSlugBase(clip.title) || toClipSlugBase(clip.id) || clip.id.toLowerCase();

  const candidates: string[] = [base];
  const year = extractFourDigitYear(clip.year);
  if (year) {
    candidates.push(`${base}-${year}`);
  }
  if (clip.productionType === 'serie' || clip.productionType === 'filme') {
    candidates.push(`${base}-${clip.productionType}`);
  }

  for (const candidate of candidates) {
    if (candidate && !used.has(candidate)) {
      return candidate;
    }
  }

  let suffix = 2;
  while (used.has(`${base}-${suffix}`)) {
    suffix += 1;
  }
  return `${base}-${suffix}`;
}

const slugMapCache = new WeakMap<ClipSlugInput[], Map<string, string>>();

export function buildClipSlugMap(clips: ClipSlugInput[]): Map<string, string> {
  const cached = slugMapCache.get(clips);
  if (cached) return cached;

  const map = new Map<string, string>();
  const used = new Set<string>(RESERVED_ROUTE_SLUGS);

  // Older records claim the clean base slug first so adding new titles never alters existing URLs.
  const ordered = [...clips].sort((a, b) => {
    const aTime = typeof a.createdAtMs === 'number' && a.createdAtMs > 0 ? a.createdAtMs : 0;
    const bTime = typeof b.createdAtMs === 'number' && b.createdAtMs > 0 ? b.createdAtMs : 0;
    if (aTime !== bTime) return aTime - bTime;
    return a.id.localeCompare(b.id);
  });

  for (const clip of ordered) {
    if (!clip.id || map.has(clip.id)) continue;
    const slug = pickUniqueSlug(clip, used);
    used.add(slug);
    map.set(clip.id, slug);
  }

  slugMapCache.set(clips, map);
  return map;
}

export function getClipSlug(clip: ClipSlugInput, allClips?: ClipSlugInput[]): string {
  if (allClips && allClips.length > 0) {
    const existing = buildClipSlugMap(allClips).get(clip.id);
    if (existing) return existing;
  }
  return pickUniqueSlug(clip, RESERVED_ROUTE_SLUGS);
}

export function getClipPath(
  clipOrId: ClipSlugInput | string,
  allClips?: ClipSlugInput[]
): string {
  if (typeof clipOrId === 'string') {
    const cleanId = clipOrId.trim();
    if (!cleanId) return '/catalogo';
    if (allClips && allClips.length > 0) {
      const found = allClips.find((item) => item.id === cleanId);
      if (found) {
        return `/${getClipSlug(found, allClips)}`;
      }
    }
    return `/trecho/${encodeURIComponent(cleanId)}`;
  }

  const slug = getClipSlug(clipOrId, allClips);
  return `/${slug}`;
}

export function safeDecodeParam(raw: string | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim().replace(/^\/+|\/+$/g, '');
  if (!trimmed) return '';
  try {
    return decodeURIComponent(trimmed);
  } catch {
    return trimmed;
  }
}

export function resolveClipBySlugOrId<T extends ClipSlugInput>(
  rawParam: string | undefined,
  clips: T[]
): T | undefined {
  const decoded = safeDecodeParam(rawParam);
  if (!decoded || clips.length === 0) return undefined;

  // 1) Exact ID match (keeps all legacy /trecho/clip-... links working)
  const byId = clips.find((c) => c.id === decoded);
  if (byId) return byId;

  // 2) Exact collision-safe slug match
  const slugMap = buildClipSlugMap(clips);
  const lower = decoded.toLowerCase();
  const byExactSlug = clips.find((c) => slugMap.get(c.id) === lower);
  if (byExactSlug) return byExactSlug;

  // 3) Accent/case-tolerant normalized slug fallback (e.g. /Élite -> /elite)
  const normalized = toClipSlugBase(decoded);
  if (normalized) {
    return clips.find((c) => slugMap.get(c.id) === normalized);
  }

  return undefined;
}
