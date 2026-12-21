import { ClipItem, RecommendationItem } from '../types';

export type SearchMatchKind = 'exact' | 'similar';

export interface SearchEntryResult<T> {
  item: T;
  score: number;
  kind: SearchMatchKind;
}

export interface SearchResultsBundle {
  exactClips: SearchEntryResult<ClipItem>[];
  similarClips: SearchEntryResult<ClipItem>[];
  exactRecs: SearchEntryResult<RecommendationItem>[];
  similarRecs: SearchEntryResult<RecommendationItem>[];
}

const STOPWORDS = new Set([
  'o',
  'a',
  'os',
  'as',
  'de',
  'do',
  'da',
  'dos',
  'das',
  'e',
  'um',
  'uma',
  'para',
  'por',
  'no',
  'na',
  'em',
  'com',
  'the',
  'of',
  'and',
  'to',
  'in',
  'on',
  'for',
]);

export function normalizeSearchText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function compactSearchText(normalized: string): string {
  return normalized.replace(/\s+/g, '');
}

function getTokens(normalized: string): string[] {
  if (!normalized) return [];
  return normalized.split(' ').filter(Boolean);
}

function getMeaningfulTokens(normalized: string): string[] {
  const tokens = getTokens(normalized);
  const filtered = tokens.filter((t) => !STOPWORDS.has(t));
  return filtered.length > 0 ? filtered : tokens;
}

/**
 * Optimal String Alignment (restricted Damerau-Levenshtein) distance.
 * Treats missing, extra, substituted, and swapped adjacent letters as 1 edit.
 */
export function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  if (a === b) return 0;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
    }
  }

  return dp[m][n];
}

export function stringSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  return 1 - damerauLevenshtein(a, b) / maxLen;
}

function maxAllowedTypos(len: number): number {
  if (len <= 2) return 0;
  if (len <= 4) return 1;
  if (len <= 8) return 2;
  return Math.min(4, Math.floor(len * 0.34));
}

function scoreTitleSegments(normQuery: string, rawTitle: string): number {
  const parts = rawTitle
    .split(/[:\-–—|/]/)
    .map((p) => normalizeSearchText(p))
    .filter((p) => p.length >= 2);
  let best = 0;
  for (const part of parts) {
    const sim = stringSimilarity(normQuery, part);
    if (sim > best) best = sim;
    const compactSim = stringSimilarity(compactSearchText(normQuery), compactSearchText(part));
    if (compactSim > best) best = compactSim;
  }
  return best;
}

function scoreTokenSimilarity(qToken: string, tToken: string): number {
  if (qToken === tToken) return 1;
  if (qToken.length >= 2 && tToken.startsWith(qToken)) {
    return 0.88;
  }
  if (qToken.length >= 4 && tToken.includes(qToken)) {
    return 0.82;
  }
  const dist = damerauLevenshtein(qToken, tToken);
  const maxLen = Math.max(qToken.length, tToken.length);
  const allowed = maxAllowedTypos(maxLen);
  if (dist > allowed) return 0;
  return 1 - dist / maxLen;
}

