import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPlayerIframeConfig,
  formatEpisodeCounter,
  getAdjacentIndices,
  getAdjacentVideoId,
  isLikelyMobileDevice,
  shouldAutoOpenStageOnBlur,
  shouldHandlePlayerShortcut,
} from './playerHelpers';

test('getAdjacentIndices returns valid previous and next indices within bounds', () => {
  assert.deepEqual(getAdjacentIndices(0, 1), { prevIndex: null, nextIndex: null });
  assert.deepEqual(getAdjacentIndices(0, 6), { prevIndex: null, nextIndex: 1 });
  assert.deepEqual(getAdjacentIndices(2, 6), { prevIndex: 1, nextIndex: 3 });
  assert.deepEqual(getAdjacentIndices(5, 6), { prevIndex: 4, nextIndex: null });
  assert.deepEqual(getAdjacentIndices(-1, 6), { prevIndex: null, nextIndex: null });
});

test('formatEpisodeCounter formats human-readable position', () => {
  assert.equal(formatEpisodeCounter(0, 6), '1 de 6');
  assert.equal(formatEpisodeCounter(5, 6), '6 de 6');
  assert.equal(formatEpisodeCounter(0, 0), '');
  assert.equal(formatEpisodeCounter(9, 6), '');
});

test('shouldHandlePlayerShortcut ignores typing inside inputs and editable fields', () => {
  assert.equal(shouldHandlePlayerShortcut({ tagName: 'INPUT' }), false);
  assert.equal(shouldHandlePlayerShortcut({ tagName: 'textarea' }), false);
  assert.equal(shouldHandlePlayerShortcut({ tagName: 'SELECT' }), false);
  assert.equal(shouldHandlePlayerShortcut({ tagName: 'DIV', isContentEditable: true }), false);
  assert.equal(shouldHandlePlayerShortcut({ tagName: 'BODY' }), true);
  assert.equal(shouldHandlePlayerShortcut({ tagName: 'BUTTON' }), true);
  assert.equal(shouldHandlePlayerShortcut(null), true);
});

test('getAdjacentVideoId navigates forward and backward safely', () => {
  const list = [{ id: 'ep1' }, { id: 'ep2' }, { id: 'ep3' }];
  assert.equal(getAdjacentVideoId('ep1', list, -1), null);
  assert.equal(getAdjacentVideoId('ep1', list, 1), 'ep2');
  assert.equal(getAdjacentVideoId('ep2', list, -1), 'ep1');
  assert.equal(getAdjacentVideoId('ep3', list, 1), null);
  assert.equal(getAdjacentVideoId('missing', list, 1), null);
});

test('buildPlayerIframeConfig enables mobile fullscreen and omits sandbox only for trusted Google Drive embeds', () => {
  const defaultCfg = buildPlayerIframeConfig();
  assert.equal(defaultCfg.allowFullScreen, true);
  assert.ok(defaultCfg.allow.includes('fullscreen'));
  assert.ok(defaultCfg.allow.includes('screen-wake-lock'));
  assert.ok(defaultCfg.sandbox?.includes('allow-forms'));
  assert.equal(defaultCfg.sandbox?.includes('allow-popups'), false);
  assert.equal(defaultCfg.sandbox?.includes('allow-top-navigation'), false);

  const driveCfg = buildPlayerIframeConfig('gdrive');
  assert.ok(driveCfg.allow.includes('fullscreen'));
  assert.ok(driveCfg.allow.includes('screen-wake-lock'));
  assert.equal(driveCfg.sandbox, undefined);
});

test('isLikelyMobileDevice detects phones and touch tablets accurately', () => {
  assert.equal(isLikelyMobileDevice({ userAgent: 'Mozilla/5.0 (Linux; Android 14)' }), true);
  assert.equal(isLikelyMobileDevice({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)' }), true);
  assert.equal(isLikelyMobileDevice({ userAgent: 'Mozilla/5.0 (Macintosh)', maxTouchPoints: 5, viewportWidth: 820 }), true);
  assert.equal(isLikelyMobileDevice({ userAgent: 'Mozilla/5.0 (Windows NT 10.0)', maxTouchPoints: 0, viewportWidth: 1440 }), false);
});

test('shouldAutoOpenStageOnBlur opens only once when the video iframe gains focus', () => {
  assert.equal(
    shouldAutoOpenStageOnBlur({
      isIframeFocused: true,
      stageOpen: false,
      isExpanded: false,
      hasAutoExpanded: false,
    }),
    true
  );
  assert.equal(
    shouldAutoOpenStageOnBlur({
      isIframeFocused: false,
      stageOpen: false,
      isExpanded: false,
      hasAutoExpanded: false,
    }),
    false
  );
  assert.equal(
    shouldAutoOpenStageOnBlur({
      isIframeFocused: true,
      stageOpen: false,
      isExpanded: false,
      hasAutoExpanded: true,
    }),
    false
  );
  assert.equal(
    shouldAutoOpenStageOnBlur({
      isIframeFocused: true,
      stageOpen: true,
      isExpanded: false,
      hasAutoExpanded: false,
    }),
    false
  );
});
