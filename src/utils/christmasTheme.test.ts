import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildFairyLights,
  buildSnowflakes,
  parseSnowPreference,
} from './christmasTheme';

describe('christmasTheme', () => {
  it('generates deterministic snowflakes within safe visual bounds', () => {
    const a = buildSnowflakes(24, 999);
    const b = buildSnowflakes(24, 999);
    assert.deepEqual(a, b);
    assert.equal(a.length, 24);

    for (const flake of a) {
      assert.ok(flake.leftPct >= 0 && flake.leftPct <= 100);
      assert.ok(flake.sizePx >= 2 && flake.sizePx <= 6.5);
      assert.ok(flake.durationSec >= 9 && flake.durationSec <= 20);
      assert.ok(flake.delaySec <= 0 && flake.delaySec >= -20);
      assert.ok(flake.opacity >= 0.28 && flake.opacity <= 0.8);
      assert.ok(flake.driftPx >= -44 && flake.driftPx <= 44);
    }
  });

  it('cycles through festive fairy-light colors with twinkle timing', () => {
    const lights = buildFairyLights(12, 42);
    assert.equal(lights.length, 12);
    const uniqueColors = new Set(lights.map((l) => l.color));
    assert.equal(uniqueColors.size, 4);
    for (const light of lights) {
      assert.ok(light.durationSec >= 2.1 && light.durationSec <= 3.7);
    }
  });

  it('defaults snow preference to enabled unless explicitly turned off', () => {
    assert.equal(parseSnowPreference(null), true);
    assert.equal(parseSnowPreference('1'), true);
    assert.equal(parseSnowPreference('0'), false);
    assert.equal(parseSnowPreference('false'), false);
  });
});
