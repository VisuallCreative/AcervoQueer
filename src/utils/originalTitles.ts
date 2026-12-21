import { ProductionType } from '../types';

function normalizeKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`´]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Curated map of verified original titles for all titles currently in Acervo Queer,
 * indexed by Firestore document ID for exact resolution.
 */
export const KNOWN_ORIGINAL_TITLES_BY_ID: Record<string, string> = {
  'clip-mxtyf5xd-3g1g4do0': 'La bola negra',
  'clip-mxtzhf31-bwujgm8w': "God's Own Country",
  'clip-mxu20hjq-7cbdydoe': '10DANCE (テンダンス)',
  'clip-mxu24tns-yyxun64y': 'Imagine Me & You',
  'clip-mxu27yfz-01olt23x': "But I'm a Cheerleader",
  'clip-mxu2adyb-vpwa8qxk': 'Happiest Season',
  'clip-mxu2edcy-dyqgl5x2': 'Prayers for Bobby',
  'clip-mxu2hfgs-asby7iav': 'Extraña forma de vida',
  'clip-mxu2jy24-m0pxyye7': 'Twinless',
  'clip-mxu2m2i8-7gasu5rx': 'Plata quemada',
  'clip-mxu2q8tn-8t1lzxan': 'Those About to Die',
  'clip-mxu2soe4-0381maj1': 'Riley',
  'clip-mxu2v9b0-cmapua9j': 'My Own Private Idaho',
  'clip-mxu2yxw0-adalp1xs': 'Crash',
  'clip-mxuxki4x-r8z1pufe': 'Été 85',
  'clip-mxuxmxk6-mvcj86ww': 'Portrait de la jeune fille en feu',
  'clip-mxuy5s41-wot72jrp': '怪物 (Kaibutsu)',
  'clip-mxuy8fph-jrlwfvax': 'Maurice',
  'clip-mxuyatmc-lfml5djf': 'Matthias & Maxime',
  'clip-mxuytnet-89mn42ay': 'Ang Lihim ni Antonio',
  'clip-mxuz06ee-jim1leo2': 'Love Lies Bleeding',
  'clip-mxuz5a76-96t56i10': 'Invisible Boys',
  'clip-mxuz7wg9-alosxgpa': 'Wildhood',
  'clip-mxuzs8hq-1krs1027': 'SKAM France',
  'clip-mxuzuprb-u4makv63': 'Mysterious Skin',
  'clip-mxuzx2wj-zmpr8f1k': 'Tom à la ferme',
  'clip-mxuzzncf-vpg98nxq': 'Femme',
  'clip-mxv027wl-q8cr7a5u': 'Queer',
  'clip-mxv05ezl-gqjoaka9': 'Adults',
  'clip-mxv08lgk-ss4iims5': 'Homem com H',
  'clip-mxv0c1dz-2jjdwfh5': "Stranizza d'amuri",
  'clip-mxv0eove-7s028rjv': 'Call Me by Your Name',
  'clip-mxv0j32u-m07b5p3d': 'Quinze Dias',
  'clip-mxv0mg28-v47l0gnz': 'On the Sea',
  'clip-mxv0pej0-z2kfwm00': 'Hellbent',
  'clip-mxv0s0l9-vw626aze': 'The Body',
  'clip-mxv0umhd-5r0jbthj': 'Proud',
  'clip-mxv0we8g-eucpojk4': 'Ammonite',
  'clip-mxv0yldf-g1jdqknn': '刻在你心底的名字 (Kē Zài Nǐ Xīndǐ De Míngzì)',
  'clip-mxv10iho-t861lgg9': 'Hoje Eu Quero Voltar Sozinho',
  'clip-mxv1rpa7-sjf1wn11': 'Close',
  'clip-mxv1ufdf-xfvblj43': 'Fellow Travelers',
  'clip-mxv1y4mq-g9ltz4ip': 'Red, White & Royal Blue',
  'clip-mxv1zzlg-bfnkfnsf': 'Moonlight',
  'clip-mxv21wpb-7m8j2sma': 'Brokeback Mountain',
  'clip-mxv245ou-1jifnpbw': 'Leviticus',
  'clip-mxv26k0e-kz6wd5en': 'Les Braves',
  'clip-mxv29lyf-tew8owll': 'Sebastian',
  'clip-mxv2bqb5-7xn2a44i': 'No Night Is Too Long',
  'clip-mxv2f8co-tusxfri5': 'Heated Rivalry',
  'clip-mxwtstuv-n0ub5o6t': 'Heartstopper: Forever',
  'clip-mxwu2uvf-sqc2ohf3': 'Holding the Man',
  'clip-mxwub24f-4pkveuc3': 'Zečji nasip',
  'clip-mxwutym7-hph2pvjn': 'Un rubio',
  'clip-mxwv9gtq-ejgb3ugj': 'Bros',
};

/**
 * Curated fallback map keyed by normalized display title.
 */
export const KNOWN_ORIGINAL_TITLES_BY_TITLE: Record<string, string> = {
  'la bola negra': 'La bola negra',
  'gods own country': "God's Own Country",
  '10dance': '10DANCE (テンダンス)',
  'imagine eu e voce': 'Imagine Me & You',
  'nunca fui santa': "But I'm a Cheerleader",
  'alguem avisa': 'Happiest Season',
  'oracoes para bobby': 'Prayers for Bobby',
  'estranha forma de vida': 'Extraña forma de vida',
  'twinless um gemeo a menos': 'Twinless',
  'twinless': 'Twinless',
  'plata quemada': 'Plata quemada',
  'those about to die': 'Those About to Die',
  'entre garotos': 'Riley',
  'garotos de programa': 'My Own Private Idaho',
  'crash estranhos prazeres': 'Crash',
  'verao de 85': 'Été 85',
  'retrato de uma jovem em chamas': 'Portrait de la jeune fille en feu',
  'monster': '怪物 (Kaibutsu)',
  'maurice': 'Maurice',
  'matthias maxime': 'Matthias & Maxime',
  'o segredo de antonio': 'Ang Lihim ni Antonio',
  'love lies bleeding o amor sangra': 'Love Lies Bleeding',
  'invisible boys': 'Invisible Boys',
  'wildhood busca pelas raizes': 'Wildhood',
  'skam france': 'SKAM France',
  'misterios da carne': 'Mysterious Skin',
  'tom na fazenda': 'Tom à la ferme',
  'femme': 'Femme',
  'queer': 'Queer',
  'adults': 'Adults',
  'homem com h': 'Homem com H',
  'fireworks': "Stranizza d'amuri",
  'me chame pelo seu nome': 'Call Me by Your Name',
  'quinze dias': 'Quinze Dias',
  'on the sea': 'On the Sea',
  'hellbent halloween sangrento': 'Hellbent',
  'the body': 'The Body',
  'proud orgulho': 'Proud',
  'ammonite': 'Ammonite',
  'seu nome gravado em mim': '刻在你心底的名字 (Kē Zài Nǐ Xīndǐ De Míngzì)',
  'hoje eu quero voltar sozinho': 'Hoje Eu Quero Voltar Sozinho',
  'close': 'Close',
  'fellow travelers': 'Fellow Travelers',
  'vermelho branco e sangue azul': 'Red, White & Royal Blue',
  'moonlight sob a luz do luar': 'Moonlight',
  'o segredo de brokeback mountain': 'Brokeback Mountain',
  'leviticus ritual de sangue': 'Leviticus',
  'coward': 'Les Braves',
  'sebastian': 'Sebastian',
  'no night is too long': 'No Night Is Too Long',
  'heated rivalry': 'Heated Rivalry',
  'heartstopper forever': 'Heartstopper: Forever',
  'holding the man': 'Holding the Man',
  'sandbag dam': 'Zečji nasip',
  'the blonde one': 'Un rubio',
  'mais que amigos': 'Bros',
};

export function lookupKnownOriginalTitle(title: string, id?: string): string {
  if (id && KNOWN_ORIGINAL_TITLES_BY_ID[id]) {
    return KNOWN_ORIGINAL_TITLES_BY_ID[id];
  }
  const key = normalizeKey(title);
  if (!key) return '';
  return KNOWN_ORIGINAL_TITLES_BY_TITLE[key] || '';
}

export function resolveOriginalTitle(clip: {
  id?: string;
  title: string;
  originalTitle?: string;
}): string {
  const explicit = (clip.originalTitle || '').trim();
  if (explicit) return explicit;
  return lookupKnownOriginalTitle(clip.title, clip.id);
}

export function shouldShowSeparateOriginalTitle(title: string, originalTitle?: string): boolean {
  const cleanOriginal = (originalTitle || '').trim();
  if (!cleanOriginal) return false;
  return normalizeKey(title) !== normalizeKey(cleanOriginal);
}

export interface OriginalTitleLookupResult {
  status: 'found' | 'not_found' | 'error';
  originalTitle: string;
  source: 'catalog' | 'wikidata' | 'tvmaze' | 'none';
  message: string;
}

const FILM_TYPES = new Set(['Q11424', 'Q24869', 'Q202866', 'Q24856', 'Q506240', 'Q29168811']);
const SERIES_TYPES = new Set([
  'Q5398426',
  'Q1259759',
  'Q15416',
  'Q117467246',
  'Q526877',
  'Q581714',
]);

function extractYearFromInput(value?: string): number | null {
  const match = (value || '').match(/(19|20)\d{2}/);
  return match ? Number(match[0]) : null;
}

function extractWikidataYear(claims: Record<string, unknown> | undefined): number | null {
  const dateProps = ['P577', 'P580'];
  for (const prop of dateProps) {
    const entries = claims?.[prop];
    if (!Array.isArray(entries)) continue;
    for (const entry of entries) {
      const time = (entry as { mainsnak?: { datavalue?: { value?: { time?: string } } } })?.mainsnak
        ?.datavalue?.value?.time;
      if (typeof time === 'string') {
        const match = time.match(/([+-]?\d{4})/);
        if (match) return Math.abs(Number(match[1]));
      }
    }
  }
  return null;
}

function extractWikidataTitle(
  entity: Record<string, unknown>
): string {
  const claims = entity.claims as Record<string, unknown> | undefined;
  const p1476 = claims?.P1476;
  if (Array.isArray(p1476) && p1476.length > 0) {
    const first = p1476[0] as {
      mainsnak?: { datavalue?: { value?: { text?: string; language?: string } } };
    };
    const text = first?.mainsnak?.datavalue?.value?.text;
    if (typeof text === 'string' && text.trim()) {
      return text.trim();
    }
  }

  const labels = entity.labels as Record<string, { value?: string }> | undefined;
  const langClaims = claims?.P364;
  if (Array.isArray(langClaims) && labels) {
    // Prefer original English label if present and no P1476 exists
    if (labels.en?.value?.trim()) return labels.en.value.trim();
  }
  return labels?.en?.value?.trim() || labels?.pt?.value?.trim() || '';
}

async function safeFetchJson(url: string): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const text = await res.text();
    if (!text.trim().startsWith('{') && !text.trim().startsWith('[')) return null;
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function resolveBestWikidataEntity(
  ids: string[],
  targetYear: number | null,
  productionType: ProductionType
): Promise<string> {
  if (ids.length === 0) return '';

  const entityUrl =
    `https://www.wikidata.org/w/api.php?action=wbgetentities` +
    `&ids=${encodeURIComponent(ids.join('|'))}` +
    `&props=claims|labels|descriptions&format=json&origin=*`;

  const entityData = await safeFetchJson(entityUrl);
  const entities = (entityData?.entities || {}) as Record<string, Record<string, unknown>>;

  let bestScore = -1;
  let bestTitle = '';

  for (let i = 0; i < ids.length; i += 1) {
    const id = ids[i];
    const entity = entities[id];
    if (!entity) continue;

    const claims = entity.claims as Record<string, unknown> | undefined;
    const p31List = Array.isArray(claims?.P31)
      ? (claims.P31 as Array<{ mainsnak?: { datavalue?: { value?: { id?: string } } } }>)
          .map((c) => c?.mainsnak?.datavalue?.value?.id)
          .filter((v): v is string => Boolean(v))
      : [];

    const isFilm = p31List.some((qid) => FILM_TYPES.has(qid));
    const isSeries = p31List.some((qid) => SERIES_TYPES.has(qid));
    if (!isFilm && !isSeries) continue;

    let score = Math.max(0, 6 - i);
    if (productionType === 'filme' && isFilm) score += 20;
    if (productionType === 'serie' && isSeries) score += 20;

    const entityYear = extractWikidataYear(claims);
    if (targetYear && entityYear) {
      if (entityYear === targetYear) score += 30;
      else if (Math.abs(entityYear - targetYear) === 1) score += 12;
      else score -= 18;
    }

    const candidateTitle = extractWikidataTitle(entity);
    if (!candidateTitle) continue;
    const hasOfficialP1476 = Array.isArray(claims?.P1476) && claims.P1476.length > 0;
    if (hasOfficialP1476) score += 10;

    if (score > bestScore) {
      bestScore = score;
      bestTitle = candidateTitle;
    }
  }

  return bestScore >= 10 ? bestTitle : '';
}

