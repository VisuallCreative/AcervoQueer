import { DriveFolderEntry, DriveFolderItemsResult } from '../types';
import { formatDriveEntryLabel, isVideoFileName } from './videoParser';

export const GOOGLE_DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';
const DRIVE_ID_REGEX = /^[a-zA-Z0-9_-]{10,128}$/;

export function isValidDriveFolderId(id: string): boolean {
  return DRIVE_ID_REGEX.test(id.trim());
}

export function isJsonContentType(contentType: string | null | undefined): boolean {
  return typeof contentType === 'string' && contentType.toLowerCase().includes('application/json');
}

export function buildDriveFolderListUrl(folderId: string, apiKey: string): string {
  const cleanId = folderId.trim();
  if (!isValidDriveFolderId(cleanId)) {
    throw new Error('ID de pasta do Google Drive inválido.');
  }
  const params = new URLSearchParams({
    q: `'${cleanId}' in parents and trashed = false`,
    fields: 'files(id,name,mimeType)',
    pageSize: '100',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
    key: apiKey.trim(),
  });
  return `https://www.googleapis.com/drive/v3/files?${params.toString()}`;
}

export function buildDriveFileMetaUrl(fileId: string, apiKey: string): string {
  const cleanId = fileId.trim();
  if (!isValidDriveFolderId(cleanId)) {
    throw new Error('ID de arquivo do Google Drive inválido.');
  }
  const params = new URLSearchParams({
    fields: 'id,name,mimeType',
    supportsAllDrives: 'true',
    key: apiKey.trim(),
  });
  return `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(cleanId)}?${params.toString()}`;
}

export function dedupeDriveVideos(videos: DriveFolderEntry[]): DriveFolderEntry[] {
  const seen = new Set<string>();
  const result: DriveFolderEntry[] = [];
  for (const video of videos) {
    if (!video.id || seen.has(video.id)) continue;
    seen.add(video.id);
    result.push(video);
  }
  return result;
}

export function parseDriveApiFileList(
  files: unknown,
  folderName?: string
): {
  videos: DriveFolderEntry[];
  subfolders: DriveFolderEntry[];
} {
  if (!Array.isArray(files)) {
    return { videos: [], subfolders: [] };
  }

  const seen = new Set<string>();
  const entries: DriveFolderEntry[] = [];

  for (const raw of files) {
    if (!raw || typeof raw !== 'object') continue;
    const rec = raw as Record<string, unknown>;
    const id = typeof rec.id === 'string' ? rec.id.trim() : '';
    const name = typeof rec.name === 'string' ? rec.name.trim() : '';
    const mimeType = typeof rec.mimeType === 'string' ? rec.mimeType.trim().toLowerCase() : '';

    if (!id || !isValidDriveFolderId(id) || seen.has(id)) continue;
    seen.add(id);

    const safeName = name || id;
    const isFolder = mimeType === GOOGLE_DRIVE_FOLDER_MIME;
    const isVideo = !isFolder && (mimeType.startsWith('video/') || isVideoFileName(safeName));

    const entry: DriveFolderEntry = {
      id,
      name: safeName,
      displayName: isFolder ? safeName : formatDriveEntryLabel(safeName),
      isVideo,
      isFolder,
      mimeHint: mimeType,
      embedUrl: isFolder
        ? `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(id)}#list`
        : `https://drive.google.com/file/d/${encodeURIComponent(id)}/preview`,
      viewUrl: isFolder
        ? `https://drive.google.com/drive/folders/${encodeURIComponent(id)}`
        : `https://drive.google.com/file/d/${encodeURIComponent(id)}/view`,
    };

    if (folderName && !isFolder) {
      entry.folderName = folderName;
    }

    entries.push(entry);
  }

  const naturalSort = (a: DriveFolderEntry, b: DriveFolderEntry) =>
    a.name.localeCompare(b.name, 'pt-BR', { numeric: true, sensitivity: 'base' });

  return {
    videos: entries.filter((e) => e.isVideo).sort(naturalSort),
    subfolders: entries.filter((e) => e.isFolder).sort(naturalSort),
  };
}

export type DriveApiErrorKind =
  | 'permission_required'
  | 'not_found'
  | 'service_disabled'
  | 'unknown';

export function classifyDriveApiError(status: number, body: unknown): DriveApiErrorKind {
  if (status === 404) return 'not_found';

  if (body && typeof body === 'object') {
    const err = (body as Record<string, unknown>).error;
    if (err && typeof err === 'object') {
      const errObj = err as Record<string, unknown>;
      const message = typeof errObj.message === 'string' ? errObj.message.toLowerCase() : '';
      const details = Array.isArray(errObj.details) ? errObj.details : [];

      const hasServiceDetail = details.some((detail) => {
        if (!detail || typeof detail !== 'object') return false;
        const d = detail as Record<string, unknown>;
        const reason = typeof d.reason === 'string' ? d.reason.toUpperCase() : '';
        const metadata = d.metadata && typeof d.metadata === 'object'
          ? (d.metadata as Record<string, unknown>)
          : null;
        const service = metadata && typeof metadata.service === 'string'
          ? metadata.service.toLowerCase()
          : '';
        return (
          service === 'drive.googleapis.com' &&
          (reason === 'ACCESS_DENIED' ||
            reason === 'SERVICE_DISABLED' ||
            reason === 'API_KEY_SERVICE_BLOCKED')
        );
      });

      if (
        hasServiceDetail ||
        message.includes('has not been used') ||
        message.includes('api has not been enabled') ||
        message.includes('permission denied on the service')
      ) {
        return 'service_disabled';
      }

      if (message.includes('file not found') || message.includes('not found')) {
        return 'not_found';
      }
    }
  }

  if (status === 401 || status === 403) return 'permission_required';
  return 'unknown';
}

export function buildDriveFolderFallbackResult(
  folderId: string,
  status: DriveFolderItemsResult['status'],
  message: string
): DriveFolderItemsResult {
  return {
    status,
    folderId,
    folderTitle: null,
    videos: [],
    subfolders: [],
    message,
  };
}
