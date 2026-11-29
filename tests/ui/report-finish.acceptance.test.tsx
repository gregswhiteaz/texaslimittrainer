import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { SessionReport } from '../../src/table/session-report';
import { ReportScreen } from '../../src/ui/report/ReportScreen';

// TASK-10.12: the report screen shows a sit-and-go's finishing position as its result (REQ-044.1).

const SNG: SessionReport = {
  sessionId: '0123456789abcdef0123456789abcdef',
  startedAt: '2026-11-23T10:00:00.000Z',
  endedAt: '2026-11-23T14:30:00.000Z',
  gameType: 'sit-and-go',
  players: 6,
  stake: { smallBet: 20, bigBet: 40 },
  handsPlayed: 47,
  cash: null,
};

const render = (report: SessionReport): string =>
  renderToString(<ReportScreen report={report} onHome={() => undefined} />).replace(
    /<!-- -->/g,
    '',
  );

describe('Report screen finishing position acceptance', () => {
  it('sit-and-go report screen shows the finishing position as the result', () => {
    for (const [players, finishingPosition, value] of [
      [6, 3, '3rd of 6'],
      [9, 1, '1st of 9'],
    ] as const) {
      const html = render({ ...SNG, players, finishingPosition });
      expect(html.match(/class="report-kpi"/g)).toHaveLength(1);
      expect(html).toContain(
        `<dl class="report-kpis" aria-label="Result"><div class="report-kpi" data-kpi="finish"><dt>Result</dt><dd>${value}</dd></div></dl>`,
      );
      expect(html).not.toContain('BB/100');
      expect(html).not.toContain('Rebuys');
      expect(html).not.toContain('$');
    }
  });
});
