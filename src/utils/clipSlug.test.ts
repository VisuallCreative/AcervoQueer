import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildClipSlugMap,
  getClipPath,
  getClipSlug,
  isReservedSlug,
  resolveClipBySlugOrId,
  toClipSlugBase,
} from './clipSlug';

test('toClipSlugBase strips accents, punctuation, and preserves clean kebab-case', () => {
  assert.equal(toClipSlugBase('Me Chame Pelo Seu Nome'), 'me-chame-pelo-seu-nome');
  assert.equal(toClipSlugBase('Élite: Histórias Breves'), 'elite-historias-breves');
  assert.equal(toClipSlugBase('Amor & Ódio'), 'amor-e-odio');
  assert.equal(toClipSlugBase("It's a Sin"), 'its-a-sin');
  assert.equal(toClipSlugBase('Retrato de uma Jovem em Chamas'), 'retrato-de-uma-jovem-em-chamas');
  assert.equal(toClipSlugBase('   ***   '), '');
});

test('buildClipSlugMap keeps older titles stable and resolves collisions deterministically', () => {
  const clips = [
    {
      id: 'clip-newer',
      title: 'Carol',
      year: '2024',
      productionType: 'filme' as const,
      createdAtMs: 2000,
    },
    {
      id: 'clip-older',
      title: 'Carol',
      year: '2015',
      productionType: 'filme' as const,
      createdAtMs: 1000,
    },
    {
      id: 'clip-no-year',
      title: 'Carol',
      productionType: 'filme' as const,
      createdAtMs: 3000,
    },
    {
      id: 'clip-fourth',
      title: 'Carol',
      productionType: 'filme' as const,
      createdAtMs: 4000,
    },
  ];

  const map = buildClipSlugMap(clips);
  assert.equal(map.get('clip-older'), 'carol');
  assert.equal(map.get('clip-newer'), 'carol-2024');
  assert.equal(map.get('clip-no-year'), 'carol-filme');
  assert.equal(map.get('clip-fourth'), 'carol-2');
});

test('protects reserved top-level routes from being hijacked by clip titles', () => {
  assert.equal(isReservedSlug('catalogo'), true);
  assert.equal(isReservedSlug('admin'), true);
  assert.equal(isReservedSlug('elite'), false);

  const clips = [
    {
      id: 'clip-ranking',
      title: 'Ranking',
      year: '2023',
      productionType: 'serie' as const,
      createdAtMs: 100,
    },
  ];

  assert.equal(getClipSlug(clips[0], clips), 'ranking-2023');
  assert.equal(getClipPath(clips[0], clips), '/ranking-2023');
});

test('resolveClipBySlugOrId resolves legacy IDs, clean slugs, collision slugs, and accented input', () => {
  const clips = [
    {
      id: 'clip-my2sctff-6i22uzqs',
      title: 'Élite',
      year: '2018',
      productionType: 'serie' as const,
      createdAtMs: 100,
    },
    {
      id: 'clip-heart-1',
      title: 'Heartstopper',
      year: '2022',
      productionType: 'serie' as const,
      createdAtMs: 200,
    },
  ];

  assert.equal(resolveClipBySlugOrId('clip-my2sctff-6i22uzqs', clips)?.title, 'Élite');
  assert.equal(resolveClipBySlugOrId('elite', clips)?.id, 'clip-my2sctff-6i22uzqs');
  assert.equal(resolveClipBySlugOrId('%C3%89lite', clips)?.id, 'clip-my2sctff-6i22uzqs');
  assert.equal(resolveClipBySlugOrId('Heartstopper', clips)?.id, 'clip-heart-1');
  assert.equal(resolveClipBySlugOrId('nao-existe', clips), undefined);
});

test('getClipPath formats object clips cleanly and falls back safely for unknown string IDs', () => {
  const clips = [
    {
      id: 'clip-1',
      title: 'Young Royals',
      productionType: 'serie' as const,
      createdAtMs: 100,
    },
  ];
  assert.equal(getClipPath(clips[0], clips), '/young-royals');
  assert.equal(getClipPath('clip-1', clips), '/young-royals');
  assert.equal(getClipPath('clip-unknown', clips), '/trecho/clip-unknown');
});
