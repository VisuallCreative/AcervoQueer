export type VideoSource = 'gdrive' | 'youtube' | 'vimeo' | 'external';

export type VideoProvider = 'google_photos' | 'direct_video';

export interface ParsedVideoLink {
  originalUrl: string;
  normalizedUrl: string;
  source: VideoSource;
  provider?: VideoProvider;
  isDirectVideo?: boolean;
  driveFileId: string | null;
  embedUrl: string | null;
  embeddable: boolean;
  isFolder?: boolean;
  isValid: boolean;
  errorCode: 'EMPTY' | 'INVALID_URL' | 'UNSUPPORTED_PROTOCOL' | 'GDRIVE_FOLDER' | 'GDRIVE_MISSING_ID' | null;
  errorMessage: string | null;
}

const GDRIVE_ID_REGEX = /^[a-zA-Z0-9_-]{10,128}$/;

/**
 * Extracts a Google Drive file ID from common shareable URL formats:
 * - https://drive.google.com/file/d/<ID>/view?usp=sharing
 * - https://drive.google.com/file/d/<ID>/preview
 * - https://drive.google.com/open?id=<ID>
 * - https://drive.google.com/uc?id=<ID>&export=download
 * - https://docs.google.com/file/d/<ID>/edit
 */
export function extractGoogleDriveFileId(rawUrl: string): {
  id: string | null;
  isFolder: boolean;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) return { id: null, isFolder: false };

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { id: null, isFolder: false };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host.endsWith('drive.google.com') &&
    !host.endsWith('docs.google.com') &&
    !host.endsWith('drive.usercontent.google.com')
  ) {
    return { id: null, isFolder: false };
  }

  const folderMatch = parsed.pathname.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch && GDRIVE_ID_REGEX.test(folderMatch[1])) {
    return { id: folderMatch[1], isFolder: true };
  }
  if (parsed.pathname.includes('/drive/folders/') || parsed.pathname.includes('/folders/')) {
    return { id: null, isFolder: true };
  }

  const filePathMatch = parsed.pathname.match(/\/file\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]+)/);
  if (filePathMatch && GDRIVE_ID_REGEX.test(filePathMatch[1])) {
    return { id: filePathMatch[1], isFolder: false };
  }

  const queryId = parsed.searchParams.get('id');
  if (queryId && GDRIVE_ID_REGEX.test(queryId)) {
    return { id: queryId, isFolder: false };
  }

  return { id: null, isFolder: false };
}

export function extractYouTubeVideoId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = parsed.pathname.slice(1).split('/')[0];
      return /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) return v;
      const embedMatch = parsed.pathname.match(/^\/(embed|shorts)\/([a-zA-Z0-9_-]{6,20})/);
      if (embedMatch) return embedMatch[2];
    }
  } catch {
    return null;
  }
  return null;
}

export function extractVimeoVideoId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'vimeo.com') {
      const match = parsed.pathname.match(/^\/(\d{5,15})/);
      if (match) return match[1];
    }
    if (host === 'player.vimeo.com') {
      const match = parsed.pathname.match(/^\/video\/(\d{5,15})/);
      if (match) return match[1];
    }
  } catch {
    return null;
  }
  return null;
}

