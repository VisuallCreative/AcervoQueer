import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildLastNDaysSeries,
  claimSignedInSession,
  claimTitleViewInSession,
  claimVisitTracking,
  formatShortBrDate,
  isLikelyBotUserAgent,
  shiftDateKey,
  summarizeAnalyticsPeriods,
} from './analytics';

function makeMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

test('isLikelyBotUserAgent filters crawlers and allows normal browsers', () => {
  assert.equal(isLikelyBotUserAgent('Googlebot/2.1 (+http://www.google.com/bot.html)'), true);
  assert.equal(isLikelyBotUserAgent('WhatsApp/2.23'), true);
  assert.equal(
    isLikelyBotUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36'),
    false
  );
});

test('claimVisitTracking deduplicates per session and tracks unique visitors accurately', () => {
  const local = makeMemoryStorage();
  const session = makeMemoryStorage();

  const first = claimVisitTracking(local, session, '2026-12-25', false);
  assert.deepEqual(first, {
    shouldRecordVisit: true,
    isNewUniqueVisitor: true,
    isNewDailyUnique: true,
    shouldRecordSignedIn: false,
  });

  // Same session refresh should not recount
  const second = claimVisitTracking(local, session, '2026-12-25', false);
  assert.equal(second.shouldRecordVisit, false);

  // Signing in later during the same session records signed-in once
  assert.equal(claimSignedInSession(session, '2026-12-25'), true);
  assert.equal(claimSignedInSession(session, '2026-12-25'), false);

  // New session same day: counts visit, not unique
  const session2 = makeMemoryStorage();
  const third = claimVisitTracking(local, session2, '2026-12-25', true);
  assert.deepEqual(third, {
    shouldRecordVisit: true,
    isNewUniqueVisitor: false,
    isNewDailyUnique: false,
    shouldRecordSignedIn: true,
  });

  // Next day: counts visit and daily unique, not all-time unique
  const session3 = makeMemoryStorage();
  const fourth = claimVisitTracking(local, session3, '2026-12-26', false);
  assert.deepEqual(fourth, {
    shouldRecordVisit: true,
    isNewUniqueVisitor: false,
    isNewDailyUnique: true,
    shouldRecordSignedIn: false,
  });
});

test('claimTitleViewInSession counts each title once per day per session', () => {
  const session = makeMemoryStorage();
  assert.equal(claimTitleViewInSession(session, 'clip-1', '2026-12-25'), true);
  assert.equal(claimTitleViewInSession(session, 'clip-1', '2026-12-25'), false);
  assert.equal(claimTitleViewInSession(session, 'clip-2', '2026-12-25'), true);
  assert.equal(claimTitleViewInSession(session, 'clip-1', '2026-12-26'), true);
});

test('buildLastNDaysSeries and summarizeAnalyticsPeriods fill missing days cleanly', () => {
  assert.equal(formatShortBrDate('2026-12-25'), '25/12');
  assert.equal(shiftDateKey('2026-12-25', -6), '2026-12-19');

  const records = [
    { date: '2026-12-25', visits: 10, uniqueVisitors: 8, titleViews: 15, signedInVisits: 4, updatedAtMs: 0 },
    { date: '2026-12-23', visits: 5, uniqueVisitors: 4, titleViews: 7, signedInVisits: 1, updatedAtMs: 0 },
    { date: '2026-12-01', visits: 20, uniqueVisitors: 16, titleViews: 30, signedInVisits: 9, updatedAtMs: 0 },
  ];

  const series = buildLastNDaysSeries(records, 5, '2026-12-25');
  assert.equal(series.length, 5);
  assert.equal(series[0].date, '2026-12-21');
  assert.equal(series[0].visits, 0);
  assert.equal(series[4].date, '2026-12-25');
  assert.equal(series[4].visits, 10);

  const summary = summarizeAnalyticsPeriods(records, '2026-12-25');
  assert.equal(summary.todayVisits, 10);
  assert.equal(summary.todayUnique, 8);
  assert.equal(summary.todayTitleViews, 15);
  assert.equal(summary.last7DaysVisits, 15);
  assert.equal(summary.last7DaysUnique, 12);
  assert.equal(summary.last30DaysVisits, 35);
  assert.equal(summary.last30DaysUnique, 28);
});
