export type InstallPlatform = 'installed' | 'ios' | 'android' | 'desktop';

/**
 * Configure a real HTTPS or relative URL once the signed Android .apk is uploaded
 * (for example '/acervo-queer.apk' or a GitHub Releases download URL).
 */
export const APK_DOWNLOAD_URL = '';

export function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      (typeof window.matchMedia === 'function' &&
        window.matchMedia('(display-mode: standalone)').matches) ||
      Boolean((navigator as { standalone?: boolean }).standalone)
    );
  } catch {
    return false;
  }
}

export function detectInstallPlatform(
  userAgent: string = typeof navigator !== 'undefined' ? navigator.userAgent : '',
  standalone: boolean = isRunningStandalone()
): InstallPlatform {
  if (standalone) return 'installed';
  if (/iphone|ipad|ipod/i.test(userAgent)) return 'ios';
  if (/android/i.test(userAgent)) return 'android';
  return 'desktop';
}

export function getSafeApkUrl(rawUrl: string = APK_DOWNLOAD_URL): string | null {
  const clean = rawUrl.trim();
  if (!clean) return null;
  if (clean.startsWith('/') && !clean.startsWith('//')) {
    return clean;
  }
  try {
    const parsed = new URL(clean);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}
