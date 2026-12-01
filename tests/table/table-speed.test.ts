import { describe, expect, it } from 'vitest';
import {
  botActionDelayMs,
  nextStep,
  seatSession,
  withSpeed,
  type TableState,
} from '../../src/table/session';
import { handWrite, restoreSession } from '../../src/table/session-record';
import { FLOP_BET, SHOWDOWN } from '../support/table-scenarios';

const META = {
  sessionId: '0123456789abcdef0123456789abcdef',
  startedAt: new Date('2026-11-29T10:00:00Z'),
  completedAt: new Date('2026-11-29T10:05:00Z'),
};

describe('withSpeed', () => {
  it('withSpeed replaces only the speed and keeps the hand', () => {
    const t = seatSession();
    expect(t.config.speed).toBe('rapid');
    const changed = withSpeed(t, 'realistic');
    expect(changed.config).toEqual({ ...t.config, speed: 'realistic' });
    for (const key of Object.keys(t) as (keyof TableState)[]) {
      if (key !== 'config') expect(changed[key]).toBe(t[key]);
    }
    expect(Object.keys(changed)).toEqual(Object.keys(t));
    expect(withSpeed(t, 'rapid')).toBe(t);
    expect(withSpeed(changed, 'realistic')).toBe(changed);

    const midHand = withSpeed(FLOP_BET, 'realistic');
    expect(midHand.hand).toBe(FLOP_BET.hand);
    expect(nextStep(midHand)).toBe(nextStep(FLOP_BET));
    expect(botActionDelayMs(changed.config.speed, () => 0)).toBe(800);
  });

  it('the session written after the hand holds the changed speed', () => {
    expect(SHOWDOWN.config.speed).toBe('rapid');
    const toRealistic = handWrite(withSpeed(SHOWDOWN, 'realistic'), META).session;
    expect(toRealistic.config.speed).toBe('realistic');
    expect(restoreSession(toRealistic).config.speed).toBe('realistic');

    const realistic = withSpeed(SHOWDOWN, 'realistic');
    const toRapid = handWrite(withSpeed(realistic, 'rapid'), META).session;
    expect(toRapid.config.speed).toBe('rapid');
    expect(restoreSession(toRapid).config.speed).toBe('rapid');
  });
});
