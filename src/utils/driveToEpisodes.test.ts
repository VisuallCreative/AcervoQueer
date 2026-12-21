import assert from 'node:assert/strict';
import test from 'node:test';
import { ClipItem, DriveFolderEntry } from '../types';
import {
  buildConvertedClipInput,
  clipHasDriveFolders,
  collectClipFolderIds,
  mergeExtractedVideosIntoEpisodes,
  splitFolderVideosByKind,
} from './driveToEpisodes';

function makeVideo(id: string, name: string, folderName?: string): DriveFolderEntry {
  return {
    id,
    name,
    displayName: name.replace(/\.(mp4|mkv)$/i, ''),
    isVideo: true,
    isFolder: false,
    mimeHint: 'video/mp4',
    embedUrl: `https://drive.google.com/file/d/${id}/preview`,
    viewUrl: `https://drive.google.com/file/d/${id}/view`,
    ...(folderName ? { folderName } : {}),
  };
}

function makeClip(overrides: Partial<ClipItem>): ClipItem {
  return {
    id: 'clip-test',
    title: 'Teste',
    productionType: 'serie',
    seasonEpisode: '',
    videoUrl: '',
    videoSource: 'gdrive',
    videoUrlSubtitled: '',
    videoUrlDubbed: '',
    episodes: [],
    driveFileId: '',
    posterUrl: '',
    description: 'Sinopse de teste.',
    characters: '',
    categoryIds: ['series-lgbtqiapn'],
    representation: 'Casal gay',
    year: '2025',
    duration: '45 min',
    curatorNote: '',
    embeddable: true,
    isFeatured: false,
    isDemo: false,
    contentWarning: 'none',
    contentWarningNote: '',
    authorId: 'admin',
    createdAtMs: 0,
    updatedAtMs: 0,
    ...overrides,
  };
}

test('collectClipFolderIds and clipHasDriveFolders find top-level and episode folder links', () => {
  const clip = makeClip({
    videoUrlSubtitled: 'https://drive.google.com/drive/folders/1FolderTopSub123456',
    episodes: [
      {
        id: 'ep-1',
        season: 'Temporada 2',
        episode: '',
        title: 'Pasta completa',
        videoUrlSubtitled: 'https://drive.google.com/drive/folders/1FolderEp2Sub123456',
        videoUrlDubbed: 'https://drive.google.com/file/d/1DirectFileId123456/view',
      },
    ],
  });

  assert.equal(clipHasDriveFolders(clip), true);
  assert.deepEqual(collectClipFolderIds(clip), [
    '1FolderTopSub123456',
    '1FolderEp2Sub123456',
  ]);

  const directOnly = makeClip({
    videoUrlSubtitled: 'https://drive.google.com/file/d/1DirectFileId123456/view',
    episodes: [],
  });
  assert.equal(clipHasDriveFolders(directOnly), false);
});

test('splitFolderVideosByKind splits Legendado/Dublado and generic 2-player subfolders', () => {
  const mixed = [
    makeVideo('1sub000000001', 'Ep 01.mp4', 'Legendado'),
    makeVideo('1dub000000001', 'Ep 01.mp4', 'Dublado'),
  ];
  const res1 = splitFolderVideosByKind(mixed);
  assert.equal(res1.subVideos.length, 1);
  assert.equal(res1.dubVideos.length, 1);
  assert.equal(res1.subVideos[0].id, '1sub000000001');
  assert.equal(res1.dubVideos[0].id, '1dub000000001');

  const players = [
    makeVideo('1p10000000001', 'Verao de 85.mp4', 'Player 1'),
    makeVideo('1p20000000001', 'Verao de 85.mp4', 'Player 2'),
  ];
  const res2 = splitFolderVideosByKind(players);
  assert.equal(res2.subVideos[0].id, '1p10000000001');
  assert.equal(res2.dubVideos[0].id, '1p20000000001');
});

test('mergeExtractedVideosIntoEpisodes pairs Legendado and Dublado by episode number', () => {
  const subs = [
    makeVideo('1sub000000002', 'Episodio 02.mp4', 'Legendado'),
    makeVideo('1sub000000001', 'Episodio 01.mp4', 'Legendado'),
  ];
  const dubs = [
    makeVideo('1dub000000001', 'S01E01.mp4', 'Dublado'),
    makeVideo('1dub000000002', 'S01E02.mp4', 'Dublado'),
  ];
  const merged = mergeExtractedVideosIntoEpisodes(subs, dubs, 'Temporada 1');
  assert.equal(merged.length, 2);
  assert.equal(merged[0].episode, 'E01');
  assert.equal(merged[0].videoUrlSubtitled, 'https://drive.google.com/file/d/1sub000000001/view');
  assert.equal(merged[0].videoUrlDubbed, 'https://drive.google.com/file/d/1dub000000001/view');
  assert.equal(merged[1].episode, 'E02');
  assert.equal(merged[1].videoUrlSubtitled, 'https://drive.google.com/file/d/1sub000000002/view');
  assert.equal(merged[1].videoUrlDubbed, 'https://drive.google.com/file/d/1dub000000002/view');
});

