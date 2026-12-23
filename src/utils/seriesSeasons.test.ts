import assert from 'node:assert/strict';
import test from 'node:test';
import { ClipItem, SeriesEpisodeItem } from '../types';
import {
  buildSeasonSelectorItems,
  getNextSeasonLabel,
  hasStaleTopLevelSingleLink,
} from './seriesSeasons';

function makeEp(partial: Partial<SeriesEpisodeItem> & { id: string }): SeriesEpisodeItem {
  return {
    season: 'Temporada 1',
    episode: '',
    title: '',
    videoUrlSubtitled: '',
    videoUrlDubbed: '',
    ...partial,
  };
}

function makeClip(overrides: Partial<ClipItem> = {}): ClipItem {
  return {
    id: 'clip-1',
    title: 'Minha Série',
    productionType: 'serie',
    seasonEpisode: '',
    videoUrl: 'https://drive.google.com/drive/folders/folder1',
    videoSource: 'gdrive',
    videoUrlSubtitled: 'https://drive.google.com/drive/folders/folder1',
    videoUrlDubbed: '',
    episodes: [],
    driveFileId: 'folder1',
    posterUrl: '',
    description: 'Sinopse',
    characters: '',
    categoryIds: [],
    representation: 'LGBTQIAPN+',
    year: '2025',
    duration: '',
    curatorNote: '',
    embeddable: true,
    isFeatured: false,
    isDemo: false,
    authorId: 'u1',
    createdAtMs: 0,
    updatedAtMs: 0,
    ...overrides,
  };
}

test('getNextSeasonLabel increments season numbers automatically', () => {
  assert.equal(getNextSeasonLabel([]), 'Temporada 1');
  assert.equal(getNextSeasonLabel([], true), 'Temporada 2');
  assert.equal(
    getNextSeasonLabel([makeEp({ id: '1', season: 'Temporada 1' })]),
    'Temporada 2'
  );
  assert.equal(
    getNextSeasonLabel([
      makeEp({ id: '1', season: 'T01' }),
      makeEp({ id: '2', season: 'Temporada 2' }),
    ]),
    'Temporada 3'
  );
});

test('buildSeasonSelectorItems preserves top-level season 1 link when extra seasons exist', () => {
  const clip = makeClip({
    videoUrlSubtitled: 'https://drive.google.com/drive/folders/temp1',
    episodes: [
      makeEp({
        id: 's2',
        season: 'Temporada 2',
        title: 'Temporada completa (pasta)',
        videoUrlSubtitled: 'https://drive.google.com/drive/folders/temp2',
      }),
    ],
  });

  const combined = buildSeasonSelectorItems(clip);
  assert.equal(combined.length, 2);
  assert.equal(combined[0].season, 'Temporada 1');
  assert.equal(combined[0].videoUrlSubtitled, 'https://drive.google.com/drive/folders/temp1');
  assert.equal(combined[1].season, 'Temporada 2');
});

test('buildSeasonSelectorItems does not duplicate URLs already listed in episodes', () => {
  const clip = makeClip({
    videoUrlSubtitled: 'https://drive.google.com/drive/folders/temp1',
    episodes: [
      makeEp({
        id: 's1',
        season: 'Temporada 1',
        videoUrlSubtitled: 'https://drive.google.com/drive/folders/temp1',
      }),
      makeEp({
        id: 's2',
        season: 'Temporada 2',
        videoUrlSubtitled: 'https://drive.google.com/drive/folders/temp2',
      }),
    ],
  });

  const combined = buildSeasonSelectorItems(clip);
  assert.equal(combined.length, 2);
  assert.equal(combined[0].id, 's1');
});

test('buildSeasonSelectorItems skips stale single-file top-level link when numbered Season 1 episodes exist', () => {
  const clip = makeClip({
    seasonEpisode: 'T01 • E08',
    videoUrl: 'https://drive.google.com/file/d/OLD_CLOSE_FILE/view',
    videoUrlSubtitled: 'https://drive.google.com/file/d/OLD_CLOSE_FILE/view',
    episodes: [
      makeEp({
        id: 'ep1',
        season: 'Temporada 1',
        episode: 'E01',
        title: "You're Wonderful",
        videoUrlSubtitled: 'https://drive.google.com/file/d/REAL_EP1/view',
      }),
      makeEp({
        id: 'ep2',
        season: 'Temporada 1',
        episode: 'E02',
        title: 'Bulletproof',
        videoUrlSubtitled: 'https://drive.google.com/file/d/REAL_EP2/view',
      }),
    ],
  });

  assert.equal(
    hasStaleTopLevelSingleLink(
      clip.episodes || [],
      clip.videoUrlSubtitled || '',
      clip.videoUrlDubbed || ''
    ),
    true
  );
  const combined = buildSeasonSelectorItems(clip);
  assert.equal(combined.length, 2);
  assert.equal(combined[0].id, 'ep1');
  assert.equal(combined[0].videoUrlSubtitled, 'https://drive.google.com/file/d/REAL_EP1/view');
});

test('hasStaleTopLevelSingleLink stays false for folders, matching URLs, or Season 2-only numbered lists', () => {
  const season1Eps = [
    makeEp({
      id: 'ep1',
      season: 'Temporada 1',
      episode: 'E01',
      videoUrlSubtitled: 'https://drive.google.com/file/d/REAL_EP1/view',
    }),
  ];
  assert.equal(
    hasStaleTopLevelSingleLink(season1Eps, 'https://drive.google.com/drive/folders/folder1', ''),
    false
  );
  assert.equal(
    hasStaleTopLevelSingleLink(season1Eps, 'https://drive.google.com/file/d/REAL_EP1/view', ''),
    false
  );
  assert.equal(
    hasStaleTopLevelSingleLink(
      [makeEp({ id: 's2e1', season: 'Temporada 2', episode: 'E01', videoUrlSubtitled: 'https://drive.google.com/file/d/S2E1/view' })],
      'https://drive.google.com/file/d/S1_SPECIAL/view',
      ''
    ),
    false
  );
});

test('buildSeasonSelectorItems returns empty array when no extra episodes exist', () => {
  assert.deepEqual(buildSeasonSelectorItems(makeClip()), []);
  assert.deepEqual(buildSeasonSelectorItems(undefined), []);
});
