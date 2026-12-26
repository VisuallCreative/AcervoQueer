import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildFireworkBursts,
  buildNewYearConfetti,
  buildNewYearLights,
  parseNewYearPreference,
} from './newYearTheme';

describe('newYearTheme', () => {
  it('generates deterministic confetti and sparkles within safe visual bounds', () => {
    const a = buildNewYearConfetti(30, 20270101);
    const b = buildNewYearConfetti(30, 20270101);
    assert.deepEqual(a, b);
    assert.equal(a.length, 30);

    const kinds = new Set(a.map((p) => p.kind));
    assert.ok(kinds.has('strip'));
    assert.ok(kinds.has('dot'));
    assert.ok(kinds.has('sparkle'));

    for (const item of a) {
      assert.ok(item.leftPct >= 0 && item.leftPct <= 100);
      assert.ok(item.widthPx >= 2.5 && item.widthPx <= 10.5);
      assert.ok(item.heightPx >= 2.5 && item.heightPx <= 12.5);
      assert.ok(item.durationSec >= 9.5 && item.durationSec <= 20);
      assert.ok(item.delaySec <= 0 && item.delaySec >= -20);
      assert.ok(item.opacity >= 0.32 && item.opacity <= 0.85);
      assert.ok(item.driftPx >= -48 && item.driftPx <= 48);
    }
  });

  it('cycles through champagne, ivory, gold, and silver lights', () => {
    const lights = buildNewYearLights(16, 2027);
    assert.equal(lights.length, 16);
    const uniqueColors = new Set(lights.map((l) => l.color));
    assert.equal(uniqueColors.size, 4);
    for (const light of lights) {
      assert.ok(light.durationSec >= 1.9 && light.durationSec <= 3.7);
    }
  });

  it('keeps ambient firework bursts positioned safely near edges', () => {
    const bursts = buildFireworkBursts();
    assert.equal(bursts.length, 4);
    for (const burst of bursts) {
      assert.ok(burst.topPct >= 10 && burst.topPct <= 35);
      assert.ok(burst.leftPct <= 20 || burst.leftPct >= 80);
      assert.ok(burst.sizePx >= 80 && burst.sizePx <= 130);
    }
  });

  it('defaults New Year effects preference to enabled unless explicitly turned off', () => {
    assert.equal(parseNewYearPreference(null), true);
    assert.equal(parseNewYearPreference('1'), true);
    assert.equal(parseNewYearPreference('0'), false);
    assert.equal(parseNewYearPreference('false'), false);
  });
});
