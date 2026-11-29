import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { scheduleBotAction } from '../../src/table/bot-pace';

/** A decision that resolves (or rejects with `error`) `latency` ms after it starts. */
function after(latency: number, error?: Error): () => Promise<string> {
  return () =>
    new Promise((resolve, reject) =>
      setTimeout(() => (error === undefined ? resolve('call') : reject(error)), latency),
    );
}

describe('scheduleBotAction', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('scheduleBotAction applies at the later of the delay and the decision', async () => {
    // Delay 1000, decision at 200: applied at exactly 1000.
    let apply = vi.fn();
    let fail = vi.fn();
    scheduleBotAction({ delayMs: 1000, decide: after(200), apply, fail });
    await vi.advanceTimersByTimeAsync(999);
    expect(apply).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(apply).toHaveBeenCalledExactlyOnceWith('call');
    expect(fail).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);

    // Delay 1000, decision at 1300: applied at the decision.
    apply = vi.fn();
    scheduleBotAction({ delayMs: 1000, decide: after(1300), apply, fail });
    await vi.advanceTimersByTimeAsync(1299);
    expect(apply).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(apply).toHaveBeenCalledExactlyOnceWith('call');

    // Delay 0 (Rapid): one 0 ms timer, applied in the decision's continuation.
    apply = vi.fn();
    let decide = vi.fn(() => Promise.resolve('check'));
    scheduleBotAction({ delayMs: 0, decide, apply, fail });
    expect(vi.getTimerCount()).toBe(1);
    expect(decide).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(0);
    expect(decide).toHaveBeenCalledOnce();
    expect(apply).toHaveBeenCalledExactlyOnceWith('check');
    expect(vi.getTimerCount()).toBe(0);

    // The decision starts on the next macrotask, during the delay.
    decide = vi.fn(() => Promise.resolve('check'));
    const cancelStarted = scheduleBotAction({ delayMs: 2000, decide, apply: vi.fn(), fail });
    expect(vi.getTimerCount()).toBe(2);
    await vi.advanceTimersByTimeAsync(0);
    expect(decide).toHaveBeenCalledOnce();
    cancelStarted();

    // A rejected decision fails at once, without waiting for the delay.
    apply = vi.fn();
    const error = new Error('worker down');
    scheduleBotAction({ delayMs: 2000, decide: after(50, error), apply, fail });
    await vi.advanceTimersByTimeAsync(49);
    expect(fail).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(fail).toHaveBeenCalledExactlyOnceWith(error);
    await vi.advanceTimersByTimeAsync(3000);
    expect(apply).not.toHaveBeenCalled();
    expect(fail).toHaveBeenCalledOnce();

    // A decision that throws synchronously fails too.
    fail = vi.fn();
    const thrown = new Error('no worker');
    scheduleBotAction({
      delayMs: 1000,
      decide: () => {
        throw thrown;
      },
      apply,
      fail,
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(fail).toHaveBeenCalledExactlyOnceWith(thrown);
    await vi.advanceTimersByTimeAsync(1000);
    expect(apply).not.toHaveBeenCalled();

    // Cancelled before the gate: nothing is ever called and no timer is left.
    fail = vi.fn();
    decide = vi.fn(() => Promise.resolve('check'));
    const early = scheduleBotAction({ delayMs: 1000, decide, apply, fail });
    early();
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(2000);
    expect(decide).not.toHaveBeenCalled();

    // Cancelled after the decision but before the gate.
    const late = scheduleBotAction({ delayMs: 1000, decide: after(200), apply, fail });
    await vi.advanceTimersByTimeAsync(500);
    late();
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(2000);

    // Cancelled while a rejection is in flight: fail is not called.
    const rejecting = scheduleBotAction({ delayMs: 1000, decide: after(200, error), apply, fail });
    await vi.advanceTimersByTimeAsync(0);
    rejecting();
    await vi.advanceTimersByTimeAsync(2000);
    expect(apply).not.toHaveBeenCalled();
    expect(fail).not.toHaveBeenCalled();
  });
});
