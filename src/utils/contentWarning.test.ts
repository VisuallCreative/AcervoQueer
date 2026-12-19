import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getContentWarningBadge,
  getContentWarningDescription,
  getContentWarningTitle,
  hasContentWarning,
  normalizeContentWarning,
} from './contentWarning';

test('normalizeContentWarning accepts known values and falls back to none', () => {
  assert.equal(normalizeContentWarning('plus18'), 'plus18');
  assert.equal(normalizeContentWarning('strong_scenes'), 'strong_scenes');
  assert.equal(normalizeContentWarning('both'), 'both');
  assert.equal(normalizeContentWarning('none'), 'none');
  assert.equal(normalizeContentWarning('invalid'), 'none');
  assert.equal(normalizeContentWarning(undefined), 'none');
  assert.equal(normalizeContentWarning(null), 'none');
});

test('hasContentWarning detects active warnings accurately', () => {
  assert.equal(hasContentWarning('none'), false);
  assert.equal(hasContentWarning(undefined), false);
  assert.equal(hasContentWarning('plus18'), true);
  assert.equal(hasContentWarning('strong_scenes'), true);
  assert.equal(hasContentWarning('both'), true);
});

test('getContentWarningBadge returns concise labels', () => {
  assert.equal(getContentWarningBadge('none'), null);
  assert.equal(getContentWarningBadge('plus18'), '+18');
  assert.equal(getContentWarningBadge('strong_scenes'), 'Cenas fortes');
  assert.equal(getContentWarningBadge('both'), '+18 · Cenas fortes');
});

test('getContentWarningTitle and Description support custom curator notes', () => {
  assert.equal(getContentWarningTitle('plus18'), 'Aviso de conteúdo: +18');
  assert.equal(
    getContentWarningDescription('strong_scenes'),
    'Esta obra pode conter cenas fortes ou temas sensíveis.'
  );
  assert.equal(
    getContentWarningDescription('both', '  Contém nudez e violência.  '),
    'Contém nudez e violência.'
  );
  assert.equal(getContentWarningTitle('none'), '');
  assert.equal(getContentWarningDescription('none', 'Ignorar'), 'Ignorar');
});
