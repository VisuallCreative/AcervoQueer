import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDriveFileMetaUrl,
  buildDriveFolderListUrl,
  classifyDriveApiError,
  dedupeDriveVideos,
  GOOGLE_DRIVE_FOLDER_MIME,
  isJsonContentType,
  isValidDriveFolderId,
  parseDriveApiFileList,
} from './driveFolderApi';

test('isValidDriveFolderId accepts valid Drive IDs and rejects query injection', () => {
  assert.equal(isValidDriveFolderId('16YreP3on0T1ruSNdUcaotlq9pOXxwGEm'), true);
  assert.equal(isValidDriveFolderId('abc'), false);
  assert.equal(isValidDriveFolderId("16YreP3on0T1ru' or '1'='1"), false);
  assert.equal(isValidDriveFolderId(''), false);
});

test('isJsonContentType detects JSON responses and rejects SPA HTML', () => {
  assert.equal(isJsonContentType('application/json; charset=utf-8'), true);
  assert.equal(isJsonContentType('APPLICATION/JSON'), true);
  assert.equal(isJsonContentType('text/html; charset=utf-8'), false);
  assert.equal(isJsonContentType(null), false);
});

test('buildDriveFolderListUrl and buildDriveFileMetaUrl encode parameters cleanly', () => {
  const folderUrl = buildDriveFolderListUrl('16YreP3on0T1ruSNdUcaotlq9pOXxwGEm', 'test-key');
  const parsed = new URL(folderUrl);
  assert.equal(parsed.origin + parsed.pathname, 'https://www.googleapis.com/drive/v3/files');
  assert.equal(parsed.searchParams.get('q'), "'16YreP3on0T1ruSNdUcaotlq9pOXxwGEm' in parents and trashed = false");
  assert.equal(parsed.searchParams.get('key'), 'test-key');
  assert.equal(parsed.searchParams.get('supportsAllDrives'), 'true');

  const metaUrl = buildDriveFileMetaUrl('16YreP3on0T1ruSNdUcaotlq9pOXxwGEm', 'test-key');
  assert.match(metaUrl, /\/drive\/v3\/files\/16YreP3on0T1ruSNdUcaotlq9pOXxwGEm\?/);

  assert.throws(() => buildDriveFolderListUrl("bad'id", 'test-key'));
});

test('parseDriveApiFileList separates videos and subfolders with natural sorting', () => {
  const parsed = parseDriveApiFileList(
    [
      { id: '1WOE8n9LHDYHLeNh-hBdtUJ8W6MmevK_E', name: 'Episódio.10.mp4', mimeType: 'video/mp4' },
      { id: '158Ksic4WYzuM_IoRRk7fKvLCY2sbcKGS', name: 'Episódio.02.mp4', mimeType: 'video/mp4' },
      { id: '1YjDrnVq_2pG7v9SWJp6-iQ5oUuygw5dB', name: 'Episódio.01.mkv', mimeType: 'application/octet-stream' },
      { id: '1SubfolderIdExample1234567890abcd', name: 'Legendado', mimeType: GOOGLE_DRIVE_FOLDER_MIME },
      { id: '1ReadmeIdExample1234567890abcdefg', name: 'leiame.txt', mimeType: 'text/plain' },
      { id: 'bad', name: 'curto.mp4', mimeType: 'video/mp4' },
    ],
    'Legendado'
  );

  assert.deepEqual(
    parsed.videos.map((v) => ({ name: v.name, displayName: v.displayName, folderName: v.folderName })),
    [
      { name: 'Episódio.01.mkv', displayName: 'Episódio 01', folderName: 'Legendado' },
      { name: 'Episódio.02.mp4', displayName: 'Episódio 02', folderName: 'Legendado' },
      { name: 'Episódio.10.mp4', displayName: 'Episódio 10', folderName: 'Legendado' },
    ]
  );
  assert.equal(parsed.videos[0].embedUrl, 'https://drive.google.com/file/d/1YjDrnVq_2pG7v9SWJp6-iQ5oUuygw5dB/preview');
  assert.equal(parsed.subfolders.length, 1);
  assert.equal(parsed.subfolders[0].name, 'Legendado');
  assert.equal(parsed.subfolders[0].folderName, undefined);
});

test('dedupeDriveVideos removes duplicate file IDs while keeping order', () => {
  const { videos } = parseDriveApiFileList([
    { id: '1WOE8n9LHDYHLeNh-hBdtUJ8W6MmevK_E', name: 'Ep 1.mp4', mimeType: 'video/mp4' },
    { id: '158Ksic4WYzuM_IoRRk7fKvLCY2sbcKGS', name: 'Ep 2.mp4', mimeType: 'video/mp4' },
  ]);
  const deduped = dedupeDriveVideos([videos[0], videos[1], videos[0]]);
  assert.equal(deduped.length, 2);
  assert.equal(deduped[0].id, videos[0].id);
});

test('classifyDriveApiError distinguishes service_disabled, not_found, and permission_required', () => {
  assert.equal(
    classifyDriveApiError(403, {
      error: {
        message: 'Permission denied on the service.',
        details: [
          {
            reason: 'ACCESS_DENIED',
            metadata: { service: 'drive.googleapis.com' },
          },
        ],
      },
    }),
    'service_disabled'
  );
  assert.equal(classifyDriveApiError(404, { error: { message: 'File not found' } }), 'not_found');
  assert.equal(classifyDriveApiError(403, { error: { message: 'Forbidden' } }), 'permission_required');
  assert.equal(classifyDriveApiError(500, null), 'unknown');
});
