import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { sharedAdviceClient } from '../../src/ui/advice/advice-client';
import { buyIn, resolveSessionConfig, seatSession, type TableState } from '../../src/table/session';
import { Table } from '../../src/ui/table/Table';
import AdviceWorker from '../../src/ui/advice/advice.worker.ts?worker&inline';

// Test-only Realistic page (TASK-3.18 D-6): never imported by the app, built by table-harness-bundle.ts.
// Game Config can choose Realistic (TASK-2.11); the harness still seats each 'realistic' scene directly.

/** A-7: heads-up $4/$8, Ava (seat 1, $4) posts the big blind all-in; only the user can act. */
function headsUpAllIn(): TableState {
  const config = resolveSessionConfig({
    players: 2,
    seats: [
      { seat: 1, name: 'Ava', kind: 'bot', style: 'TAG' },
      { seat: 2, name: 'You', kind: 'user', style: null },
    ],
    userSeat: 2,
    button: 2,
    speed: 'realistic',
  });
  return {
    ...seatSession(config),
    stacks: [
      { seat: 1, stack: 4 },
      { seat: 2, stack: buyIn({ smallBet: 4, bigBet: 8 }) },
    ],
  };
}

sharedAdviceClient(() => new AdviceWorker());
const root = document.getElementById('root');
const scene = root?.dataset.scene;
let table: React.JSX.Element;
if (root && scene === 'six-max') {
  table = <Table config={{ speed: 'realistic' }} autoOpenReview={false} />;
} else if (root && scene === 'heads-up-all-in') {
  table = (
    <Table
      resume={{
        table: headsUpAllIn(),
        sessionId: 'e'.repeat(32),
        startedAt: new Date('2026-11-28T12:00:00Z'),
      }}
    />
  );
} else {
  throw new Error('Realistic harness needs #root with a known data-scene');
}
createRoot(root).render(
  <StrictMode>
    <main>
      <h1>Realistic harness</h1>
      {table}
    </main>
  </StrictMode>,
);
