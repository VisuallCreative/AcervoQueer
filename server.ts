import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  buildDriveCheckMessage,
  extractGoogleDriveFileId,
  parseGoogleDriveFolderHtml,
} from './src/utils/videoParser';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '64kb' }));

function isValidDriveIdStrict(id: string): boolean {
  return /^[a-zA-Z0-9_-]{10,128}$/.test(id);
}

app.post('/api/drive/check', async (req: Request, res: Response) => {
  try {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({
        status: 'invalid_link',
        fileId: null,
        embedUrl: null,
        contentType: null,
        message: buildDriveCheckMessage('invalid_link'),
      });
      return;
    }

    const { id, isFolder } = extractGoogleDriveFileId(rawUrl);
    if (!id || !isValidDriveIdStrict(id)) {
      res.status(200).json({
        status: 'invalid_link',
        fileId: null,
        embedUrl: null,
        contentType: null,
        message: isFolder
          ? 'Não foi possível identificar o ID desta pasta do Google Drive.'
          : buildDriveCheckMessage('invalid_link'),
      });
      return;
    }

    const embedUrl = isFolder
      ? `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(id)}#list`
      : `https://drive.google.com/file/d/${encodeURIComponent(id)}/preview`;
    const checkUrl = isFolder
      ? `https://drive.google.com/drive/folders/${encodeURIComponent(id)}`
      : `https://drive.google.com/file/d/${encodeURIComponent(id)}/view`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);

    try {
      const response = await fetch(checkUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; AcervoQueerBot/1.0)',
        },
      });
      clearTimeout(timeout);

      const contentType = response.headers.get('content-type');
      const location = response.headers.get('location') || '';

      if (response.status === 404) {
        res.status(200).json({
          status: 'not_found',
          fileId: id,
          embedUrl,
          contentType,
          message: buildDriveCheckMessage('not_found'),
        });
        return;
      }

      if (response.status === 401 || response.status === 403 || location.includes('accounts.google.com')) {
        res.status(200).json({
          status: 'permission_required',
          fileId: id,
          embedUrl,
          contentType,
          message: buildDriveCheckMessage('permission_required'),
        });
        return;
      }

      if (response.status === 429) {
        res.status(200).json({
          status: 'quota_exceeded',
          fileId: id,
          embedUrl,
          contentType,
          message: buildDriveCheckMessage('quota_exceeded'),
        });
        return;
      }

      const bodySnippet = await response.text().then((t) => t.slice(0, 60000));
      const lower = bodySnippet.toLowerCase();

      if (lower.includes('too many users have viewed or downloaded') || lower.includes('download quota exceeded')) {
        res.status(200).json({
          status: 'quota_exceeded',
          fileId: id,
          embedUrl,
          contentType,
          message: buildDriveCheckMessage('quota_exceeded'),
        });
        return;
      }

      if (
        lower.includes('you need access') ||
        lower.includes('request access') ||
        lower.includes('você precisa de acesso') ||
        lower.includes('solicitar acesso') ||
        lower.includes('servicelogin')
      ) {
        res.status(200).json({
          status: 'permission_required',
          fileId: id,
          embedUrl,
          contentType,
          message: buildDriveCheckMessage('permission_required'),
        });
        return;
      }

      if (lower.includes('sorry, the file you have requested does not exist') || lower.includes('não existe')) {
        res.status(200).json({
          status: 'not_found',
          fileId: id,
          embedUrl,
          contentType,
          message: buildDriveCheckMessage('not_found'),
        });
        return;
      }

      if (response.status >= 200 && response.status < 300) {
        const looksUnsupported =
          contentType !== null &&
          !contentType.includes('text/html') &&
          !contentType.includes('video/') &&
          !contentType.includes('octet-stream');

        if (looksUnsupported) {
          res.status(200).json({
            status: 'unsupported_format',
            fileId: id,
            embedUrl,
            contentType,
            message: buildDriveCheckMessage('unsupported_format'),
          });
          return;
        }

        res.status(200).json({
          status: 'accessible',
          fileId: id,
          embedUrl,
          contentType,
          message: buildDriveCheckMessage('accessible'),
        });
        return;
      }

      res.status(200).json({
        status: 'unknown',
        fileId: id,
        embedUrl,
        contentType,
        message: buildDriveCheckMessage('unknown'),
      });
    } catch {
      clearTimeout(timeout);
      res.status(200).json({
        status: 'unknown',
        fileId: id,
        embedUrl,
        contentType: null,
        message: buildDriveCheckMessage('unknown'),
      });
    }
  } catch {
    res.status(500).json({
      status: 'unknown',
      fileId: null,
      embedUrl: null,
      contentType: null,
      message: 'Erro interno ao verificar o link do Google Drive.',
    });
  }
});

