import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { configForPlayers, DEFAULT_SESSION_CONFIG } from '../../src/table/session';
import { sharedAdviceClient } from '../../src/ui/advice/advice-client';
import { Table } from '../../src/ui/table/Table';
import AdviceWorker from '../../src/ui/advice/advice.worker.ts?worker&inline';

// Test-only hint timing page (TASK-8.3 A-2): the app's real Table at #root[data-players] seats, with the
// production advice worker. Never imported by the app; built by table-harness-bundle.ts.
const root = document.getElementById('root');
const players = Number(root?.dataset.players);
if (!root || !Number.isInteger(players))
  throw new Error('Hint speed harness needs #root[data-players]');

sharedAdviceClient(() => new AdviceWorker());
createRoot(root).render(
  <StrictMode>
    <main>
      <h1>Hint speed</h1>
      <Table config={configForPlayers(DEFAULT_SESSION_CONFIG, players)} autoOpenReview={false} />
    </main>
  </StrictMode>,
);
