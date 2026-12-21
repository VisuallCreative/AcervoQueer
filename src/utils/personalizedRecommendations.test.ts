import test from 'node:test';
import assert from 'node:assert/strict';
import { ClipItem, CommunityStatSummary } from '../types';
import { computePersonalizedRecommendations } from './personalizedRecommendations';
import { createEmptyLibraryState } from './userLibrary';

function makeClip(id: string, categoryIds: string[], representation: string, overrides: Partial<ClipItem> = {}): ClipItem {
  return {
    id,
    title: id,
    productionType: 'filme',
    seasonEpisode: '',
    videoUrl: '',
    videoSource: 'gdrive',
    driveFileId: '',
    posterUrl: '',
    description: '',
    characters: '',
    categoryIds,
    representation,
    year: '2024',
    duration: '01h30',
    curatorNote: '',
    embeddable: true,
    isFeatured: false,
    isDemo: false,
    authorId: 'admin',
    createdAtMs: 1000,
    updatedAtMs: 1000,
    ...overrides,
  };
}

test('computePersonalizedRecommendations surfaces matches across favorites, ratings, watched, and hidden gems', () => {
  const clips = [
    makeClip('fav-romance', ['romance'], 'Sáfico', { isFeatured: true }),
    makeClip('match-romance', ['romance', 'comedia'], 'Sáfico'),
    makeClip('gem-indie', ['documentario'], 'Trans', { createdAtMs: 100 }),
    makeClip('popular-drama', ['drama'], 'Gays', { isFeatured: true }),
  ];

  const stats = new Map<string, CommunityStatSummary>([
    ['popular-drama', { clipId: 'popular-drama', favoritesCount: 20, watchedCount: 30, ratingCount: 10, averageRating: 9, recentScore: 50 }],
  ]);

  const library = {
    ...createEmptyLibraryState(),
    favorites: ['fav-romance'],
    ratings: { 'fav-romance': 9 },
  };

  const shelves = computePersonalizedRecommendations(clips, library, stats, ['fav-romance'], 4);
  assert.equal(shelves.fromFavorites[0]?.id, 'match-romance');
  assert.equal(shelves.fromRatings[0]?.id, 'match-romance');
  assert.equal(shelves.similarToWatched[0]?.id, 'match-romance');
  assert.equal(shelves.topPreferredGenreSlugs[0], 'romance');
  assert.equal(shelves.hiddenGems[0]?.id, 'gem-indie');
});