export function extractAlternativeEmbedUrl(rawUrl: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^(www|m)\./, '');
  const path = parsed.pathname;

  // OK.ru (ok.ru/video/<id>, ok.ru/videoembed/<id>, odnoklassniki.ru/video/<id>)
  if (host === 'ok.ru' || host === 'odnoklassniki.ru') {
    const okMatch = path.match(/^\/(?:video|videoembed)\/(\d{5,20})/);
    if (okMatch) {
      return `https://ok.ru/videoembed/${okMatch[1]}`;
    }
  }

  // VK Video (vk.com/video-123_456, vkvideo.ru/video-123_456, video_ext.php)
  if (host === 'vk.com' || host === 'vkvideo.ru' || host === 'vk.ru') {
    if (path.endsWith('/video_ext.php')) {
      const oid = parsed.searchParams.get('oid');
      const id = parsed.searchParams.get('id');
      if (oid && id && /^-?\d{1,20}$/.test(oid) && /^\d{1,20}$/.test(id)) {
        const params = new URLSearchParams({ oid, id, hd: '2' });
        const hash = parsed.searchParams.get('hash');
        if (hash && /^[a-zA-Z0-9_-]{4,64}$/.test(hash)) {
          params.set('hash', hash);
        }
        return `https://vk.com/video_ext.php?${params.toString()}`;
      }
    }
    const vkMatch = path.match(/video(-?\d{1,20})_(\d{1,20})/);
    if (vkMatch) {
      const params = new URLSearchParams({ oid: vkMatch[1], id: vkMatch[2], hd: '2' });
      return `https://vk.com/video_ext.php?${params.toString()}`;
    }
  }

  // Internet Archive (archive.org/details/<id>, archive.org/embed/<id>)
  if (host === 'archive.org') {
    const archiveMatch = path.match(/^\/(?:details|embed)\/([a-zA-Z0-9._-]{2,120})/);
    if (archiveMatch) {
      return `https://archive.org/embed/${encodeURIComponent(archiveMatch[1])}`;
    }
  }

  // Dailymotion (dailymotion.com/video/<id>, dai.ly/<id>)
  if (host === 'dailymotion.com') {
    const dmMatch = path.match(/^\/(?:embed\/)?video\/([a-zA-Z0-9]{4,20})/);
    if (dmMatch) {
      return `https://www.dailymotion.com/embed/video/${dmMatch[1]}`;
    }
  }
  if (host === 'dai.ly') {
    const shortId = path.slice(1).split('/')[0];
    if (/^[a-zA-Z0-9]{4,20}$/.test(shortId)) {
      return `https://www.dailymotion.com/embed/video/${shortId}`;
    }
  }

  // Odysee (odysee.com/@channel:id/video:id, odysee.com/video:id, odysee.com/$/embed/...)
  if (host === 'odysee.com') {
    const cleanPath = path.replace(/\/+$/, '');
    if (cleanPath.startsWith('/$/embed/')) {
      const rest = cleanPath.slice('/$/embed/'.length);
      if (rest && /^[a-zA-Z0-9@._~:%+\-/]+$/.test(rest) && !rest.includes('..')) {
        return `https://odysee.com/$/embed/${rest}`;
      }
    } else if (cleanPath && cleanPath !== '/' && !cleanPath.startsWith('/$/')) {
      const segments = cleanPath.split('/').filter(Boolean);
      const isChannelVideo = segments.length >= 2 && segments[0].startsWith('@');
      const isSingleVideo = segments.length === 1 && !segments[0].startsWith('@') && segments[0].includes(':');
      if (
        (isChannelVideo || isSingleVideo) &&
        segments.every((seg) => /^[a-zA-Z0-9@._~:%+\-]+$/.test(seg) && !seg.includes('..'))
      ) {
        return `https://odysee.com/$/embed/${segments.join('/')}`;
      }
    }
  }

  return null;
}

function classifyGooglePhotosOrDirectVideo(parsed: URL): {
  provider?: VideoProvider;
  isDirectVideo?: boolean;
} {
  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname;
  const full = parsed.toString();

  if (host === 'photos.app.goo.gl' || host === 'photos.google.com' || host.endsWith('.photos.google.com')) {
    return { provider: 'google_photos', isDirectVideo: false };
  }

  if (host === 'video-downloads.googleusercontent.com') {
    return { provider: 'google_photos', isDirectVideo: true };
  }

  if (
    host.endsWith('.googleusercontent.com') &&
    host !== 'drive-thirdparty.googleusercontent.com' &&
    /(?:=m(?:18|22|37)|=dv|\/dv(?:$|\?))/i.test(full)
  ) {
    return { provider: 'google_photos', isDirectVideo: true };
  }

  if (host.endsWith('.googleusercontent.com') && host.startsWith('lh')) {
    return { provider: 'google_photos', isDirectVideo: false };
  }

  if (/\.(mp4|webm|m4v|mov)(?:$|\?)/i.test(path)) {
    return { provider: 'direct_video', isDirectVideo: true };
  }

  return {};
}