interface FolderCacheEntry {
  expiresAt: number;
  payload: Record<string, unknown>;
}

const folderItemsCache = new Map<string, FolderCacheEntry>();
const FOLDER_CACHE_TTL_MS = 5 * 60 * 1000;

async function fetchFolderHtml(folderId: string): Promise<
  | { kind: 'ok'; html: string }
  | { kind: 'permission_required' }
  | { kind: 'not_found' }
  | { kind: 'unknown' }
> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const url = `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}#list`;
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'manual',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; AcervoQueerBot/1.0)',
      },
    });
    clearTimeout(timeout);

    const location = response.headers.get('location') || '';
    if (response.status === 404) return { kind: 'not_found' };
    if (response.status === 401 || response.status === 403 || location.includes('accounts.google.com')) {
      return { kind: 'permission_required' };
    }
    if (response.status < 200 || response.status >= 300) {
      return { kind: 'unknown' };
    }

    const html = await response.text();
    const lower = html.slice(0, 60000).toLowerCase();
    if (
      lower.includes('servicelogin') ||
      lower.includes('you need access') ||
      lower.includes('request access') ||
      lower.includes('solicitar acesso')
    ) {
      return { kind: 'permission_required' };
    }
    return { kind: 'ok', html };
  } catch {
    clearTimeout(timeout);
    return { kind: 'unknown' };
  }
}

app.get('/api/drive/folder-items', async (req: Request, res: Response) => {
  try {
    const rawId = typeof req.query.folderId === 'string' ? req.query.folderId.trim() : '';
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const folderId = rawId || (rawUrl ? extractGoogleDriveFileId(rawUrl).id || '' : '');

    if (!folderId || !isValidDriveIdStrict(folderId)) {
      res.status(400).json({
        status: 'not_found',
        folderId: '',
        folderTitle: null,
        videos: [],
        subfolders: [],
        message: 'ID da pasta do Google Drive inválido.',
      });
      return;
    }

    const cached = folderItemsCache.get(folderId);
    if (cached && cached.expiresAt > Date.now()) {
      res.status(200).json(cached.payload);
      return;
    }

    const result = await fetchFolderHtml(folderId);
    if (result.kind !== 'ok') {
      const payload = {
        status: result.kind,
        folderId,
        folderTitle: null,
        videos: [],
        subfolders: [],
        message: buildDriveCheckMessage(result.kind),
      };
      res.status(200).json(payload);
      return;
    }

    const parsed = parseGoogleDriveFolderHtml(result.html);
    let videos = parsed.videos.map((v) => ({ ...v }));

    // If the folder has no direct video files but contains subfolders (e.g. season/language folder),
    // inspect up to 6 direct subfolders once to pull playable video files directly into the player.
    if (videos.length === 0 && parsed.subfolders.length > 0) {
      const targets = parsed.subfolders.slice(0, 6);
      const nestedResults = await Promise.all(
        targets.map(async (sub) => {
          const subRes = await fetchFolderHtml(sub.id);
          if (subRes.kind !== 'ok') return [];
          const subParsed = parseGoogleDriveFolderHtml(subRes.html);
          return subParsed.videos.map((v) => ({ ...v, folderName: sub.name }));
        })
      );
      const seen = new Set<string>();
      videos = nestedResults.flat().filter((v) => {
        if (seen.has(v.id)) return false;
        seen.add(v.id);
        return true;
      });
    }

    const payload = {
      status: videos.length > 0 ? 'ok' : 'empty',
      folderId,
      folderTitle: parsed.folderTitle,
      videos,
      subfolders: parsed.subfolders,
      message:
        videos.length > 0
          ? `${videos.length} vídeo(s) encontrado(s) na pasta.`
          : 'Nenhum arquivo de vídeo foi encontrado diretamente nesta pasta.',
    };

    if (folderItemsCache.size >= 200) {
      const firstKey = folderItemsCache.keys().next().value;
      if (firstKey) folderItemsCache.delete(firstKey);
    }
    folderItemsCache.set(folderId, {
      expiresAt: Date.now() + FOLDER_CACHE_TTL_MS,
      payload,
    });

    res.status(200).json(payload);
  } catch {
    res.status(500).json({
      status: 'unknown',
      folderId: '',
      folderTitle: null,
      videos: [],
      subfolders: [],
      message: 'Erro ao listar os vídeos da pasta do Google Drive.',
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Acervo Queer server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
