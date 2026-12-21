import test from 'node:test';
import assert from 'node:assert/strict';
import { ClipItem, CommunityStatSummary } from '../types';
import {
  filterAndSortAdvanced,
  getUniqueCountries,
  getUniqueYears,
  parseDurationMinutes,
} from './advancedFilters';

function makeClip(overrides: Partial<ClipItem>): ClipItem {
  return {
    id: overrides.id || 'c1',
    title: overrides.title || 'Título',
    productionType: overrides.productionType || 'filme',
    seasonEpisode: '',
    videoUrl: 'https://drive.google.com/file/d/abc/view',
    videoSource: 'gdrive',
    driveFileId: 'abc',
    posterUrl: '',
    description: 'Descrição teste',
    characters: '',
    categoryIds: overrides.categoryIds || ['drama'],
    representation: overrides.representation || 'Gays',
    year: overrides.year || '2024',
    duration: overrides.duration || '01h35',
    curatorNote: '',
    country: overrides.country,
    endingType: overrides.endingType,
    embeddable: true,
    isFeatured: false,
    isDemo: false,
    authorId: 'admin',
    createdAtMs: overrides.createdAtMs || 1000,
    updatedAtMs: overrides.updatedAtMs || 1000,
  };
}

test('parseDurationMinutes parses common Portuguese/English duration formats', () => {
  assert.equal(parseDurationMinutes('01h59'), 119);
  assert.equal(parseDurationMinutes('2h 10min'), 130);
  assert.equal(parseDurationMinutes('Aprox. 49 min por ep'), 49);
  assert.equal(parseDurationMinutes('1:30:00'), 90);
  assert.equal(parseDurationMinutes('desconhecido'), null);
});

test('filterAndSortAdvanced filters by country, year, duration bucket, ending type, and min rating', () => {
  const clips = [
    makeClip({ id: 'br', title: 'Hoje Eu Quero Voltar Sozinho', country: 'Brasil', year: '2014', duration: '01h36', endingType: 'happy' }),
    makeClip({ id: 'fr', title: 'Retrato de uma Jovem em Chamas', country: 'França', year: '2019', duration: '02h02', endingType: 'bittersweet' }),
    makeClip({ id: 'uk', title: 'Curta Britânico', country: 'Reino Unido', year: '2024', duration: '45 min', endingType: 'open' }),
  ];

  const stats = new Map<string, CommunityStatSummary>([
    ['br', { clipId: 'br', favoritesCount: 5, watchedCount: 8, ratingCount: 2, averageRating: 9.5, recentScore: 10 }],
    ['fr', { clipId: 'fr', favoritesCount: 9, watchedCount: 4, ratingCount: 2, averageRating: 8.5, recentScore: 12 }],
  ]);

  assert.deepEqual(getUniqueCountries(clips), ['Brasil', 'França', 'Reino Unido']);
  assert.deepEqual(getUniqueYears(clips), ['2024', '2019', '2014']);

  const byCountry = filterAndSortAdvanced(clips, {
    search: '', productionType: 'all', categorySlug: '', representation: '', country: 'brasil', sortOrder: 'newest',
  }, stats);
  assert.equal(byCountry.length, 1);
  assert.equal(byCountry[0].id, 'br');

  const byLong = filterAndSortAdvanced(clips, {
    search: '', productionType: 'all', categorySlug: '', representation: '', durationBucket: 'long', sortOrder: 'newest',
  }, stats);
  assert.deepEqual(byLong.map((c) => c.id), ['fr']);

  const byEnding = filterAndSortAdvanced(clips, {
    search: '', productionType: 'all', categorySlug: '', representation: '', endingType: 'happy', sortOrder: 'newest',
  }, stats);
  assert.deepEqual(byEnding.map((c) => c.id), ['br']);

  const byMinRating = filterAndSortAdvanced(clips, {
    search: '', productionType: 'all', categorySlug: '', representation: '', minRating: 9, sortOrder: 'top_rated',
  }, stats);
  assert.deepEqual(byMinRating.map((c) => c.id), ['br']);

  const byFavs = filterAndSortAdvanced(clips, {
    search: '', productionType: 'all', categorySlug: '', representation: '', sortOrder: 'most_favorited',
  }, stats);
  assert.equal(byFavs[0].id, 'fr');
});
