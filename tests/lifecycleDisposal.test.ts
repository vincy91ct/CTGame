import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Sfx } from '../src/game/Audio';
import { GamepadManager } from '../src/game/GamepadManager';

describe('Lifecycle disposal regression guards', () => {
  it('Sfx.dispose() is idempotent and safe in headless environment', () => {
    const sfx = new Sfx();
    assert.doesNotThrow(() => {
      sfx.dispose();
      sfx.dispose();
    });
  });

  it('GamepadManager.dispose() is idempotent and safe in headless environment', () => {
    const gm = new GamepadManager();
    assert.doesNotThrow(() => {
      gm.dispose();
      gm.dispose();
    });
  });
});
