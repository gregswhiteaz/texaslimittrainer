import { describe, expect, it } from 'vitest';
import { handleAdviceRequest, type AdviceRequest } from '../../src/table/advice-service';

describe('advice ready request (TASK-2.12 D-2)', () => {
  it('ready request is answered ready', () => {
    expect(handleAdviceRequest({ id: 7, kind: 'ready' })).toEqual({
      id: 7,
      ok: true,
      value: 'ready',
    });
    const unknown = handleAdviceRequest({ id: 8, kind: 'nope' } as unknown as AdviceRequest);
    expect(unknown).toMatchObject({ id: 8, ok: false, error: { name: 'RangeError' } });
  });
});
