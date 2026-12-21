import assert from 'node:assert/strict';
import test from 'node:test';
import { ClipItem, RecommendationItem } from '../types';
import {
  damerauLevenshtein,
  normalizeSearchText,
  scoreTextMatch,
  searchCatalogFuzzy,
} from './fuzzySearch';

function makeClip(id: string, title: string, extra: Partial<ClipItem> = {}): ClipItem {
  return {
    id,
    title,
    productionType: 'filme',
    seasonEpisode: '',
    videoUrl: 'https://drive.google.com/file/d/1234567890abc/view',
    videoSource: 'gdrive',
    driveFileId: '1234567890abc',
    posterUrl: '',
    description: '',
    characters: '',
    categoryIds: [],
    representation: 'LGBTQIAPN+',
    year: '2024',
    duration: '',
    curatorNote: '',
    embeddable: true,
    isFeatured: false,
    isDemo: false,
    authorId: 'u1',
    createdAtMs: 1000,
    updatedAtMs: 1000,
    ...extra,
  };
}

function makeRec(id: string, title: string): RecommendationItem {
  return {
    id,
    title,
    productionType: 'serie',
    year: '2023',
    posterUrl: '',
    synopsis: 'Sinopse',
    representation: 'LGBTQIAPN+',
    curatorReview: 'Otima',
    rating: '5/5',
    categoryIds: [],
    externalUrl: '',
    isFeatured: false,
    isDemo: false,
    authorId: 'u1',
    createdAtMs: 1000,
    updatedAtMs: 1000,
  };
}

const CLIPS: ClipItem[] = [
  makeClip('1', 'Invisible Boys', { productionType: 'serie' }),
  makeClip('2', 'SKAM France', { productionType: 'serie' }),
  makeClip('3', 'Nunca Fui Santa'),
  makeClip('4', "God's Own Country", { characters: 'Johnny e Gheorghe' }),
  makeClip('5', 'Orações Para Bobby'),
  makeClip('6', 'Matthias & Maxime'),
  makeClip('7', 'Verão de 85'),
  makeClip('8', 'Maurice'),
  makeClip('9', 'Twinless: Um Gêmeo a Menos'),
  makeClip('10', 'Love Lies Bleeding: O Amor Sangra'),
];

test('normalizeSearchText strips accents and punctuation', () => {
  assert.equal(normalizeSearchText('Orações Para Bobby!'), 'oracoes para bobby');
  assert.equal(normalizeSearchText('Matthias & Maxime'), 'matthias maxime');
});

test('damerauLevenshtein counts adjacent transposition as one edit', () => {
  assert.equal(damerauLevenshtein('santa', 'snata'), 1);
  assert.equal(damerauLevenshtein('invisible', 'invisble'), 1);
  assert.equal(damerauLevenshtein('bobby', 'boby'), 1);
});

test('scoreTextMatch handles exact, glued, reordered, and character searches', () => {
  assert.equal(scoreTextMatch('oracoes para bobby', 'Orações Para Bobby').kind, 'exact');
  assert.equal(scoreTextMatch('skamfrance', 'SKAM France').kind, 'exact');
  assert.equal(scoreTextMatch('boys invisible', 'Invisible Boys').kind, 'exact');
  assert.equal(scoreTextMatch('gheorghe', "God's Own Country", 'Johnny e Gheorghe').kind, 'exact');
});

test('searchCatalogFuzzy finds close titles when the user misspells the name', () => {
  const invis = searchCatalogFuzzy(CLIPS, [], 'invisble boys');
  assert.equal(invis.exactClips.length, 0);
  assert.equal(invis.similarClips[0]?.item.title, 'Invisible Boys');

  const santa = searchCatalogFuzzy(CLIPS, [], 'nunca fui snata');
  assert.equal(santa.similarClips[0]?.item.title, 'Nunca Fui Santa');

  const skam = searchCatalogFuzzy(CLIPS, [], 'skan france');
  assert.equal(skam.similarClips[0]?.item.title, 'SKAM France');

  const gods = searchCatalogFuzzy(CLIPS, [], 'gods own contry');
  assert.equal(gods.similarClips[0]?.item.title, "God's Own Country");

  const twin = searchCatalogFuzzy(CLIPS, [], 'twinlss');
  assert.equal(twin.similarClips[0]?.item.title, 'Twinless: Um Gêmeo a Menos');

  const maurice = searchCatalogFuzzy(CLIPS, [], 'maurise');
  assert.equal(maurice.similarClips[0]?.item.title, 'Maurice');

  const matthias = searchCatalogFuzzy(CLIPS, [], 'matias maxime');
  assert.equal(matthias.similarClips[0]?.item.title, 'Matthias & Maxime');
});

test('searchCatalogFuzzy avoids false positives for unrelated titles and searches recommendations', () => {
  const unrelated = searchCatalogFuzzy(CLIPS, [], 'Heartstopper');
  assert.equal(unrelated.exactClips.length, 0);
  assert.equal(unrelated.similarClips.length, 0);

  const gibberish = searchCatalogFuzzy(CLIPS, [], 'zzzzqqqqxxxx');
  assert.equal(gibberish.exactClips.length, 0);
  assert.equal(gibberish.similarClips.length, 0);

  const recSearch = searchCatalogFuzzy(CLIPS, [makeRec('r1', 'Heartstopper')], 'heartstoper');
  assert.equal(recSearch.similarRecs[0]?.item.title, 'Heartstopper');
});
