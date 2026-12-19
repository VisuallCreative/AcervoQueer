export const MAX_POSTER_DATA_URL_LENGTH = 420_000;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

export function isValidPosterDataUrl(value: string): boolean {
  return (
    value.length <= MAX_POSTER_DATA_URL_LENGTH &&
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value)
  );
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

    const maxWidth = 720;
    const maxHeight = 1080;
    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;

    if (width > maxWidth || height > maxHeight) {
      const ratio = Math.min(maxWidth / width, maxHeight / height);
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Seu navegador não suporta otimizar esta imagem.');
    }
    ctx.drawImage(img, 0, 0, width, height);

    const attempts: Array<{ mime: string; quality: number }> = [
      { mime: 'image/webp', quality: 0.8 },
      { mime: 'image/jpeg', quality: 0.78 },
      { mime: 'image/jpeg', quality: 0.62 },
      { mime: 'image/jpeg', quality: 0.45 },
    ];

    for (const attempt of attempts) {
      const dataUrl = canvas.toDataURL(attempt.mime, attempt.quality);
      if (isValidPosterDataUrl(dataUrl)) {
        return dataUrl;
      }
    }

    // Last resort: shrink further
    canvas.width = Math.max(1, Math.round(width * 0.65));
    canvas.height = Math.max(1, Math.round(height * 0.65));
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const smaller = canvas.toDataURL('image/jpeg', 0.6);
    if (isValidPosterDataUrl(smaller)) {
      return smaller;
    }

    throw new Error('A imagem ainda ficou muito grande. Tente escolher uma foto menor.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
