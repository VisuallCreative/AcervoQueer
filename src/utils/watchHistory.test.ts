import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ClipItem } from '../types';
import {
  addWatchEntry,
  formatTimestamp,
  getProgressPercent,
  mergeWatchHistories,
  parseTimestampInput,
  parseWatchHistory,
  removeWatchEntry,
  resolveContinueWatching,
  shuffleItems,
  shuffleWithSeed,
} from './watchHistory';

function makeClip(id: string, title: string): ClipItem {
  return {
    id,
    title,
    productionType: 'filme',
    seasonEpisode: '',
    year: '2024',
    posterUrl: '',
    videoUrl: 'https://drive.google.com/file/d/1234567890abc/view',
    videoSource: 'gdrive',
    driveFileId: '1234567890abc',
    description: 'Cena de teste',
    curatorNote: '',
    characters: '',
    representation: 'LGBTQIAPN+',
    categoryIds: ['filmes-lgbtqiapn'],
    duration: '',
    embeddable: true,
    isFeatured: false,
    isDemo: false,
    authorId: 'admin',
    createdAtMs: 1000,
    updatedAtMs: 1000,
  };
}

describe('watchHistory', () => {
  it('parses valid entries sorted by newest and ignores malformed records', () => {
    const raw = JSON.stringify([
      { clipId: 'a', watchedAt: 100, stoppedAtSec: 120, durationSec: 600 },
      { clipId: '', watchedAt: 500 },
      null,
      { clipId: 'b', watchedAt: 300 },
      { clipId: 'a', watchedAt: 50 },
    ]);
    const parsed = parseWatchHistory(raw);
    assert.deepEqual(parsed, [
      { clipId: 'b', watchedAt: 300 },
      { clipId: 'a', watchedAt: 100, stoppedAtSec: 120, durationSec: 600 },
    ]);
  });

  it('returns empty array on corrupt JSON', () => {
    assert.deepEqual(parseWatchHistory('{not-json'), []);
    assert.deepEqual(parseWatchHistory(null), []);
  });

  it('deduplicates, preserves stoppedAtSec, and enforces max cap', () => {
    let entries = addWatchEntry([], 'c1', 100, 3, { stoppedAtSec: 250, durationSec: 500 });
    entries = addWatchEntry(entries, 'c2', 200, 3);
    entries = addWatchEntry(entries, 'c3', 300, 3);
    entries = addWatchEntry(entries, 'c1', 400, 3);
    assert.deepEqual(
      entries.map((e) => e.clipId),
      ['c1', 'c3', 'c2']
    );
    assert.equal(entries[0].stoppedAtSec, 250);
    assert.equal(entries[0].durationSec, 500);
    entries = addWatchEntry(entries, 'c4', 500, 3);
    assert.deepEqual(
      entries.map((e) => e.clipId),
      ['c4', 'c1', 'c3']
    );
  });

  it('merges local and cloud watch histories keeping newest timestamp', () => {
    const local = [
      { clipId: 'c1', watchedAt: 100, stoppedAtSec: 90 },
      { clipId: 'c2', watchedAt: 500, stoppedAtSec: 300 },
    ];
    const remote = [
      { clipId: 'c1', watchedAt: 400, stoppedAtSec: 180, durationSec: 900 },
      { clipId: 'c3', watchedAt: 200 },
    ];
    const merged = mergeWatchHistories(local, remote);
    assert.deepEqual(
      merged.map((e) => e.clipId),
      ['c2', 'c1', 'c3']
    );
    assert.equal(merged[1].stoppedAtSec, 180);
    assert.equal(merged[1].durationSec, 900);
  });

  it('formats and parses resume timestamps cleanly', () => {
    assert.equal(formatTimestamp(0), '');
    assert.equal(formatTimestamp(125), '02:05');
    assert.equal(formatTimestamp(3723), '1:02:03');

    assert.equal(parseTimestampInput('42:15'), 42 * 60 + 15);
    assert.equal(parseTimestampInput('1:02:03'), 3723);
    assert.equal(parseTimestampInput('1h20m'), 4800);
    assert.equal(parseTimestampInput('02h39'), 9540);
    assert.equal(parseTimestampInput('35'), 2100);
    assert.equal(parseTimestampInput('invalid'), null);
    assert.equal(parseTimestampInput('12:99'), null);
  });

  it('calculates bounded progress percentages', () => {
    assert.equal(getProgressPercent(300, 600), 50);
    assert.equal(getProgressPercent(900, 600), 100);
    assert.equal(getProgressPercent(0, 600), 0);
    assert.equal(getProgressPercent(300, undefined), 0);
  });

  it('removes a single clip entry cleanly', () => {
    const entries = [
      { clipId: 'c1', watchedAt: 200 },
      { clipId: 'c2', watchedAt: 100 },
    ];
    assert.deepEqual(removeWatchEntry(entries, 'c1'), [{ clipId: 'c2', watchedAt: 100 }]);
  });

  it('resolves existing clips and skips deleted ones', () => {
    const clips = [makeClip('c1', 'Um'), makeClip('c3', 'Três')];
    const entries = [
      { clipId: 'c3', watchedAt: 300 },
      { clipId: 'deleted', watchedAt: 200 },
      { clipId: 'c1', watchedAt: 100 },
    ];
    const resolved = resolveContinueWatching(entries, clips);
    assert.deepEqual(
      resolved.map((c) => c.id),
      ['c3', 'c1']
    );
  });

  it('shuffles items without mutating the source array', () => {
    const input = [1, 2, 3, 4];
    let step = 0;
    const seq = [0.1, 0.7, 0.3];
    const result = shuffleItems(input, () => seq[step++ % seq.length]);
    assert.deepEqual(input, [1, 2, 3, 4]);
    assert.equal(result.length, 4);
    assert.deepEqual([...result].sort(), [1, 2, 3, 4]);
  });

  it('shuffleWithSeed is deterministic per seed and varies across seeds', () => {
    const items = Array.from({ length: 12 }, (_, i) => `item-${i}`);
    const first = shuffleWithSeed(items, 'visit-a:cat-1');
    const repeated = shuffleWithSeed(items, 'visit-a:cat-1');
    const otherCat = shuffleWithSeed(items, 'visit-a:cat-2');
    const otherVisit = shuffleWithSeed(items, 'visit-b:cat-1');

    assert.deepEqual(first, repeated);
    assert.deepEqual([...first].sort(), [...items].sort());
    assert.notDeepEqual(first, otherCat);
    assert.notDeepEqual(first, otherVisit);
  });
});
