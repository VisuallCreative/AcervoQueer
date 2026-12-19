const dataUrlToBlobUrlCache = new Map<string, string>();

/**
 * Converts a base64 data:image/... URL into a shared blob: URL so the same poster
 * rendered across multiple category rows shares one decoded image reference and
 * avoids duplicating hundreds of KB of inline base64 strings across the DOM.
 */
export function resolvePosterSrc(src: string | undefined): string | undefined {
  if (!src) return undefined;
  if (!src.startsWith('data:image/')) return src;
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return src;
  }

  const cached = dataUrlToBlobUrlCache.get(src);
  if (cached) return cached;

  try {
    const commaIdx = src.indexOf(',');
    if (commaIdx === -1) return src;
    const header = src.slice(0, commaIdx);
    const base64 = src.slice(commaIdx + 1);
    const mimeMatch = header.match(/^data:([^;]+);base64$/i);
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';

    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blobUrl = URL.createObjectURL(new Blob([bytes], { type: mime }));
    dataUrlToBlobUrlCache.set(src, blobUrl);
    return blobUrl;
  } catch {
    return src;
  }
}
