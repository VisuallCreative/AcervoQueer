import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractGoogleDriveFileId,
  parseVideoLink,
  slugifyCategory,
  buildDriveCheckMessage,
  decodeHtmlEntities,
  isVideoFileName,
  formatDriveEntryLabel,
  parseGoogleDriveFolderHtml,
} from './videoParser';

test('extractGoogleDriveFileId handles standard /file/d/<ID>/view share URL', () => {
  const res = extractGoogleDriveFileId('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/view?usp=sharing');
  assert.equal(res.id, '1AbCdEfGhIjKlMnOpQrStUvWxYz123456');
  assert.equal(res.isFolder, false);
});

test('extractGoogleDriveFileId handles /open?id=<ID> and /uc?id=<ID>', () => {
  assert.equal(
    extractGoogleDriveFileId('https://drive.google.com/open?id=1xyzABC987654321_id').id,
    '1xyzABC987654321_id'
  );
  assert.equal(
    extractGoogleDriveFileId('https://drive.google.com/uc?id=1xyzABC987654321_id&export=download').id,
    '1xyzABC987654321_id'
  );
});

test('extractGoogleDriveFileId detects folder links cleanly and extracts ID', () => {
  const res = extractGoogleDriveFileId('https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQr');
  assert.equal(res.id, '1AbCdEfGhIjKlMnOpQr');
  assert.equal(res.isFolder, true);
  const mobile = extractGoogleDriveFileId('https://drive.google.com/drive/mobile/folders/1AbCdEfGhIjKlMnOpQr?usp=sharing');
  assert.equal(mobile.id, '1AbCdEfGhIjKlMnOpQr');
  assert.equal(mobile.isFolder, true);
});

