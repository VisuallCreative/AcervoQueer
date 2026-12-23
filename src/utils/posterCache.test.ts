import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildPosterCacheKey,
  countMissingStrippedKeys,
  extractPosterEntries,
  mergeCachedPosters,
  shouldSkipFirestoreFetch,
} from './posterCache';

describe('posterCache', () => {
  it('builds prefixed keys and extracts only non-empty posters', () => {
    assert.equal(buildPosterCacheKey('clip', 'abc'), 'clip:abc');
    assert.equal(buildPosterCacheKey('rec', 'xyz'), 'rec:xyz');

    const entries = extractPosterEntries('clip', [
      { id: 'c1', posterUrl: 'data:image/webp;base64,AAA=', updatedAtMs: 123 },
      { id: 'c2', posterUrl: '   ', updatedAtMs: 456 },
      { id: 'c3', posterUrl: '' },
    ]);
    assert.equal(entries.length, 1);
    assert.deepEqual(entries[0], {
      key: 'clip:c1',
      posterUrl: 'data:image/webp;base64,AAA=',
      updatedAtMs: 123,
    });
  });

  it('merges cached posters without overwriting already populated values', () => {
    const posterMap = new Map<string, string>([
      ['clip:c1', 'data:image/jpeg;base64,CACHED1'],
      ['clip:c2', 'data:image/jpeg;base64,CACHED2'],
    ]);
    const items = [
      { id: 'c1', posterUrl: 'data:image/jpeg;base64,FRESH1' },
      { id: 'c2', posterUrl: '' },
      { id: 'c3', posterUrl: '' },
    ];

    const result = mergeCachedPosters('clip', items, posterMap);
    assert.equal(result.changed, true);
    assert.equal(result.restoredCount, 1);
    assert.equal(result.missingCount, 1);
    assert.equal(result.items[0].posterUrl, 'data:image/jpeg;base64,FRESH1');
    assert.equal(result.items[1].posterUrl, 'data:image/jpeg;base64,CACHED2');
    assert.equal(result.items[2].posterUrl, '');
  });

  it('decides accurately when to skip Firestore refetch using strippedKeys', () => {
    const posterMap = new Map<string, string>([
      ['clip:c1', 'data:image/webp;base64,AAA='],
      ['rec:r1', 'data:image/webp;base64,BBB='],
    ]);

    assert.equal(
      countMissingStrippedKeys(['clip:c1', 'rec:r1'], posterMap),
      0
    );
    assert.equal(
      countMissingStrippedKeys(['clip:c1', 'clip:c2'], posterMap),
      1
    );

    assert.equal(
      shouldSkipFirestoreFetch({
        cachedFresh: true,
        postersStripped: true,
        strippedKeys: ['clip:c1', 'rec:r1'],
        posterMap,
      }),
      true
    );
    assert.equal(
      shouldSkipFirestoreFetch({
        cachedFresh: true,
        postersStripped: true,
        strippedKeys: ['clip:c1', 'clip:c2'],
        posterMap,
      }),
      false
    );
    assert.equal(
      shouldSkipFirestoreFetch({
        cachedFresh: true,
        postersStripped: true,
        strippedKeys: [],
        posterMap,
      }),
      false
    );
    assert.equal(
      shouldSkipFirestoreFetch({
        cachedFresh: false,
        postersStripped: true,
        strippedKeys: ['clip:c1'],
        posterMap,
      }),
      false
    );
    assert.equal(
      shouldSkipFirestoreFetch({
        cachedFresh: true,
        postersStripped: false,
        strippedKeys: [],
        posterMap: new Map(),
      }),
      true
    );
  });
});
