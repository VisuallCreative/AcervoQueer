import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildPlaybackOptions,
  formatBackupCountLabel,
  MAX_BACKUP_LINKS,
  sanitizeBackupLinkEntries,
} from './backupLinks';

describe('backupLinks', () => {
  it('sanitizes, trims, drops empty URLs, and caps entries', () => {
    const raw = [
      { id: 'a 1!', label: '  Espelho OK.ru  ', url: '  https://ok.ru/video/123  ', audio: 'subtitled' },
      { id: 'empty', label: 'Sem link', url: '   ', audio: 'all' },
      ...Array.from({ length: MAX_BACKUP_LINKS + 2 }, (_, idx) => ({
        id: `extra-${idx}`,
        url: `https://example.com/${idx}`,
        audio: 'invalid',
      })),
    ];

    const result = sanitizeBackupLinkEntries(raw);
    assert.equal(result.length, MAX_BACKUP_LINKS);
    assert.equal(result[0].id, 'a1');
    assert.equal(result[0].label, 'Espelho OK.ru');
    assert.equal(result[0].url, 'https://ok.ru/video/123');
    assert.equal(result[0].audio, 'subtitled');
    assert.equal(result[1].audio, 'all');
  });

  it('builds Opção 1 / Opção 2 list filtered by active audio', () => {
    const extras = [
      { id: 'b1', url: 'https://ok.ru/video/1', audio: 'all' as const },
      { id: 'b2', label: 'Cópia Dub', url: 'https://vk.com/video2', audio: 'dubbed' as const },
      { id: 'b3', label: 'Espelho Leg', url: 'https://drive.google.com/file/d/abc1234567/view', audio: 'subtitled' as const },
    ];

    const subOpts = buildPlaybackOptions('https://drive.google.com/file/d/main123456/view', extras, 'subtitled');
    assert.deepEqual(
      subOpts.map((o) => [o.id, o.label]),
      [
        ['primary', 'Opção 1'],
        ['b1', 'Opção 2'],
        ['b3', 'Espelho Leg'],
      ]
    );

    const dubOpts = buildPlaybackOptions('https://drive.google.com/file/d/main123456/view', extras, 'dubbed');
    assert.deepEqual(
      dubOpts.map((o) => [o.id, o.label]),
      [
        ['primary', 'Opção 1'],
        ['b1', 'Opção 2'],
        ['b2', 'Cópia Dub'],
      ]
    );
  });

  it('formats Portuguese backup count labels', () => {
    assert.equal(formatBackupCountLabel(0), 'Opções extras');
    assert.equal(formatBackupCountLabel(1), '1 opção extra');
    assert.equal(formatBackupCountLabel(3), '3 opções extras');
  });
});
