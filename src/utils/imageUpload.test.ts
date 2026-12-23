import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computePosterDimensions,
  isMatchingEncodedMime,
  isValidPosterDataUrl,
  POSTER_MAX_HEIGHT,
  POSTER_MAX_WIDTH,
} from './imageUpload';

describe('imageUpload', () => {
  it('scales oversized posters proportionally within 360x540 bounds', () => {
    const portrait = computePosterDimensions(1000, 1500);
    assert.equal(portrait.width, POSTER_MAX_WIDTH);
    assert.equal(portrait.height, POSTER_MAX_HEIGHT);

    const landscape = computePosterDimensions(1200, 600);
    assert.equal(landscape.width, POSTER_MAX_WIDTH);
    assert.equal(landscape.height, 180);

    const small = computePosterDimensions(240, 360);
    assert.deepEqual(small, { width: 240, height: 360 });
  });

  it('rejects mismatched encoded mime types (e.g. WebP silently returning PNG)', () => {
    assert.equal(isMatchingEncodedMime('data:image/webp;base64,AAA=', 'image/webp'), true);
    assert.equal(isMatchingEncodedMime('data:image/png;base64,AAA=', 'image/webp'), false);
    assert.equal(isMatchingEncodedMime('data:image/jpeg;base64,AAA=', 'image/jpeg'), true);
  });

  it('validates allowed poster data URLs', () => {
    assert.equal(isValidPosterDataUrl('data:image/webp;base64,YWJj'), true);
    assert.equal(isValidPosterDataUrl('data:image/svg+xml;base64,YWJj'), false);
  });
});