export function scoreTextMatch(
  rawQuery: string,
  rawTitle: string,
  secondaryText = ''
): { kind: SearchMatchKind | 'none'; score: number } {
  const normQuery = normalizeSearchText(rawQuery);
  if (!normQuery) return { kind: 'none', score: 0 };

  const normTitle = normalizeSearchText(rawTitle);
  const compactQuery = compactSearchText(normQuery);
  const compactTitle = compactSearchText(normTitle);

  if (normTitle === normQuery) {
    return { kind: 'exact', score: 1 };
  }
  if (compactQuery.length >= 3 && compactTitle === compactQuery) {
    return { kind: 'exact', score: 0.99 };
  }
  if (normTitle.startsWith(normQuery)) {
    return { kind: 'exact', score: 0.95 };
  }
  if (normQuery.length >= 2 && normTitle.includes(normQuery)) {
    return { kind: 'exact', score: 0.91 };
  }
  if (compactQuery.length >= 4 && compactTitle.includes(compactQuery)) {
    return { kind: 'exact', score: 0.9 };
  }

  const queryTokens = getMeaningfulTokens(normQuery);
  const titleTokens = getMeaningfulTokens(normTitle);

  if (queryTokens.length > 0 && titleTokens.length > 0) {
    const allTokensPresent = queryTokens.every((qt) =>
      titleTokens.some((tt) => tt === qt || (qt.length >= 2 && tt.startsWith(qt)) || (qt.length >= 4 && tt.includes(qt)))
    );
    if (allTokensPresent) {
      return { kind: 'exact', score: 0.88 };
    }
  }

  if (secondaryText && normQuery.length >= 3) {
    const normSecondary = normalizeSearchText(secondaryText);
    if (normSecondary.includes(normQuery)) {
      return { kind: 'exact', score: 0.72 };
    }
  }

  // Fuzzy similarity pass for typos and partial recall
  let bestFuzzy = 0;

  if (compactQuery.length >= 3) {
    const fullSim = Math.max(
      stringSimilarity(normQuery, normTitle),
      stringSimilarity(compactQuery, compactTitle),
      scoreTitleSegments(normQuery, rawTitle)
    );
    const minFullThreshold = compactQuery.length <= 5 ? 0.62 : 0.64;
    if (fullSim >= minFullThreshold) {
      bestFuzzy = Math.max(bestFuzzy, fullSim);
    }
  }

  if (queryTokens.length > 0 && titleTokens.length > 0) {
    let matchedCount = 0;
    let sumSim = 0;

    for (const qt of queryTokens) {
      if (qt.length <= 2) {
        if (titleTokens.some((tt) => tt === qt)) {
          matchedCount += 1;
          sumSim += 0.9;
        }
        continue;
      }

      let bestToken = 0;
      for (const tt of titleTokens) {
        const s = scoreTokenSimilarity(qt, tt);
        if (s > bestToken) bestToken = s;
      }
      if (bestToken >= 0.6) {
        matchedCount += 1;
        sumSim += bestToken;
      }
    }

    const ratio = matchedCount / queryTokens.length;
    if (matchedCount > 0 && ratio >= 0.6) {
      const avg = sumSim / queryTokens.length;
      const weighted = queryTokens.length === 1 ? avg : avg * 0.85 + ratio * 0.15;
      if (weighted >= 0.6) {
        bestFuzzy = Math.max(bestFuzzy, Math.min(0.84, weighted));
      }
    }
  }

  if (bestFuzzy >= 0.6) {
    return { kind: 'similar', score: Number(bestFuzzy.toFixed(4)) };
  }

  return { kind: 'none', score: 0 };
}

function searchCollection<T extends { title: string; createdAtMs: number }>(
  items: T[],
  query: string,
  getSecondary: (item: T) => string,
  maxSimilar: number,
  getAlternateTitle?: (item: T) => string
): {
  exact: SearchEntryResult<T>[];
  similar: SearchEntryResult<T>[];
} {
  if (!normalizeSearchText(query)) {
    return { exact: [], similar: [] };
  }

  const exact: SearchEntryResult<T>[] = [];
  const similar: SearchEntryResult<T>[] = [];

  for (const item of items) {
    const secondary = getSecondary(item);
    let match = scoreTextMatch(query, item.title, secondary);
    const altTitle = getAlternateTitle?.(item)?.trim();
    if (altTitle && normalizeSearchText(altTitle) !== normalizeSearchText(item.title)) {
      const altMatch = scoreTextMatch(query, altTitle, secondary);
      if (
        (altMatch.kind === 'exact' && match.kind !== 'exact') ||
        (altMatch.kind === match.kind && altMatch.score > match.score) ||
        (altMatch.kind === 'similar' && match.kind === 'none')
      ) {
        match = altMatch;
      }
    }
    if (match.kind === 'exact') {
      exact.push({ item, score: match.score, kind: 'exact' });
    } else if (match.kind === 'similar') {
      similar.push({ item, score: match.score, kind: 'similar' });
    }
  }

  const sortByScore = (a: SearchEntryResult<T>, b: SearchEntryResult<T>) =>
    b.score - a.score || b.item.createdAtMs - a.item.createdAtMs;

  return {
    exact: exact.sort(sortByScore),
    similar: similar.sort(sortByScore).slice(0, maxSimilar),
  };
}

export function searchCatalogFuzzy(
  clips: ClipItem[],
  recommendations: RecommendationItem[],
  rawQuery: string,
  maxSimilar = 6
): SearchResultsBundle {
  const clipResults = searchCollection(
    clips,
    rawQuery,
    (clip) =>
      `${clip.originalTitle || ''} ${clip.characters} ${clip.description} ${clip.representation} ${clip.seasonEpisode} ${clip.curatorNote} ${clip.year}`,
    maxSimilar,
    (clip) => clip.originalTitle || ''
  );
  const recResults = searchCollection(
    recommendations,
    rawQuery,
    (rec) => `${rec.synopsis} ${rec.representation} ${rec.curatorReview} ${rec.year}`,
    maxSimilar
  );

  return {
    exactClips: clipResults.exact,
    similarClips: clipResults.similar,
    exactRecs: recResults.exact,
    similarRecs: recResults.similar,
  };
}

export function findSimilarClips(
  clips: ClipItem[],
  rawQuery: string,
  limit = 6
): SearchEntryResult<ClipItem>[] {
  return searchCollection(
    clips,
    rawQuery,
    (clip) => `${clip.originalTitle || ''} ${clip.characters} ${clip.representation} ${clip.year}`,
    limit,
    (clip) => clip.originalTitle || ''
  ).similar;
}
