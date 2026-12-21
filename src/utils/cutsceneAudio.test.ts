import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CutsceneAct } from './launchCutscene';
import { getCutsceneActAudioPlan, resolveCutsceneAudioStatus } from './cutsceneAudio';

const ALL_ACTS: CutsceneAct[] = ['awakening', 'brand', 'manifesto', 'welcome'];

describe('cutsceneAudio', () => {
  it('defines valid musical cues with positive frequencies and durations for all 4 acts', () => {
    for (const act of ALL_ACTS) {
      const plan = getCutsceneActAudioPlan(act);
      assert.ok(plan.filterHz >= 500 && plan.filterHz <= 12000, `${act} filterHz out of range`);
      assert.ok(plan.padChords.length >= 2, `${act} should have pad chord tones`);
      assert.ok(plan.sparkleNotes.length >= 2, `${act} should have sparkle chime tones`);

      for (const cue of [...plan.padChords, ...plan.sparkleNotes]) {
        assert.ok(Number.isFinite(cue.freq) && cue.freq > 20 && cue.freq < 8000);
        assert.ok(Number.isFinite(cue.delaySec) && cue.delaySec >= 0);
        assert.ok(Number.isFinite(cue.durationSec) && cue.durationSec > 0);
        assert.ok(Number.isFinite(cue.gain) && cue.gain > 0 && cue.gain <= 0.3);
      }

      if (plan.hasBoom) {
        assert.ok(plan.boomFromHz && plan.boomToHz && plan.boomFromHz > plan.boomToHz);
      }
      if (plan.hasWhoosh) {
        assert.ok(
          plan.whooshFromHz &&
            plan.whooshToHz &&
            plan.whooshDurationSec &&
            plan.whooshDurationSec > 0
        );
      }
    }
  });

  it('opens the filter progressively brighter across the 4 acts toward the finale', () => {
    const hz = ALL_ACTS.map((act) => getCutsceneActAudioPlan(act).filterHz);
    assert.ok(hz[0] < hz[1] && hz[1] < hz[2] && hz[2] < hz[3], `Expected rising filter: ${hz}`);
  });

  it('resolves audio status accurately for unsupported, muted, blocked, and running states', () => {
    assert.equal(
      resolveCutsceneAudioStatus({ supported: false, muted: false, contextState: 'none' }),
      'unsupported'
    );
    assert.equal(
      resolveCutsceneAudioStatus({ supported: true, muted: true, contextState: 'running' }),
      'muted'
    );
    assert.equal(
      resolveCutsceneAudioStatus({ supported: true, muted: false, contextState: 'suspended' }),
      'blocked'
    );
    assert.equal(
      resolveCutsceneAudioStatus({ supported: true, muted: false, contextState: 'running' }),
      'active'
    );
  });
});