test('buildConvertedClipInput converts Heated Rivalry single folder with Legendado + Dublado', () => {
  const clip = makeClip({
    title: 'Heated Rivalry',
    productionType: 'serie',
    videoUrlSubtitled: 'https://drive.google.com/drive/folders/1HeatedFolder123456',
    contentWarning: 'plus18',
    contentWarningNote: 'Conteúdo adulto',
  });

  const folderMap = new Map<string, DriveFolderEntry[]>([
    [
      '1HeatedFolder123456',
      [
        makeVideo('1hr_sub_01_0001', 'Episódio 01.mp4', 'Legendado'),
        makeVideo('1hr_sub_02_0002', 'Episódio 02.mp4', 'Legendado'),
        makeVideo('1hr_dub_01_0001', 'Episódio 01.mp4', 'Dublado'),
        makeVideo('1hr_dub_02_0002', 'Episódio 02.mp4', 'Dublado'),
      ],
    ],
  ]);

  const result = buildConvertedClipInput(clip, folderMap);
  assert.equal(result.changed, true);
  assert.equal(result.extractedCount, 4);
  assert.equal(result.input.episodes.length, 2);
  assert.equal(result.input.contentWarning, 'plus18');
  assert.equal(result.input.contentWarningNote, 'Conteúdo adulto');
  assert.equal(result.input.videoUrlSubtitled, 'https://drive.google.com/file/d/1hr_sub_01_0001/view');
  assert.equal(result.input.videoUrlDubbed, 'https://drive.google.com/file/d/1hr_dub_01_0001/view');
  assert.equal(clipHasDriveFolders(result.input), false);
});

test('buildConvertedClipInput converts Invisible Boys (single Legendado subfolder) and Verão de 85 movie', () => {
  const invisibleBoys = makeClip({
    title: 'Invisible Boys',
    productionType: 'serie',
    videoUrlSubtitled: 'https://drive.google.com/drive/folders/1InvFolder12345678',
  });
  const invMap = new Map<string, DriveFolderEntry[]>([
    [
      '1InvFolder12345678',
      [
        makeVideo('1inv_01_000001', 'Episódio 01.mp4', 'Legendado'),
        makeVideo('1inv_02_000002', 'Episódio 02.mp4', 'Legendado'),
        makeVideo('1inv_03_000003', 'Episódio 03.mp4', 'Legendado'),
      ],
    ],
  ]);

  const invRes = buildConvertedClipInput(invisibleBoys, invMap);
  assert.equal(invRes.changed, true);
  assert.equal(invRes.input.episodes.length, 3);
  assert.equal(invRes.input.videoUrlDubbed, '');
  assert.equal(clipHasDriveFolders(invRes.input), false);

  const verao = makeClip({
    title: 'Verão de 85',
    productionType: 'filme',
    videoUrlSubtitled: 'https://drive.google.com/drive/folders/1VeraoFolder123456',
  });
  const veraoMap = new Map<string, DriveFolderEntry[]>([
    [
      '1VeraoFolder123456',
      [
        makeVideo('1ver_p1_000001', 'Verão de 85.mp4', 'Player 1'),
        makeVideo('1ver_p2_000002', 'Verão de 85.mp4', 'Player 2'),
      ],
    ],
  ]);

  const veraoRes = buildConvertedClipInput(verao, veraoMap);
  assert.equal(veraoRes.changed, true);
  assert.equal(veraoRes.input.episodes.length, 0);
  assert.equal(veraoRes.input.videoUrlSubtitled, 'https://drive.google.com/file/d/1ver_p1_000001/view');
  assert.equal(veraoRes.input.videoUrlDubbed, 'https://drive.google.com/file/d/1ver_p2_000002/view');
});

test('buildConvertedClipInput preserves original links when folder extraction returns empty', () => {
  const clip = makeClip({
    title: 'Sem acesso',
    productionType: 'filme',
    videoUrlSubtitled: 'https://drive.google.com/drive/folders/1EmptyFolder123456',
  });
  const result = buildConvertedClipInput(clip, new Map([['1EmptyFolder123456', []]]));
  assert.equal(result.changed, false);
  assert.equal(result.failedFolders.length, 1);
  assert.equal(result.input.videoUrlSubtitled, 'https://drive.google.com/drive/folders/1EmptyFolder123456');
});

