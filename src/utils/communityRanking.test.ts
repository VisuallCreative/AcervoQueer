import test from 'node:test';
import assert from 'node:assert/strict';
import { ClipEngagementItem, ClipItem } from '../types';
import { buildCommunityStatsMap, computeCommunityRanking } from './communityRanking';
import { createEmptyLibraryState } from './userLibrary';

function makeClip(id: string, overrides: Partial<ClipItem> = {}): ClipItem {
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
    categoryIds: ['drama'],
    representation: 'LGBTQIAPN+',
    year: '2025',
    duration: '01h40',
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

test('buildCommunityStatsMap aggregates engagement without double-counting current user local state', () => {
  const engagements: ClipEngagementItem[] = [
    { id: 'c1_u1', clipId: 'c1', uid: 'u1', favorite: true, watched: true, rating: 9, updatedAtMs: 5000 },
    { id: 'c1_u2', clipId: 'c1', uid: 'u2', favorite: true, watched: false, rating: 7, updatedAtMs: 5000 },
    { id: 'c2_u2', clipId: 'c2', uid: 'u2', favorite: false, watched: true, rating: 10, updatedAtMs: 5000 },
  ];
  const local = {
    ...createEmptyLibraryState(),
    favorites: ['c1', 'c2'],
    watched: ['c1'],
    ratings: { c1: 9 },
  };
  const stats = buildCommunityStatsMap(engagements, local, 'u1', 6000);
  assert.equal(stats.get('c1')?.favoritesCount, 2);
  assert.equal(stats.get('c1')?.averageRating, 8);
  // c2 wasn't in engagements for u1, so local favorite counts once
  assert.equal(stats.get('c2')?.favoritesCount, 1);
  assert.equal(stats.get('c2')?.averageRating, 10);
});

test('computeCommunityRanking ranks tabs and excludes upcoming releases', () => {
  const clips = [
    makeClip('c1'),
    makeClip('c2', { isFeatured: true }),
    makeClip('upcoming', { isUpcoming: true }),
  ];
  const engagements: ClipEngagementItem[] = [
    { id: 'c1_u1', clipId: 'c1', uid: 'u1', favorite: true, watched: true, rating: 8, updatedAtMs: 10_000 },
    { id: 'c2_u1', clipId: 'c2', uid: 'u1', favorite: false, watched: false, rating: 10, updatedAtMs: 10_000 },
  ];
  const stats = buildCommunityStatsMap(engagements, undefined, null, 11_000);

  const favRanking = computeCommunityRanking(clips, stats, 'most_favorited', 10, 11_000);
  assert.deepEqual(favRanking.map((r) => r.clip.id), ['c1']);

  const topRated = computeCommunityRanking(clips, stats, 'top_rated', 10, 11_000);
  assert.equal(topRated[0].clip.id, 'c2');
  assert.ok(topRated.every((r) => r.clip.id !== 'upcoming'));
});
