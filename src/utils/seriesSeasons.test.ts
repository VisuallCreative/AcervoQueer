import assert from 'node:assert/strict';
import test from 'node:test';
import { ClipItem, SeriesEpisodeItem } from '../types';
import { buildSeasonSelectorItems, getNextSeasonLabel } from './seriesSeasons';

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

test('buildSeasonSelectorItems returns empty array when no extra episodes exist', () => {
  assert.deepEqual(buildSeasonSelectorItems(makeClip()), []);
  assert.deepEqual(buildSeasonSelectorItems(undefined), []);
});
