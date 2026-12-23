import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDeviceNotificationPayload,
  getDeviceNotificationCapabilities,
  isDeviceNotificationsEnabled,
  readLastDeliveredDeviceNotifId,
  saveLastDeliveredDeviceNotifId,
  setDeviceNotificationsEnabled,
} from './deviceNotifications';

function makeMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

test('getDeviceNotificationCapabilities detects iOS Safari requiring Home Screen install', () => {
  const iosBrowser = getDeviceNotificationCapabilities({
    hasNotificationApi: false,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X)',
    isStandalone: false,
  });
  assert.equal(iosBrowser.isIos, true);
  assert.equal(iosBrowser.needsHomeScreenInstall, true);
  assert.equal(iosBrowser.permission, 'unsupported');

  const iosStandalone = getDeviceNotificationCapabilities({
    hasNotificationApi: true,
    permission: 'default',
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X)',
    isStandalone: true,
  });
  assert.equal(iosStandalone.isIos, true);
  assert.equal(iosStandalone.needsHomeScreenInstall, false);
  assert.equal(iosStandalone.permission, 'default');
});

test('persists enabled preference and last delivered notification ID safely', () => {
  const store = makeMemoryStorage();
  assert.equal(isDeviceNotificationsEnabled(store), false);
  setDeviceNotificationsEnabled(true, store);
  assert.equal(isDeviceNotificationsEnabled(store), true);
  setDeviceNotificationsEnabled(false, store);
  assert.equal(isDeviceNotificationsEnabled(store), false);

  assert.equal(readLastDeliveredDeviceNotifId(store), null);
  saveLastDeliveredDeviceNotifId('adm-42', store);
  assert.equal(readLastDeliveredDeviceNotifId(store), 'adm-42');
});

test('buildDeviceNotificationPayload generates safe internal URLs and stable tags', () => {
  const payload = buildDeviceNotificationPayload({
    id: 'adm-1',
    title: 'Estreia nova',
    message: 'Já disponível no catálogo.',
    kind: 'announcement',
    source: 'admin',
    clipId: 'clip-123',
    href: 'https://evil.example',
    createdAtMs: 1_760_000_000_000,
  });

  assert.equal(payload.title, 'Estreia nova');
  assert.equal(payload.body, 'Já disponível no catálogo.');
  assert.equal(payload.tag, 'aq-adm-1');
  assert.equal(payload.url, '/trecho/clip-123');
});
