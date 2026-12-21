import assert from 'node:assert/strict';
import test, { describe } from 'node:test';
import {
  KNOWN_ORIGINAL_TITLES_BY_ID,
  lookupKnownOriginalTitle,
  resolveOriginalTitle,
  shouldShowSeparateOriginalTitle,
} from './originalTitles.ts';

describe('originalTitles', () => {
  test('contains verified original titles for all 55 catalog items', () => {
    assert.equal(Object.keys(KNOWN_ORIGINAL_TITLES_BY_ID).length, 55);
    assert.equal(KNOWN_ORIGINAL_TITLES_BY_ID['clip-mxu27yfz-01olt23x'], "But I'm a Cheerleader");
    assert.equal(KNOWN_ORIGINAL_TITLES_BY_ID['clip-mxuxmxk6-mvcj86ww'], 'Portrait de la jeune fille en feu');
    assert.equal(KNOWN_ORIGINAL_TITLES_BY_ID['clip-mxu2soe4-0381maj1'], 'Riley');
    assert.equal(KNOWN_ORIGINAL_TITLES_BY_ID['clip-mxv26k0e-kz6wd5en'], 'Les Braves');
    assert.equal(KNOWN_ORIGINAL_TITLES_BY_ID['clip-mxwub24f-4pkveuc3'], 'Zečji nasip');
    assert.equal(KNOWN_ORIGINAL_TITLES_BY_ID['clip-mxwutym7-hph2pvjn'], 'Un rubio');
    assert.equal(KNOWN_ORIGINAL_TITLES_BY_ID['clip-mxwv9gtq-ejgb3ugj'], 'Bros');
  });

  test('lookupKnownOriginalTitle matches normalized accents and punctuation', () => {
    assert.equal(lookupKnownOriginalTitle('Alguém Avisa?'), 'Happiest Season');
    assert.equal(lookupKnownOriginalTitle('Me Chame Pelo Seu Nome'), 'Call Me by Your Name');
    assert.equal(lookupKnownOriginalTitle('Orações Para Bobby'), 'Prayers for Bobby');
    assert.equal(lookupKnownOriginalTitle('O Segredo de Antônio'), 'Ang Lihim ni Antonio');
    assert.equal(lookupKnownOriginalTitle('Verão de 85'), 'Été 85');
  });

  test('resolveOriginalTitle prefers explicit value and falls back to catalog map', () => {
    assert.equal(
      resolveOriginalTitle({
        id: 'clip-mxwv9gtq-ejgb3ugj',
        title: 'Mais Que Amigos',
        originalTitle: 'Bros (Custom)',
      }),
      'Bros (Custom)'
    );
    assert.equal(
      resolveOriginalTitle({
        id: 'clip-mxwv9gtq-ejgb3ugj',
        title: 'Mais Que Amigos',
      }),
      'Bros'
    );
    assert.equal(
      resolveOriginalTitle({
        title: 'Título Desconhecido Inexistente 2099',
      }),
      ''
    );
  });

  test('shouldShowSeparateOriginalTitle suppresses duplicate labels', () => {
    assert.equal(shouldShowSeparateOriginalTitle('Mais Que Amigos', 'Bros'), true);
    assert.equal(shouldShowSeparateOriginalTitle('Close', 'Close'), false);
    assert.equal(shouldShowSeparateOriginalTitle('La Bola Negra', 'La bola negra'), false);
    assert.equal(shouldShowSeparateOriginalTitle('Fellow Travelers', ''), false);
  });
});
