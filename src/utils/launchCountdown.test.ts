import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  formatLaunchSchedule,
  formatLaunchShort,
  getCountdownParts,
  padTwo,
  SITE_LAUNCH_ISO,
  SITE_LAUNCH_MS,
} from './launchCountdown';

describe('launchCountdown', () => {
  it('configures launch at 21/12/2026 13:00 BRT (-03:00)', () => {
    assert.equal(SITE_LAUNCH_ISO, '2026-12-21T13:00:00-03:00');
    assert.equal(SITE_LAUNCH_MS, Date.parse('2026-12-21T16:00:00Z'));
  });

  it('computes exact hours, minutes, and seconds before launch', () => {
    const now = Date.parse('2026-12-21T00:09:40-03:00');
    const parts = getCountdownParts(now, SITE_LAUNCH_MS);
    assert.equal(parts.isLaunched, false);
    assert.equal(parts.days, 0);
    assert.equal(parts.hours, 12);
    assert.equal(parts.minutes, 50);
    assert.equal(parts.seconds, 20);
  });

  it('computes days when more than 24 hours remain', () => {
    const target = Date.parse('2026-12-22T13:00:00-03:00');
    const now = Date.parse('2026-12-21T11:30:15-03:00');
    const parts = getCountdownParts(now, target);
    assert.equal(parts.isLaunched, false);
    assert.equal(parts.days, 1);
    assert.equal(parts.hours, 1);
    assert.equal(parts.minutes, 29);
    assert.equal(parts.seconds, 45);
  });

  it('marks site as launched at exact target or after target', () => {
    assert.equal(getCountdownParts(SITE_LAUNCH_MS, SITE_LAUNCH_MS).isLaunched, true);
    assert.equal(getCountdownParts(SITE_LAUNCH_MS + 5000, SITE_LAUNCH_MS).isLaunched, true);
    assert.deepEqual(getCountdownParts(SITE_LAUNCH_MS + 5000, SITE_LAUNCH_MS), {
      remainingMs: 0,
      isLaunched: true,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    });
  });

  it('pads single-digit values with leading zero', () => {
    assert.equal(padTwo(0), '00');
    assert.equal(padTwo(7), '07');
    assert.equal(padTwo(12), '12');
    assert.equal(padTwo(-3), '00');
  });

  it('formats launch date cleanly in pt-BR Brasília time', () => {
    const schedule = formatLaunchSchedule(SITE_LAUNCH_MS);
    assert.match(schedule, /21.*dezembro.*13h00/i);
    assert.equal(formatLaunchShort(SITE_LAUNCH_MS), '21/12 às 13h00');
  });
});