test('parseVideoLink produces embeddable preview URL for Google Drive', () => {
  const parsed = parseVideoLink('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/view?usp=drive_link');
  assert.equal(parsed.isValid, true);
  assert.equal(parsed.source, 'gdrive');
  assert.equal(parsed.embeddable, true);
  assert.equal(parsed.embedUrl, 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/preview');
  assert.equal(parsed.driveFileId, '1AbCdEfGhIjKlMnOpQrStUvWxYz123456');
});

test('parseVideoLink embeds valid Google Drive folders and rejects invalid URLs', () => {
  assert.equal(parseVideoLink('').errorCode, 'EMPTY');
  assert.equal(parseVideoLink('not-a-url').errorCode, 'INVALID_URL');
  assert.equal(parseVideoLink('javascript:alert(1)').errorCode, 'UNSUPPORTED_PROTOCOL');
  const folder = parseVideoLink('https://drive.google.com/drive/folders/1234567890abc');
  assert.equal(folder.isValid, true);
  assert.equal(folder.isFolder, true);
  assert.equal(folder.embeddable, true);
  assert.equal(folder.embedUrl, 'https://drive.google.com/embeddedfolderview?id=1234567890abc#list');
  assert.equal(parseVideoLink('https://drive.google.com/drive/folders/').errorCode, 'GDRIVE_FOLDER');
  assert.equal(parseVideoLink('https://drive.google.com/drive/my-drive').errorCode, 'GDRIVE_MISSING_ID');
});

test('parseVideoLink handles YouTube, Vimeo, and external links', () => {
  const yt = parseVideoLink('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(yt.source, 'youtube');
  assert.equal(yt.embeddable, true);
  assert.equal(yt.embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');

  const vimeo = parseVideoLink('https://vimeo.com/76979871');
  assert.equal(vimeo.source, 'vimeo');
  assert.equal(vimeo.embeddable, true);
  assert.equal(vimeo.embedUrl, 'https://player.vimeo.com/video/76979871');

  const ext = parseVideoLink('https://example.org/videos/cena-especial');
  assert.equal(ext.source, 'external');
  assert.equal(ext.embeddable, false);
  assert.equal(ext.isValid, true);
});

test('parseVideoLink handles multi-account Drive URLs and alternative embeds (OK.ru, VK, Archive, Dailymotion)', () => {
  const driveMulti = parseVideoLink('https://drive.google.com/file/u/1/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/view?usp=sharing');
  assert.equal(driveMulti.source, 'gdrive');
  assert.equal(driveMulti.driveFileId, '1AbCdEfGhIjKlMnOpQrStUvWxYz123456');
  assert.equal(driveMulti.embedUrl, 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/preview');

  const ok = parseVideoLink('https://ok.ru/video/1234567890');
  assert.equal(ok.source, 'external');
  assert.equal(ok.embeddable, true);
  assert.equal(ok.embedUrl, 'https://ok.ru/videoembed/1234567890');

  const vk = parseVideoLink('https://vk.com/video-12345_67890');
  assert.equal(vk.source, 'external');
  assert.equal(vk.embeddable, true);
  assert.equal(vk.embedUrl, 'https://vk.com/video_ext.php?oid=-12345&id=67890&hd=2');

  const vkExt = parseVideoLink('https://vkvideo.ru/video_ext.php?oid=-12345&id=67890&hash=abcd1234');
  assert.equal(vkExt.embeddable, true);
  assert.equal(vkExt.embedUrl, 'https://vk.com/video_ext.php?oid=-12345&id=67890&hd=2&hash=abcd1234');

  const archive = parseVideoLink('https://archive.org/details/sample-movie-2026');
  assert.equal(archive.source, 'external');
  assert.equal(archive.embeddable, true);
  assert.equal(archive.embedUrl, 'https://archive.org/embed/sample-movie-2026');

  const dm = parseVideoLink('https://www.dailymotion.com/video/x8abcde');
  assert.equal(dm.source, 'external');
  assert.equal(dm.embeddable, true);
  assert.equal(dm.embedUrl, 'https://www.dailymotion.com/embed/video/x8abcde');

  const odysee = parseVideoLink('https://odysee.com/@AcervoQueer:a/degage-ep01:b?r=123');
  assert.equal(odysee.source, 'external');
  assert.equal(odysee.embeddable, true);
  assert.equal(odysee.embedUrl, 'https://odysee.com/$/embed/@AcervoQueer:a/degage-ep01:b');

  const odyseeShort = parseVideoLink('https://odysee.com/degage-ep01:b');
  assert.equal(odyseeShort.embeddable, true);
  assert.equal(odyseeShort.embedUrl, 'https://odysee.com/$/embed/degage-ep01:b');

  const odyseeEmbed = parseVideoLink('https://odysee.com/$/embed/@AcervoQueer:a/degage-ep01:b?signature=xyz');
  assert.equal(odyseeEmbed.embeddable, true);
  assert.equal(odyseeEmbed.embedUrl, 'https://odysee.com/$/embed/@AcervoQueer:a/degage-ep01:b');

  const odyseeChannelOnly = parseVideoLink('https://odysee.com/@AcervoQueer:a');
  assert.equal(odyseeChannelOnly.embeddable, false);
});

test('parseVideoLink handles Google Photos share links and direct video streams', () => {
  const share = parseVideoLink('https://photos.app.goo.gl/AbCdEfGh12345');
  assert.equal(share.isValid, true);
  assert.equal(share.source, 'external');
  assert.equal(share.provider, 'google_photos');
  assert.equal(share.isDirectVideo, false);
  assert.equal(share.embeddable, false);

  const shareLong = parseVideoLink('https://photos.google.com/share/AF1QipExample?key=abc');
  assert.equal(shareLong.isValid, true);
  assert.equal(shareLong.provider, 'google_photos');
  assert.equal(shareLong.embeddable, false);

  const directGphotos = parseVideoLink('https://lh3.googleusercontent.com/pw/AP1GczExample=m22');
  assert.equal(directGphotos.isValid, true);
  assert.equal(directGphotos.source, 'external');
  assert.equal(directGphotos.provider, 'google_photos');
  assert.equal(directGphotos.isDirectVideo, true);
  assert.equal(directGphotos.embeddable, true);

  const directDownloads = parseVideoLink('https://video-downloads.googleusercontent.com/ADGPM2kExample');
  assert.equal(directDownloads.isValid, true);
  assert.equal(directDownloads.provider, 'google_photos');
  assert.equal(directDownloads.isDirectVideo, true);
  assert.equal(directDownloads.embeddable, true);

  const mp4 = parseVideoLink('https://cdn.example.com/movies/sample.mp4?token=123');
  assert.equal(mp4.isValid, true);
  assert.equal(mp4.source, 'external');
  assert.equal(mp4.provider, 'direct_video');
  assert.equal(mp4.isDirectVideo, true);
  assert.equal(mp4.embeddable, true);
});

test('slugifyCategory normalizes Portuguese accents', () => {
  assert.equal(slugifyCategory('Casais sáficos'), 'casais-saficos');
  assert.equal(slugifyCategory('Filmes LGBTQIAPN+'), 'filmes-lgbtqiapn');
  assert.equal(slugifyCategory('Histórias trans'), 'historias-trans');
});

test('buildDriveCheckMessage returns helpful Portuguese guidance', () => {
  assert.match(buildDriveCheckMessage('permission_required'), /Qualquer pessoa com o link/);
  assert.match(buildDriveCheckMessage('quota_exceeded'), /limite/);
  assert.match(buildDriveCheckMessage('not_found'), /não encontrado/);
});

test('decodeHtmlEntities, isVideoFileName, and formatDriveEntryLabel work cleanly', () => {
  assert.equal(decodeHtmlEntities('God&#39;s.Own.Country &amp; More'), "God's.Own.Country & More");
  assert.equal(isVideoFileName('My.Own.Private.Idaho.1991.mp4'), true);
  assert.equal(isVideoFileName('Episodio.01.MKV'), true);
  assert.equal(isVideoFileName('legenda.srt'), false);
  assert.equal(formatDriveEntryLabel('My.Own.Private.Idaho.1991.mp4'), 'My Own Private Idaho 1991');
});

test('parseGoogleDriveFolderHtml extracts video files, ignores non-videos, and sorts naturally', () => {
  const sampleHtml = `
    <!DOCTYPE html><html><head><title>Legendado</title></head><body>
    <div class="flip-entries">
      <div class="flip-entry" id="entry-1-FJKDJB5o3TdhJ58mL4DWfzjmXXm5Do-" tabindex="0" role="link">
        <div class="flip-entry-info">
          <a href="https://drive.google.com/file/d/1-FJKDJB5o3TdhJ58mL4DWfzjmXXm5Do-/view?usp=drive_web" target="_blank">
            <div class="flip-entry-list-icon"><img src="https://drive-thirdparty.googleusercontent.com/16/type/video/mp4" alt=""/></div>
            <div class="flip-entry-title">God&#39;s.Own.Country.2017.mp4</div>
          </a>
        </div>
      </div>
      <div class="flip-entry" id="entry-1Ep10abcdefghijkl" tabindex="0" role="link">
        <div class="flip-entry-info">
          <a href="https://drive.google.com/file/d/1Ep10abcdefghijkl/view" target="_blank">
            <div class="flip-entry-list-icon"><img src="https://drive-thirdparty.googleusercontent.com/16/type/video/mp4" alt=""/></div>
            <div class="flip-entry-title">Serie_Ep_10.mp4</div>
          </a>
        </div>
      </div>
      <div class="flip-entry" id="entry-1Ep02abcdefghijkl" tabindex="0" role="link">
        <div class="flip-entry-info">
          <a href="https://drive.google.com/file/d/1Ep02abcdefghijkl/view" target="_blank">
            <div class="flip-entry-list-icon"><img src="https://drive-thirdparty.googleusercontent.com/16/type/video/mp4" alt=""/></div>
            <div class="flip-entry-title">Serie_Ep_2.mp4</div>
          </a>
        </div>
      </div>
      <div class="flip-entry" id="entry-1SubFileabcdefgh" tabindex="0" role="link">
        <div class="flip-entry-info">
          <a href="https://drive.google.com/file/d/1SubFileabcdefgh/view" target="_blank">
            <div class="flip-entry-list-icon"><img src="https://drive-thirdparty.googleusercontent.com/16/type/text/plain" alt=""/></div>
            <div class="flip-entry-title">leia-me.txt</div>
          </a>
        </div>
      </div>
      <div class="flip-entry" id="entry-1SubFolder123456" tabindex="0" role="link">
        <div class="flip-entry-info">
          <a href="https://drive.google.com/drive/folders/1SubFolder123456" target="_blank">
            <div class="flip-entry-list-icon"><img src="https://drive-thirdparty.googleusercontent.com/16/type/application/vnd.google-apps.folder" alt=""/></div>
            <div class="flip-entry-title">Extras</div>
          </a>
        </div>
      </div>
    </div></body></html>
  `;

  const parsed = parseGoogleDriveFolderHtml(sampleHtml);
  assert.equal(parsed.folderTitle, 'Legendado');
  assert.equal(parsed.entries.length, 5);
  assert.equal(parsed.videos.length, 3);
  assert.equal(parsed.subfolders.length, 1);
  assert.equal(parsed.videos[0].name, "God's.Own.Country.2017.mp4");
  assert.equal(parsed.videos[0].embedUrl, 'https://drive.google.com/file/d/1-FJKDJB5o3TdhJ58mL4DWfzjmXXm5Do-/preview');
  assert.equal(parsed.videos[1].name, 'Serie_Ep_2.mp4');
  assert.equal(parsed.videos[2].name, 'Serie_Ep_10.mp4');
  assert.equal(parsed.subfolders[0].name, 'Extras');
});
