import test from 'node:test';
import assert from 'node:assert/strict';
import { AppNotificationItem, ClipItem } from '../types';
import {
  buildNotificationsFeed,
  countUnreadNotifications,
  filterNotificationsByPrefs,
} from './notificationsFeed';
import { DEFAULT_NOTIFICATION_PREFS } from './userLibrary';

function makeClip(id: string, overrides: Partial<ClipItem> = {}): ClipItem {
  return {
    id,
    title: id,
    productionType: 'filme',
    seasonEpisode: '',
    videoUrl: '',
    videoSource: 'gdrive',
    driveFileId: '',
    posterUrl: '',
    description: 'Sinopse',
    characters: '',
    categoryIds: ['drama'],
    representation: 'LGBTQIAPN+',
    year: '2026',
    duration: '01h40',
    curatorNote: '',
    embeddable: true,
    isFeatured: false,
    isDemo: false,
    authorId: 'admin',
    createdAtMs: 1000,
    updatedAtMs: 1000,
    ...overrides,
  };
}

test('buildNotificationsFeed merges admin announcements and real catalog items cleanly', () => {
  const now = 100 * 24 * 60 * 60 * 1000;
  const admin: AppNotificationItem[] = [
    {
      id: 'adm-1',
      title: 'Aviso importante',
      message: 'Novo layout disponível.',
      kind: 'announcement',
      source: 'admin',
      createdAtMs: now - 1000,
    },
  ];
  const clips = [
    makeClip('novo', { createdAtMs: now - 5000, updatedAtMs: now - 5000 }),
    makeClip('estreia', { isUpcoming: true, releaseDate: 'Jan/2027', updatedAtMs: now - 2000 }),
  ];

  const feed = buildNotificationsFeed(admin, clips, now, 10);
  assert.equal(feed.length, 3);
  assert.equal(feed[0].id, 'adm-1');

  const filtered = filterNotificationsByPrefs(feed, {
    ...DEFAULT_NOTIFICATION_PREFS,
    new_title: false,
  });
  assert.equal(filtered.length, 2);

  const unread = countUnreadNotifications(feed, ['adm-1'], DEFAULT_NOTIFICATION_PREFS);
  assert.equal(unread, 2);
});
