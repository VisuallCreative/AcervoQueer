import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatAudioSummary,
  getClipAudioOptions,
  resolvePrimaryVideoUrl,
} from './audioOptions.ts';

test('returns empty list for legacy clips without split links', () => {
  const opts = getClipAudioOptions({ videoUrl: 'https://drive.google.com/file/d/abc/view' });
  assert.equal(opts.length, 0);
  assert.equal(formatAudioSummary({ videoUrl: 'https://drive.google.com/file/d/abc/view' }), '');
});

test('supports subtitled-only clip', () => {
  const clip = {
    videoUrl: 'https://drive.google.com/file/d/sub/view',
    videoUrlSubtitled: 'https://drive.google.com/file/d/sub/view',
    videoUrlDubbed: '   ',
  };
  const opts = getClipAudioOptions(clip);
  assert.equal(opts.length, 1);
  assert.equal(opts[0].id, 'subtitled');
  assert.equal(formatAudioSummary(clip), 'LEG');
});

test('supports dubbed-only clip', () => {
  const clip = {
    videoUrl: 'https://drive.google.com/file/d/dub/view',
    videoUrlSubtitled: '',
    videoUrlDubbed: 'https://drive.google.com/file/d/dub/view',
  };
  const opts = getClipAudioOptions(clip);
  assert.equal(opts.length, 1);
  assert.equal(opts[0].id, 'dubbed');
  assert.equal(formatAudioSummary(clip), 'DUB');
});

test('supports both subtitled and dubbed links', () => {
  const clip = {
    videoUrl: 'https://drive.google.com/file/d/sub/view',
    videoUrlSubtitled: 'https://drive.google.com/file/d/sub/view',
    videoUrlDubbed: 'https://drive.google.com/file/d/dub/view',
  };
  const opts = getClipAudioOptions(clip);
  assert.deepEqual(
    opts.map((o) => o.label),
    ['Legendado', 'Dublado']
  );
  assert.equal(formatAudioSummary(clip), 'LEG / DUB');
});

test('resolvePrimaryVideoUrl picks subtitled first, then dubbed, then fallback', () => {
  assert.equal(resolvePrimaryVideoUrl('https://sub', 'https://dub', 'https://fb'), 'https://sub');
  assert.equal(resolvePrimaryVideoUrl('', 'https://dub', 'https://fb'), 'https://dub');
  assert.equal(resolvePrimaryVideoUrl('', '', 'https://fb'), 'https://fb');
});
