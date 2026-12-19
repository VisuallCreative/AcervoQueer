export type CookieConsentChoice = 'essential' | 'all';

export interface CookieConsentRecord {
  choice: CookieConsentChoice;
  updatedAt: number;
  version: number;
}

export const COOKIE_CONSENT_STORAGE_KEY = 'acervo_queer_cookie_consent_v1';
export const COOKIE_CONSENT_VERSION = 1;
export const OPEN_COOKIE_BANNER_EVENT = 'acervo:open-cookie-banner';

export function parseCookieConsent(raw: string | null): CookieConsentRecord | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<CookieConsentRecord>;
    if (
      (parsed.choice !== 'essential' && parsed.choice !== 'all') ||
      parsed.version !== COOKIE_CONSENT_VERSION ||
      typeof parsed.updatedAt !== 'number' ||
      !Number.isFinite(parsed.updatedAt)
    ) {
      return null;
    }
    return {
      choice: parsed.choice,
      updatedAt: parsed.updatedAt,
      version: parsed.version,
    };
  } catch {
    return null;
  }
}

export function createCookieConsentRecord(
  choice: CookieConsentChoice,
  now: number = Date.now()
): CookieConsentRecord {
  return {
    choice,
    updatedAt: now,
    version: COOKIE_CONSENT_VERSION,
  };
}

export function readCookieConsent(): CookieConsentRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    return parseCookieConsent(window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function saveCookieConsent(choice: CookieConsentChoice): CookieConsentRecord {
  const record = createCookieConsentRecord(choice);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // Storage may be unavailable in private mode
    }
  }
  return record;
}

export function clearCookieConsent(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(COOKIE_CONSENT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function triggerCookieBannerOpen(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(OPEN_COOKIE_BANNER_EVENT));
}