async function searchWikidataOriginalTitle(
  title: string,
  targetYear: number | null,
  productionType: ProductionType,
  language: 'pt' | 'en'
): Promise<string> {
  const searchUrl =
    `https://www.wikidata.org/w/api.php?action=wbsearchentities` +
    `&search=${encodeURIComponent(title)}` +
    `&language=${language}&format=json&limit=6&origin=*`;

  const searchData = await safeFetchJson(searchUrl);
  const candidates = Array.isArray(searchData?.search)
    ? (searchData.search as Array<{ id?: string }>)
    : [];

  const ids = candidates
    .map((item) => item.id)
    .filter((id): id is string => typeof id === 'string' && /^Q\d+$/.test(id));

  return resolveBestWikidataEntity(ids, targetYear, productionType);
}

async function searchPtWikipediaOriginalTitle(
  title: string,
  targetYear: number | null,
  productionType: ProductionType
): Promise<string> {
  const queryText = targetYear ? `${title} ${targetYear}` : title;
  const searchUrl =
    `https://pt.wikipedia.org/w/api.php?action=query&list=search` +
    `&srsearch=${encodeURIComponent(queryText)}&format=json&srlimit=4&origin=*`;

  const searchData = await safeFetchJson(searchUrl);
  const results = Array.isArray((searchData?.query as { search?: unknown[] } | undefined)?.search)
    ? ((searchData?.query as { search: Array<{ title?: string }> }).search)
    : [];

  const titles = results
    .map((item) => item.title?.trim())
    .filter((t): t is string => Boolean(t));

  if (titles.length === 0) return '';

  const propsUrl =
    `https://pt.wikipedia.org/w/api.php?action=query` +
    `&titles=${encodeURIComponent(titles.join('|'))}` +
    `&prop=pageprops&ppprop=wikibase_item&format=json&origin=*`;

  const propsData = await safeFetchJson(propsUrl);
  const pages = Object.values(
    ((propsData?.query as { pages?: Record<string, { pageprops?: { wikibase_item?: string } }> } | undefined)
      ?.pages || {})
  );
  const qids = pages
    .map((p) => p?.pageprops?.wikibase_item)
    .filter((id): id is string => typeof id === 'string' && /^Q\d+$/.test(id));

  return resolveBestWikidataEntity(qids, targetYear, productionType);
}

