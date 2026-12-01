import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdviceRequest, AdviceResponse } from '../../src/table/advice-service';
import { sharedAdviceClient, type WorkerLike } from '../../src/ui/advice/advice-client';
import { STRATEGY_LOAD_TIMEOUT_MS, loadStrategy } from '../../src/ui/splash/strategy-load';

// Its own file: sharedAdviceClient's module state must not leak into other tests (TASK-2.12 §10).

type Listener = (event: Event) => void;

class FakeWorker {
  readonly posted: AdviceRequest[] = [];
  readonly listeners = new Map<string, Set<Listener>>();
  postMessage(message: AdviceRequest): void {
    this.posted.push(message);
  }
  addEventListener(type: string, listener: Listener): void {
    const set = this.listeners.get(type) ?? new Set<Listener>();
    set.add(listener);
    this.listeners.set(type, set);
  }
  removeEventListener(type: string, listener: Listener): void {
    this.listeners.get(type)?.delete(listener);
  }
  terminated = 0;
  terminate(): void {
    this.terminated++;
  }
  emit(type: string, fields: Record<string, unknown> = {}): void {
    const event = { type, ...fields } as unknown as Event;
    for (const listener of this.listeners.get(type) ?? []) listener(event);
  }
  replyReady(): void {
    const request = this.posted[0];
    const reply: AdviceResponse = { id: request?.id ?? 0, ok: true, value: 'ready' };
    this.emit('message', { data: reply });
  }
}

function fakes(): { readonly all: FakeWorker[]; readonly create: () => WorkerLike } {
  const all: FakeWorker[] = [];
  return {
    all,
    create: () => {
      const fake = new FakeWorker();
      all.push(fake);
      return fake as unknown as WorkerLike;
    },
  };
}

/** Settles `promise` into an inspectable state without leaving a rejection unhandled. */
function track(promise: Promise<void>): { state: 'pending' | 'resolved' | 'rejected' } {
  const tracked: { state: 'pending' | 'resolved' | 'rejected' } = { state: 'pending' };
  promise.then(
    () => (tracked.state = 'resolved'),
    () => (tracked.state = 'rejected'),
  );
  return tracked;
}

afterEach(() => {
  vi.useRealTimers();
});

describe('loadStrategy (TASK-2.12 A-1)', () => {
  it('resolves on ready and rejects when the worker fails', async () => {
    const { all, create } = fakes();

    const loaded = loadStrategy(() => sharedAdviceClient(create));
    expect(all).toHaveLength(1);
    expect(all[0]?.posted).toEqual([{ id: 1, kind: 'ready' }]);
    all[0]?.replyReady();
    await expect(loaded).resolves.toBeUndefined();

    all[0]?.emit('error', { message: 'Injected strategy data failure' });
    const failed = loadStrategy(() => sharedAdviceClient(create));
    expect(all).toHaveLength(2);
    all[1]?.emit('error', { message: 'Injected strategy data failure' });
    await expect(failed).rejects.toThrow('Advice worker failed: Injected strategy data failure');
    expect(all[1]?.terminated).toBe(1);

    sharedAdviceClient(create);
    expect(all).toHaveLength(3);
  });

  it('times out after ten seconds and disposes the client', async () => {
    vi.useFakeTimers();
    const { all, create } = fakes();
    expect(STRATEGY_LOAD_TIMEOUT_MS).toBe(10_000);

    // Whatever client an earlier test left is disposed, so this test starts from its own fake.
    sharedAdviceClient(create).dispose();
    const client = sharedAdviceClient(create);
    const fake = all.at(-1);
    const made = all.length;

    const silent = loadStrategy(() => sharedAdviceClient(create));
    const tracked = track(silent);
    expect(all).toHaveLength(made);
    expect(fake?.posted.at(-1)?.kind).toBe('ready');
    await vi.advanceTimersByTimeAsync(9_999);
    expect(tracked.state).toBe('pending');
    await vi.advanceTimersByTimeAsync(1);
    expect(tracked.state).toBe('rejected');
    await expect(silent).rejects.toThrow('Advice worker not ready after 10000 ms');
    expect(client.failed).toBe(true);
    expect(fake?.terminated).toBe(1);

    const answered = loadStrategy(() => sharedAdviceClient(create));
    expect(all).toHaveLength(made + 1);
    expect(vi.getTimerCount()).toBe(1);
    all.at(-1)?.replyReady();
    await expect(answered).resolves.toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });
});
