import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CACHE_FRESH_TTL_MS,
  CACHE_MAX_AGE_MS,
  COMMUNITY_FRESH_TTL_MS,
  collectStrippedPosterKeys,
  isCacheFresh,
  isCacheUsable,
  isLargeInlinePoster,
  stripLargeInlinePosters,
} from './catalogCache';

describe('catalogCache', () => {
  it('checks freshness within TTL and usability within max age', () => {
    const now = 1_700_000_000_000;
    assert.equal(CACHE_FRESH_TTL_MS, 6 * 60 * 60 * 1000);
    assert.equal(COMMUNITY_FRESH_TTL_MS, 12 * 60 * 60 * 1000);
    assert.equal(isCacheFresh(now - 60_000, now), true);
    assert.equal(isCacheFresh(now - 2 * 60 * 60 * 1000, now), true);
    assert.equal(isCacheFresh(now - CACHE_FRESH_TTL_MS - 1, now), false);
    assert.equal(isCacheFresh(now - 8 * 60 * 60 * 1000, now, COMMUNITY_FRESH_TTL_MS), true);
    assert.equal(isCacheFresh(now - COMMUNITY_FRESH_TTL_MS - 1, now, COMMUNITY_FRESH_TTL_MS), false);
    assert.equal(isCacheFresh(0, now), false);

    assert.equal(isCacheUsable(now - CACHE_FRESH_TTL_MS - 5000, now), true);
    assert.equal(isCacheUsable(now - CACHE_MAX_AGE_MS - 1, now), false);
  });

  it('strips only large inline base64 posters and collects their cache keys', () => {
    const bigBase64 = 'data:image/jpeg;base64,' + 'a'.repeat(5000);
    const input = [
      { id: '1', posterUrl: 'https://image.tmdb.org/t/p/w500/abc.jpg' },
      { id: '2', posterUrl: bigBase64 },
      { id: '3', posterUrl: '' },
    ];
    assert.equal(isLargeInlinePoster(input[0].posterUrl), false);
    assert.equal(isLargeInlinePoster(input[1].posterUrl), true);
    assert.deepEqual(collectStrippedPosterKeys('clip', input), ['clip:2']);

    const result = stripLargeInlinePosters(input);
    assert.equal(result[0].posterUrl, 'https://image.tmdb.org/t/p/w500/abc.jpg');
    assert.equal(result[1].posterUrl, '');
    assert.equal(result[2].posterUrl, '');
  });
});
