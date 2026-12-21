import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CUTSCENE_DURATION_MS,
  CUTSCENE_STORAGE_KEY,
  CUTSCENE_THRESHOLDS,
  CUTSCENE_VERSION,
  getCutsceneAct,
  getCutsceneProgress,
  shouldPlayCutsceneOnLaunch,
} from './launchCutscene';

describe('launchCutscene', () => {
  it('progresses through all 4 acts in exact order', () => {
    assert.equal(getCutsceneAct(0), 'awakening');
    assert.equal(getCutsceneAct(CUTSCENE_THRESHOLDS.brandStartMs - 1), 'awakening');
    assert.equal(getCutsceneAct(CUTSCENE_THRESHOLDS.brandStartMs), 'brand');
    assert.equal(getCutsceneAct(CUTSCENE_THRESHOLDS.manifestoStartMs), 'manifesto');
    assert.equal(getCutsceneAct(CUTSCENE_THRESHOLDS.welcomeStartMs), 'welcome');
    assert.equal(getCutsceneAct(CUTSCENE_DURATION_MS + 500), 'welcome');
  });

  it('clamps progress percentage strictly between 0 and 100', () => {
    assert.equal(getCutsceneProgress(-500), 0);
    assert.equal(getCutsceneProgress(0), 0);
    assert.equal(getCutsceneProgress(CUTSCENE_DURATION_MS / 2), 50);
    assert.equal(getCutsceneProgress(CUTSCENE_DURATION_MS * 2), 100);
  });

  it('plays on first visit after launch and immediately when countdown ends live', () => {
    assert.equal(
      shouldPlayCutsceneOnLaunch({ isLaunched: false, isLegalPath: false, hasSeen: false }),
      false
    );
    assert.equal(
      shouldPlayCutsceneOnLaunch({ isLaunched: true, isLegalPath: true, hasSeen: false }),
      false
    );
    assert.equal(
      shouldPlayCutsceneOnLaunch({ isLaunched: true, isLegalPath: false, hasSeen: false }),
      true
    );
    assert.equal(
      shouldPlayCutsceneOnLaunch({ isLaunched: true, isLegalPath: false, hasSeen: true }),
      false
    );
    assert.equal(
      shouldPlayCutsceneOnLaunch({
        isLaunched: true,
        isLegalPath: false,
        hasSeen: true,
        justUnlockedLive: true,
      }),
      true
    );
  });

  it('uses v2 storage key so everyone who saw v1 rewatches the cutscene', () => {
    assert.ok(CUTSCENE_VERSION >= 2);
    assert.equal(CUTSCENE_STORAGE_KEY, `acervo_queer_launch_cutscene_v${CUTSCENE_VERSION}`);
    assert.notEqual(CUTSCENE_STORAGE_KEY, 'acervo_queer_launch_cutscene_v1');
  });
});