test('buildConvertedClipInput handles identical sub/dub folder IDs and avoids duplicating top+ep0 folders', () => {
  const entreGarotos = makeClip({
    title: 'Entre Garotos',
    productionType: 'filme',
    videoUrlSubtitled: 'https://drive.google.com/drive/folders/1SameMovieFolder123',
    videoUrlDubbed: 'https://drive.google.com/drive/folders/1SameMovieFolder123',
  });
  const egMap = new Map<string, DriveFolderEntry[]>([
    [
      '1SameMovieFolder123',
      [
        makeVideo('1eg_sub_000001', 'Entre Garotos.mp4', 'Legendado'),
        makeVideo('1eg_dub_000002', 'Entre Garotos.mp4', 'Dublado'),
      ],
    ],
  ]);
  const egRes = buildConvertedClipInput(entreGarotos, egMap);
  assert.equal(egRes.changed, true);
  assert.equal(egRes.input.videoUrlSubtitled, 'https://drive.google.com/file/d/1eg_sub_000001/view');
  assert.equal(egRes.input.videoUrlDubbed, 'https://drive.google.com/file/d/1eg_dub_000002/view');

  const thoseAboutToDie = makeClip({
    title: 'Those About to Die',
    productionType: 'serie',
    videoUrlSubtitled: 'https://drive.google.com/drive/folders/1SameSeriesFolder12',
    episodes: [
      {
        id: 'ep-s1',
        season: 'Temporada 1',
        episode: '',
        title: 'Pasta completa',
        videoUrlSubtitled: 'https://drive.google.com/drive/folders/1SameSeriesFolder12',
        videoUrlDubbed: '',
      },
    ],
  });
  const tdMap = new Map<string, DriveFolderEntry[]>([
    [
      '1SameSeriesFolder12',
      [
        makeVideo('1td_01_000001', 'Episódio 01.mp4', 'Legendado'),
        makeVideo('1td_02_000002', 'Episódio 02.mp4', 'Legendado'),
      ],
    ],
  ]);
  const tdRes = buildConvertedClipInput(thoseAboutToDie, tdMap);
  assert.equal(tdRes.changed, true);
  assert.equal(tdRes.input.episodes.length, 2);
  assert.equal(clipHasDriveFolders(tdRes.input), false);
});

test('buildConvertedClipInput converts single-file duplicate movie folders and prefers mp4 mirror files', () => {
  const sameSingle = makeClip({
    title: 'Entre Garotos',
    productionType: 'filme',
    originalTitle: 'Riley',
    videoUrlSubtitled: 'https://drive.google.com/drive/folders/1SameSingleFile1234',
    videoUrlDubbed: 'https://drive.google.com/drive/folders/1SameSingleFile1234',
  });
  const singleRes = buildConvertedClipInput(
    sameSingle,
    new Map([['1SameSingleFile1234', [makeVideo('1riley_mp4_001', 'Riley.2023.mp4')]]])
  );
  assert.equal(singleRes.changed, true);
  assert.equal(singleRes.input.videoUrlSubtitled, 'https://drive.google.com/file/d/1riley_mp4_001/view');
  assert.equal(singleRes.input.videoUrlDubbed, '');
  assert.equal(singleRes.input.originalTitle, 'Riley');
  assert.equal(clipHasDriveFolders(singleRes.input), false);

  const mirrorMovie = makeClip({
    title: 'Close',
    productionType: 'filme',
    videoUrlSubtitled: 'https://drive.google.com/drive/folders/1CloseFolder123456',
    videoUrlDubbed: 'https://drive.google.com/file/d/1CloseDubDirect001/view',
  });
  const mirrorRes = buildConvertedClipInput(
    mirrorMovie,
    new Map([
      [
        '1CloseFolder123456',
        [
          makeVideo('1close_avi_001', 'Close.avi', 'Player 2'),
          makeVideo('1close_mp4_001', 'Close.mp4', 'Player 1'),
        ],
      ],
    ])
  );
  assert.equal(mirrorRes.changed, true);
  assert.equal(mirrorRes.input.videoUrlSubtitled, 'https://drive.google.com/file/d/1close_mp4_001/view');
  assert.equal(mirrorRes.input.videoUrlDubbed, 'https://drive.google.com/file/d/1CloseDubDirect001/view');
  assert.equal(clipHasDriveFolders(mirrorRes.input), false);
});