export function parseVideoLink(rawUrl: string): ParsedVideoLink {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      originalUrl: rawUrl,
      normalizedUrl: '',
      source: 'external',
      driveFileId: null,
      embedUrl: null,
      embeddable: false,
      isValid: false,
      errorCode: 'EMPTY',
      errorMessage: 'Informe o link compartilhável do Google Drive ou de outro serviço de vídeo.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      originalUrl: rawUrl,
      normalizedUrl: trimmed,
      source: 'external',
      driveFileId: null,
      embedUrl: null,
      embeddable: false,
      isValid: false,
      errorCode: 'INVALID_URL',
      errorMessage: 'Este link não parece ser uma URL válida. Verifique se começa com https://',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      originalUrl: rawUrl,
      normalizedUrl: trimmed,
      source: 'external',
      driveFileId: null,
      embedUrl: null,
      embeddable: false,
      isValid: false,
      errorCode: 'UNSUPPORTED_PROTOCOL',
      errorMessage: 'Apenas links https:// ou http:// são aceitos.',
    };
  }

  const host = parsed.hostname.toLowerCase();

  if (
    host.endsWith('drive.google.com') ||
    host.endsWith('docs.google.com') ||
    host.endsWith('drive.usercontent.google.com')
  ) {
    const { id, isFolder } = extractGoogleDriveFileId(trimmed);
    if (isFolder) {
      if (!id) {
        return {
          originalUrl: rawUrl,
          normalizedUrl: parsed.toString(),
          source: 'gdrive',
          driveFileId: null,
          embedUrl: null,
          embeddable: false,
          isFolder: true,
          isValid: false,
          errorCode: 'GDRIVE_FOLDER',
          errorMessage: 'Não foi possível identificar o ID desta pasta do Google Drive.',
        };
      }
      return {
        originalUrl: rawUrl,
        normalizedUrl: `https://drive.google.com/drive/folders/${id}`,
        source: 'gdrive',
        driveFileId: id,
        embedUrl: `https://drive.google.com/embeddedfolderview?id=${id}#list`,
        embeddable: true,
        isFolder: true,
        isValid: true,
        errorCode: null,
        errorMessage: null,
      };
    }
    if (!id) {
      return {
        originalUrl: rawUrl,
        normalizedUrl: parsed.toString(),
        source: 'gdrive',
        driveFileId: null,
        embedUrl: null,
        embeddable: false,
        isValid: false,
        errorCode: 'GDRIVE_MISSING_ID',
        errorMessage: 'Não foi possível identificar o ID do arquivo neste link do Google Drive.',
      };
    }
    return {
      originalUrl: rawUrl,
      normalizedUrl: `https://drive.google.com/file/d/${id}/view`,
      source: 'gdrive',
      driveFileId: id,
      embedUrl: `https://drive.google.com/file/d/${id}/preview`,
      embeddable: true,
      isValid: true,
      errorCode: null,
      errorMessage: null,
    };
  }

  const ytId = extractYouTubeVideoId(trimmed);
  if (ytId) {
    return {
      originalUrl: rawUrl,
      normalizedUrl: `https://www.youtube.com/watch?v=${ytId}`,
      source: 'youtube',
      driveFileId: null,
      embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}`,
      embeddable: true,
      isValid: true,
      errorCode: null,
      errorMessage: null,
    };
  }

  const vimeoId = extractVimeoVideoId(trimmed);
  if (vimeoId) {
    return {
      originalUrl: rawUrl,
      normalizedUrl: `https://vimeo.com/${vimeoId}`,
      source: 'vimeo',
      driveFileId: null,
      embedUrl: `https://player.vimeo.com/video/${vimeoId}`,
      embeddable: true,
      isValid: true,
      errorCode: null,
      errorMessage: null,
    };
  }

  const altEmbedUrl = extractAlternativeEmbedUrl(trimmed);
  if (altEmbedUrl) {
    return {
      originalUrl: rawUrl,
      normalizedUrl: parsed.toString(),
      source: 'external',
      driveFileId: null,
      embedUrl: altEmbedUrl,
      embeddable: true,
      isValid: true,
      errorCode: null,
      errorMessage: null,
    };
  }

  const googlePhotosOrDirect = classifyGooglePhotosOrDirectVideo(parsed);
  if (googlePhotosOrDirect.isDirectVideo) {
    return {
      originalUrl: rawUrl,
      normalizedUrl: parsed.toString(),
      source: 'external',
      provider: googlePhotosOrDirect.provider,
      isDirectVideo: true,
      driveFileId: null,
      embedUrl: parsed.toString(),
      embeddable: true,
      isValid: true,
      errorCode: null,
      errorMessage: null,
    };
  }

  if (googlePhotosOrDirect.provider === 'google_photos') {
    return {
      originalUrl: rawUrl,
      normalizedUrl: parsed.toString(),
      source: 'external',
      provider: 'google_photos',
      isDirectVideo: false,
      driveFileId: null,
      embedUrl: null,
      embeddable: false,
      isValid: true,
      errorCode: null,
      errorMessage: null,
    };
  }

  return {
    originalUrl: rawUrl,
    normalizedUrl: parsed.toString(),
    source: 'external',
    driveFileId: null,
    embedUrl: null,
    embeddable: false,
    isValid: true,
    errorCode: null,
    errorMessage: null,
  };
}

