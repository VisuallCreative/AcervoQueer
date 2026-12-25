import { AppNotificationItem } from '../types';
import { getNotificationTargetHref } from './notificationPopup';

export const DEVICE_NOTIF_ENABLED_KEY = 'acervo_queer_device_notif_enabled_v1';
export const DEVICE_NOTIF_LAST_ID_KEY = 'acervo_queer_last_device_notif_v1';

export type DevicePermissionState = NotificationPermission | 'unsupported';

export interface DeviceNotificationCapabilities {
  supported: boolean;
  permission: DevicePermissionState;
  isIos: boolean;
  isStandalone: boolean;
  needsHomeScreenInstall: boolean;
}

interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

function getSafeStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function detectIosDevice(userAgent: string): boolean {
  return /iphone|ipad|ipod/i.test(userAgent);
}

export function getDeviceNotificationCapabilities(env?: {
  hasNotificationApi?: boolean;
  permission?: NotificationPermission;
  userAgent?: string;
  isStandalone?: boolean;
}): DeviceNotificationCapabilities {
  const isBrowser = typeof window !== 'undefined';
  const hasNotificationApi =
    env?.hasNotificationApi ?? (isBrowser && typeof window.Notification !== 'undefined');
  const permission: DevicePermissionState = hasNotificationApi
    ? env?.permission ?? (isBrowser ? window.Notification.permission : 'default')
    : 'unsupported';
  const userAgent =
    env?.userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const isIos = detectIosDevice(userAgent);
  const isStandalone =
    env?.isStandalone ??
    (isBrowser &&
      ((typeof window.matchMedia === 'function' &&
        window.matchMedia('(display-mode: standalone)').matches) ||
        Boolean((navigator as { standalone?: boolean }).standalone)));

  return {
    supported: hasNotificationApi,
    permission,
    isIos,
    isStandalone,
    needsHomeScreenInstall: isIos && !isStandalone,
  };
}

export function isDeviceNotificationsEnabled(storage?: StorageLike): boolean {
  const store = getSafeStorage(storage);
  if (!store) return false;
  try {
    return store.getItem(DEVICE_NOTIF_ENABLED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setDeviceNotificationsEnabled(enabled: boolean, storage?: StorageLike): void {
  const store = getSafeStorage(storage);
  if (!store) return;
  try {
    store.setItem(DEVICE_NOTIF_ENABLED_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

export function readLastDeliveredDeviceNotifId(storage?: StorageLike): string | null {
  const store = getSafeStorage(storage);
  if (!store) return null;
  try {
    const val = store.getItem(DEVICE_NOTIF_LAST_ID_KEY);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

export function saveLastDeliveredDeviceNotifId(id: string, storage?: StorageLike): void {
  const store = getSafeStorage(storage);
  if (!store || !id.trim()) return;
  try {
    store.setItem(DEVICE_NOTIF_LAST_ID_KEY, id.trim());
  } catch {
    // Ignore storage errors
  }
}

export function buildDeviceNotificationPayload(
  item: AppNotificationItem,
  clips?: Parameters<typeof getNotificationTargetHref>[1]
): {
  title: string;
  body: string;
  tag: string;
  url: string;
} {
  return {
    title: item.title.trim() || 'Acervo Queer',
    body: item.message.trim() || 'Novidade disponível no catálogo.',
    tag: `aq-${item.id}`.slice(0, 64),
    url: getNotificationTargetHref(item, clips),
  };
}

export async function showOsNotification(payload: {
  title: string;
  body: string;
  tag?: string;
  url?: string;
}): Promise<boolean> {
  if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
    return false;
  }
  if (window.Notification.permission !== 'granted') {
    return false;
  }

  const options: NotificationOptions & { renotify?: boolean } = {
    body: payload.body,
    icon: '/icon-192.png',
    badge: '/notification-badge.png',
    tag: payload.tag || 'acervo-queer-alert',
    renotify: true,
    data: { url: payload.url || '/' },
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(payload.title, options);
        return true;
      }
    }
  } catch {
    // Fallback to window Notification below
  }

  try {
    const notif = new window.Notification(payload.title, options);
    notif.onclick = () => {
      window.focus();
      if (payload.url && payload.url.startsWith('/') && !payload.url.startsWith('//')) {
        window.location.href = payload.url;
      }
      notif.close();
    };
    return true;
  } catch {
    return false;
  }
}

export async function requestDeviceNotificationPermission(): Promise<DevicePermissionState> {
  if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
    return 'unsupported';
  }
  try {
    const result = await window.Notification.requestPermission();
    return result;
  } catch {
    return window.Notification.permission;
  }
}
