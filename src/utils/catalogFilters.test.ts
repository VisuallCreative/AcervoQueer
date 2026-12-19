import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterAndSortClips,
  getRelatedClips,
  getSimilarRecommendations,
  getUniqueRepresentations,
} from './catalogFilters';
import { ClipItem, RecommendationItem } from '../types';

const SAMPLE_CLIPS: ClipItem[] = [
  {
    id: 'c1',
    title: 'Obra Alpha',
    productionType: 'filme',
    seasonEpisode: '',
    videoUrl: 'https://drive.google.com/file/d/1234567890abcdef/view',
    videoSource: 'gdrive',
    driveFileId: '1234567890abcdef',
    posterUrl: '',
    description: 'Encontro marcante na chuva.',
    characters: 'Clara e Helena',
    categoryIds: ['filmes-lgbtqiapn', 'casais-saficos'],
    representation: 'Casal sáfico',
    year: '2024',
    duration: '03:00',
    curatorNote: '',
    embeddable: true,
    isFeatured: true,
    isDemo: false,
    authorId: 'u1',
    createdAtMs: 3000,
    updatedAtMs: 3000,
  },
  {
    id: 'c2',
    title: 'Obra Beta',
    productionType: 'serie',
    seasonEpisode: 'T01 · E06',
    videoUrl: 'https://drive.google.com/file/d/abcdef1234567890/view',
    videoSource: 'gdrive',
    driveFileId: 'abcdef1234567890',
    posterUrl: '',
    description: 'Conversa no terraço ao entardecer.',
    characters: 'Lucas e Rafael',
    categoryIds: ['series-lgbtqiapn', 'casais-gays'],
    representation: 'Casal gay',
    year: '2023',
    duration: '02:44',
    curatorNote: '',
    embeddable: true,
    isFeatured: false,
    isDemo: false,
    authorId: 'u1',
    createdAtMs: 2000,
    updatedAtMs: 2000,
  },
  {
    id: 'c3',
    title: 'A Casa de Vidro',
    productionType: 'filme',
    seasonEpisode: '',
    videoUrl: 'https://drive.google.com/file/d/zzz1234567890abc/view',
    videoSource: 'gdrive',
    driveFileId: 'zzz1234567890abc',
    posterUrl: '',
    description: 'Cena decisiva.',
    characters: 'Marina e Beatriz',
    categoryIds: ['filmes-lgbtqiapn', 'casais-saficos'],
    representation: 'Casal sáfico',
    year: '2022',
    duration: '04:10',
    curatorNote: '',
    embeddable: true,
    isFeatured: false,
    isDemo: false,
    authorId: 'u1',
    createdAtMs: 1000,
    updatedAtMs: 1000,
  },
];

const SAMPLE_RECS: RecommendationItem[] = [
  {
    id: 'r1',
    title: 'Indicação Um',
    productionType: 'filme',
    year: '2024',
    posterUrl: '',
    synopsis: 'Sinopse um.',
    representation: 'Casal sáfico',
    curatorReview: 'Excelente.',
    rating: '5/5',
    categoryIds: ['filmes-lgbtqiapn', 'casais-saficos'],
    externalUrl: '',
    isFeatured: true,
    isDemo: false,
    authorId: 'u1',
    createdAtMs: 2000,
    updatedAtMs: 2000,
  },
  {
    id: 'r2',
    title: 'Indicação Dois',
    productionType: 'serie',
    year: '2023',
    posterUrl: '',
    synopsis: 'Sinopse dois.',
    representation: 'Casal gay',
    curatorReview: 'Sensível.',
    rating: '4.5/5',
    categoryIds: ['series-lgbtqiapn', 'casais-gays'],
    externalUrl: '',
    isFeatured: false,
    isDemo: false,
    authorId: 'u1',
    createdAtMs: 1000,
    updatedAtMs: 1000,
  },
];

test('filterAndSortClips filters by accent-insensitive search on character name', () => {
  const results = filterAndSortClips(SAMPLE_CLIPS, {
    search: 'helena',
    productionType: 'all',
    categorySlug: '',
    representation: '',
    sortOrder: 'newest',
  });
  assert.equal(results.length, 1);
  assert.equal(results[0].id, 'c1');
});

test('filterAndSortClips filters by productionType and category', () => {
  const series = filterAndSortClips(SAMPLE_CLIPS, {
    search: '',
    productionType: 'serie',
    categorySlug: 'casais-gays',
    representation: '',
    sortOrder: 'newest',
  });
  assert.equal(series.length, 1);
  assert.equal(series[0].id, 'c2');
});

test('filterAndSortClips sorts oldest, newest, and title ascending', () => {
  const oldest = filterAndSortClips(SAMPLE_CLIPS, {
    search: '',
    productionType: 'all',
    categorySlug: '',
    representation: '',
    sortOrder: 'oldest',
  });
  const newest = filterAndSortClips(SAMPLE_CLIPS, {
    search: '',
    productionType: 'all',
    categorySlug: '',
    representation: '',
    sortOrder: 'newest',
  });
  const alpha = filterAndSortClips(SAMPLE_CLIPS, {
    search: '',
    productionType: 'all',
    categorySlug: '',
    representation: '',
    sortOrder: 'title_asc',
  });

  assert.equal(oldest[0].id, 'c3');
  assert.equal(newest[0].id, 'c1');
  assert.equal(alpha[0].title, 'A Casa de Vidro');
});

test('getRelatedClips excludes current clip and ranks shared themes first', () => {
  const related = getRelatedClips(SAMPLE_CLIPS[0], SAMPLE_CLIPS, 2);
  assert.equal(related.length, 2);
  assert.ok(!related.some((c) => c.id === 'c1'));
  assert.equal(related[0].id, 'c3');
});

test('getSimilarRecommendations returns ranked recommendations', () => {
  const recs = getSimilarRecommendations(SAMPLE_CLIPS[0], SAMPLE_RECS, 2);
  assert.equal(recs.length, 2);
  assert.equal(recs[0].id, 'r1');
});

test('getUniqueRepresentations deduplicates cleanly', () => {
  const reps = getUniqueRepresentations(SAMPLE_CLIPS);
  assert.deepEqual(reps, ['Casal gay', 'Casal sáfico']);
});
