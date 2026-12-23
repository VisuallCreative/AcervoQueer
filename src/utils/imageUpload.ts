export const MAX_POSTER_DATA_URL_LENGTH = 420_000;
export const TARGET_POSTER_DATA_URL_LENGTH = 85_000;
export const POSTER_MAX_WIDTH = 360;
export const POSTER_MAX_HEIGHT = 540;

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

export function isValidPosterDataUrl(value: string): boolean {
  return (
    value.length <= MAX_POSTER_DATA_URL_LENGTH &&
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value)
  );
}

export function isMatchingEncodedMime(dataUrl: string, expectedMime: string): boolean {
  return dataUrl.startsWith(`data:${expectedMime};base64,`);
}

export function computePosterDimensions(
  naturalWidth: number,
  naturalHeight: number,
  maxWidth: number = POSTER_MAX_WIDTH,
  maxHeight: number = POSTER_MAX_HEIGHT
): { width: number; height: number } {
  const safeW = Math.max(1, naturalWidth);
  const safeH = Math.max(1, naturalHeight);
  if (safeW <= maxWidth && safeH <= maxHeight) {
    return { width: Math.round(safeW), height: Math.round(safeH) };
  }
  const ratio = Math.min(maxWidth / safeW, maxHeight / safeH);
  return {
    width: Math.max(1, Math.round(safeW * ratio)),
    height: Math.max(1, Math.round(safeH * ratio)),
  };
}

export async function compressGalleryImageToDataUrl(file: File): Promise<string> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('Formato não suportado. Escolha uma imagem JPG, PNG ou WebP.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
      element.src = objectUrl;
    });

    const { width, height } = computePosterDimensions(
      img.naturalWidth || img.width,
      img.naturalHeight || img.height
    );

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Seu navegador não suporta otimizar esta imagem.');
    }
    ctx.drawImage(img, 0, 0, width, height);

    const attempts: Array<{ mime: string; quality: number }> = [
      { mime: 'image/webp', quality: 0.72 },
      { mime: 'image/webp', quality: 0.56 },
      { mime: 'image/jpeg', quality: 0.7 },
      { mime: 'image/jpeg', quality: 0.54 },
      { mime: 'image/webp', quality: 0.44 },
      { mime: 'image/jpeg', quality: 0.42 },
    ];

    let fallbackCandidate: string | null = null;

    for (const attempt of attempts) {
      const dataUrl = canvas.toDataURL(attempt.mime, attempt.quality);
      // Skip browsers that silently fall back to huge PNG when asked for WebP.
      if (!isMatchingEncodedMime(dataUrl, attempt.mime)) continue;
      if (!isValidPosterDataUrl(dataUrl)) continue;
      if (dataUrl.length <= TARGET_POSTER_DATA_URL_LENGTH) {
        return dataUrl;
      }
      if (!fallbackCandidate || dataUrl.length < fallbackCandidate.length) {
        fallbackCandidate = dataUrl;
      }
    }

    // Extra downscale pass so even very detailed posters stay lightweight.
    canvas.width = Math.max(1, Math.round(width * 0.75));
    canvas.height = Math.max(1, Math.round(height * 0.75));
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    for (const attempt of [
      { mime: 'image/webp', quality: 0.58 },
      { mime: 'image/jpeg', quality: 0.56 },
    ]) {
      const dataUrl = canvas.toDataURL(attempt.mime, attempt.quality);
      if (!isMatchingEncodedMime(dataUrl, attempt.mime)) continue;
      if (!isValidPosterDataUrl(dataUrl)) continue;
      if (dataUrl.length <= TARGET_POSTER_DATA_URL_LENGTH) {
        return dataUrl;
      }
      if (!fallbackCandidate || dataUrl.length < fallbackCandidate.length) {
        fallbackCandidate = dataUrl;
      }
    }

    if (fallbackCandidate) {
      return fallbackCandidate;
    }

    throw new Error('A imagem ainda ficou muito grande. Tente escolher uma foto menor.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
