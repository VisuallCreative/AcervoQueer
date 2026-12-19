import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { buildDriveCheckMessage, extractGoogleDriveFileId } from './src/utils/videoParser';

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
