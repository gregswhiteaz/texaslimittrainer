import { describe, expect, it } from 'vitest';
import { DEFAULT_SESSION_CONFIG, SPEEDS } from '../../src/table/session';
import { DEFAULT_SETTINGS, gameConfigDefaults } from '../../src/table/settings';

// TASK-2.11 (SPEC-06): Game Config opens at the Settings default speed.

describe('gameConfigDefaults', () => {
  it('game config defaults use the settings default speed', () => {
    const before = structuredClone(DEFAULT_SESSION_CONFIG);
    for (const speed of SPEEDS) {
      const config = gameConfigDefaults({ ...DEFAULT_SETTINGS, defaultSpeed: speed });
      expect(config).toEqual({ ...DEFAULT_SESSION_CONFIG, speed });
      expect(config).not.toBe(DEFAULT_SESSION_CONFIG);
    }
    expect(gameConfigDefaults(DEFAULT_SETTINGS).speed).toBe('rapid');
    expect(DEFAULT_SESSION_CONFIG).toEqual(before);
  });
});
