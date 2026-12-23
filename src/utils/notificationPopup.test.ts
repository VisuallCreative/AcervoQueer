import assert from 'node:assert/strict';
import test from 'node:test';
import { AppNotificationItem } from '../types';
import {
  DISMISSED_POPUPS_STORAGE_KEY,
  POPUP_ADMIN_MAX_AGE_MS,
  POPUP_CATALOG_MAX_AGE_MS,
  getNotificationTargetHref,
  readDismissedPopupIds,
  saveDismissedPopupId,
  selectNextPopupNotification,
  shouldSuppressPopupOnRoute,
} from './notificationPopup';

function makeMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

function makeNotif(overrides: Partial<AppNotificationItem> & { id: string }): AppNotificationItem {
  return {
    title: 'Novidade',
    message: 'Confira no catálogo.',
    kind: 'new_title',
    source: 'catalog',
    createdAtMs: Date.now(),
    ...overrides,
  };
}

test('shouldSuppressPopupOnRoute hides pop-up on admin and notifications pages only', () => {
  assert.equal(shouldSuppressPopupOnRoute('/admin'), true);
  assert.equal(shouldSuppressPopupOnRoute('/admin/reportes'), true);
  assert.equal(shouldSuppressPopupOnRoute('/notificacoes'), true);
  assert.equal(shouldSuppressPopupOnRoute('/'), false);
  assert.equal(shouldSuppressPopupOnRoute('/catalogo'), false);
  assert.equal(shouldSuppressPopupOnRoute('/trecho/clip-123'), false);
});

test('selectNextPopupNotification prioritizes admin announcements over newer catalog entries', () => {
  const now = 1_760_000_000_000;
  const catalogNewest = makeNotif({
    id: 'cat-1',
    source: 'catalog',
    createdAtMs: now - 60_000,
  });
  const adminOlder = makeNotif({
    id: 'adm-1',
    source: 'admin',
    kind: 'announcement',
    createdAtMs: now - 3 * 24 * 60 * 60 * 1000,
  });

  const picked = selectNextPopupNotification([catalogNewest, adminOlder], [], [], now);
  assert.equal(picked?.id, 'adm-1');

  const afterDismiss = selectNextPopupNotification([catalogNewest, adminOlder], [], ['adm-1'], now);
  assert.equal(afterDismiss?.id, 'cat-1');
});

test('selectNextPopupNotification ignores read, dismissed, and expired items', () => {
  const now = 1_760_000_000_000;
  const readCatalog = makeNotif({
    id: 'cat-read',
    source: 'catalog',
    createdAtMs: now - 10_000,
  });
  const oldCatalog = makeNotif({
    id: 'cat-old',
    source: 'catalog',
    createdAtMs: now - POPUP_CATALOG_MAX_AGE_MS - 1,
  });
  const oldAdmin = makeNotif({
    id: 'adm-old',
    source: 'admin',
    createdAtMs: now - POPUP_ADMIN_MAX_AGE_MS - 1,
  });
  const validAdmin = makeNotif({
    id: 'adm-valid',
    source: 'admin',
    createdAtMs: now - POPUP_CATALOG_MAX_AGE_MS - 10_000,
  });

  assert.equal(
    selectNextPopupNotification([readCatalog, oldCatalog, oldAdmin], ['cat-read'], [], now),
    null
  );
  assert.equal(
    selectNextPopupNotification([oldCatalog, validAdmin], [], [], now)?.id,
    'adm-valid'
  );
});

test('readDismissedPopupIds and saveDismissedPopupId persist cleanly and reject corrupt JSON', () => {
  const store = makeMemoryStorage();
  store.setItem(DISMISSED_POPUPS_STORAGE_KEY, '{broken-json');
  assert.deepEqual(readDismissedPopupIds(store), []);

  saveDismissedPopupId('notif-1', store);
  saveDismissedPopupId('notif-2', store);
  saveDismissedPopupId('notif-1', store);
  assert.deepEqual(readDismissedPopupIds(store), ['notif-1', 'notif-2']);
});

test('getNotificationTargetHref keeps internal routes safe and falls back cleanly', () => {
  assert.equal(getNotificationTargetHref(makeNotif({ id: '1', href: '/novidades' })), '/novidades');
  assert.equal(
    getNotificationTargetHref(makeNotif({ id: '2', href: 'https://evil.example', clipId: 'abc' })),
    '/trecho/abc'
  );
  assert.equal(
    getNotificationTargetHref(makeNotif({ id: '3', href: '//evil.example' })),
    '/novidades'
  );
});
