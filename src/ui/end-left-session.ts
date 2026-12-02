import type { SessionEnder, SessionReport } from '../table/session-report';

export type EndOutcome =
  | { readonly kind: 'report'; readonly report: SessionReport }
  | { readonly kind: 'home' } // 0 completed hands: the session was deleted
  | { readonly kind: 'failed' }; // nothing changed; already logged

/** One end attempt of a left session (TASK-13.15 D-3). Never rejects. */
export async function endLeftSession(
  ender: Pick<SessionEnder, 'endSession' | 'getReport'>,
  sessionId: string,
  endedAt: Date,
): Promise<EndOutcome> {
  const failed = (error: unknown): EndOutcome => {
    console.error('Session could not be ended', error);
    return { kind: 'failed' };
  };
  let report: SessionReport | null;
  try {
    report = await ender.endSession(sessionId, endedAt);
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'ConstraintError')) return failed(error);
    // Another tab's Home, or an earlier attempt whose commit went unreported, ended it first (TASK-5.12 A-3).
    try {
      const stored = await ender.getReport(sessionId);
      return stored === null ? failed(error) : { kind: 'report', report: stored };
    } catch (readError) {
      return failed(readError);
    }
  }
  return report === null ? { kind: 'home' } : { kind: 'report', report };
}