async function searchTvMazeOriginalTitle(
  title: string,
  targetYear: number | null
): Promise<string> {
  const url = `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(title)}`;
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return '';
    const data = (await res.json()) as Array<{
      score?: number;
      show?: { name?: string; premiered?: string };
    }>;
    if (!Array.isArray(data) || data.length === 0) return '';

    if (targetYear) {
      const exactYearMatch = data.find((entry) => {
        const y = extractYearFromInput(entry?.show?.premiered);
        return y === targetYear && entry?.show?.name?.trim();
      });
      if (exactYearMatch?.show?.name) return exactYearMatch.show.name.trim();
    }

    return data[0]?.show?.name?.trim() || '';
  } catch {
    return '';
  }
}

/**
 * Looks up the original title directly in the browser (zero API key, CORS-friendly):
 * 1) Local verified catalog map
 * 2) Wikidata (official P1476 original title, scored by type + year)
 * 3) Portuguese Wikipedia -> Wikidata redirect resolver
 * 4) TVmaze fallback for series
 */
export async function fetchOriginalTitleOnline(params: {
  title: string;
  year?: string;
  productionType?: ProductionType;
  id?: string;
}): Promise<OriginalTitleLookupResult> {
  const cleanTitle = (params.title || '').trim();
  if (!cleanTitle) {
    return {
      status: 'error',
      originalTitle: '',
      source: 'none',
      message: 'Informe o título do filme ou série antes de buscar o título original.',
    };
  }

  const localHit = lookupKnownOriginalTitle(cleanTitle, params.id);
  if (localHit) {
    return {
      status: 'found',
      originalTitle: localHit,
      source: 'catalog',
      message: `Título original encontrado: ${localHit}`,
    };
  }

  const productionType: ProductionType = params.productionType === 'serie' ? 'serie' : 'filme';
  const targetYear = extractYearFromInput(params.year);

  const wikiPt = await searchWikidataOriginalTitle(cleanTitle, targetYear, productionType, 'pt');
  if (wikiPt) {
    return {
      status: 'found',
      originalTitle: wikiPt,
      source: 'wikidata',
      message: `Título original encontrado: ${wikiPt}`,
    };
  }

  const wpTitle = await searchPtWikipediaOriginalTitle(cleanTitle, targetYear, productionType);
  if (wpTitle) {
    return {
      status: 'found',
      originalTitle: wpTitle,
      source: 'wikidata',
      message: `Título original encontrado: ${wpTitle}`,
    };
  }

  const wikiEn = await searchWikidataOriginalTitle(cleanTitle, targetYear, productionType, 'en');
  if (wikiEn) {
    return {
      status: 'found',
      originalTitle: wikiEn,
      source: 'wikidata',
      message: `Título original encontrado: ${wikiEn}`,
    };
  }

  if (productionType === 'serie') {
    const tvTitle = await searchTvMazeOriginalTitle(cleanTitle, targetYear);
    if (tvTitle) {
      return {
        status: 'found',
        originalTitle: tvTitle,
        source: 'tvmaze',
        message: `Título original encontrado: ${tvTitle}`,
      };
    }
  }

  return {
    status: 'not_found',
    originalTitle: '',
    source: 'none',
    message:
      'Não encontramos o título original automaticamente. Você pode preencher o campo manualmente.',
  };
}