export function slugifyCategory(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function buildDriveCheckMessage(status: string): string {
  switch (status) {
    case 'accessible':
      return 'Arquivo acessível para visualização e pronto para incorporação no player.';
    case 'permission_required':
      return 'Este vídeo no Google Drive está restrito. Altere o compartilhamento para "Qualquer pessoa com o link pode visualizar".';
    case 'not_found':
      return 'Arquivo não encontrado no Google Drive. Verifique se o link está completo ou se foi removido.';
    case 'quota_exceeded':
      return 'O Google Drive atingiu temporariamente o limite de reprodução ou tráfego deste arquivo. Tente novamente mais tarde.';
    case 'unsupported_format':
      return 'O arquivo parece não ser um vídeo compatível com o player incorporado (prefira MP4 H.264).';
    case 'invalid_link':
      return 'Não foi possível validar este link do Google Drive. Confira o formato da URL.';
    default:
      return 'Não foi possível confirmar automaticamente a permissão do arquivo agora. Teste a reprodução no player abaixo.';
  }
}

export interface ParsedDriveFolderEntry {
  id: string;
  name: string;
  displayName: string;
  isVideo: boolean;
  isFolder: boolean;
  mimeHint: string;
  embedUrl: string;
  viewUrl: string;
}

const VIDEO_EXT_REGEX = /\.(mp4|mkv|webm|mov|m4v|avi|ogv|mpeg|mpg|ts|wmv)$/i;

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

export function isVideoFileName(name: string): boolean {
  return VIDEO_EXT_REGEX.test(name.trim());
}

export function formatDriveEntryLabel(name: string): string {
  const withoutExt = name.trim().replace(VIDEO_EXT_REGEX, '');
  const spaced = withoutExt.replace(/[._]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  return spaced || name.trim();
}

export function parseGoogleDriveFolderHtml(html: string): {
  folderTitle: string | null;
  entries: ParsedDriveFolderEntry[];
  videos: ParsedDriveFolderEntry[];
  subfolders: ParsedDriveFolderEntry[];
} {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const folderTitle = titleMatch ? decodeHtmlEntities(titleMatch[1]).trim() || null : null;

  const entries: ParsedDriveFolderEntry[] = [];
  const seenIds = new Set<string>();

  const chunks = html.split(/class=["']flip-entry["']/i).slice(1);
  for (const chunk of chunks) {
    const idAttrMatch = chunk.match(/\bid=["']entry-([a-zA-Z0-9_-]{10,128})["']/i);
    const hrefMatch = chunk.match(/<a[^>]+href=["']([^"']+)["']/i);
    const href = hrefMatch ? decodeHtmlEntities(hrefMatch[1]) : '';

    let id = idAttrMatch ? idAttrMatch[1] : '';
    const isFolder = /\/folders\//i.test(href);

    if (!id && href) {
      const extracted = extractGoogleDriveFileId(href);
      if (extracted.id) {
        id = extracted.id;
      }
    }

    if (!id || !GDRIVE_ID_REGEX.test(id) || seenIds.has(id)) {
      continue;
    }
    seenIds.add(id);

    const nameMatch = chunk.match(/class=["']flip-entry-title["'][^>]*>([\s\S]*?)<\/div>/i);
    const rawName = nameMatch ? decodeHtmlEntities(nameMatch[1].replace(/<[^>]+>/g, '')).trim() : id;

    const mimeMatch = chunk.match(/flip-entry-list-icon[\s\S]*?\/type\/([a-zA-Z0-9.+-]+\/[a-zA-Z0-9.+-]+)/i);
    const mimeHint = mimeMatch ? mimeMatch[1].toLowerCase() : '';

    const isVideo =
      !isFolder && (mimeHint.startsWith('video/') || isVideoFileName(rawName));

    entries.push({
      id,
      name: rawName,
      displayName: isFolder ? rawName : formatDriveEntryLabel(rawName),
      isVideo,
      isFolder,
      mimeHint,
      embedUrl: isFolder
        ? `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(id)}#list`
        : `https://drive.google.com/file/d/${encodeURIComponent(id)}/preview`,
      viewUrl: isFolder
        ? `https://drive.google.com/drive/folders/${encodeURIComponent(id)}`
        : `https://drive.google.com/file/d/${encodeURIComponent(id)}/view`,
    });
  }

  const naturalSort = (a: ParsedDriveFolderEntry, b: ParsedDriveFolderEntry) =>
    a.name.localeCompare(b.name, 'pt-BR', { numeric: true, sensitivity: 'base' });

  const videos = entries.filter((e) => e.isVideo).sort(naturalSort);
  const subfolders = entries.filter((e) => e.isFolder).sort(naturalSort);

  return { folderTitle, entries, videos, subfolders };
}
