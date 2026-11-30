import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import type { AdviceRequest, AdviceResponse } from '../../src/table/advice-service';
import { configForPlayers, DEFAULT_SESSION_CONFIG } from '../../src/table/session';
import { sharedAdviceClient } from '../../src/ui/advice/advice-client';
import { Table } from '../../src/ui/table/Table';
import AdviceWorker from '../../src/ui/advice/advice.worker.ts?worker&inline';

// Test-only review timing page (TASK-9.8 A-2): the app's real Table at #root[data-players] seats, the review
// opening by itself, and the production advice worker recording each request. window.__tlhReviewSpeed comes
// from the instrumentReviewSpeed init script (table-harness-bundle.ts). Never imported by the app.
const root = document.getElementById('root');
const players = Number(root?.dataset.players);
if (!root || !Number.isInteger(players))
  throw new Error('Review speed harness needs #root[data-players]');
const record = window.__tlhReviewSpeed;

/** The production worker, stamping each request's post and reply-receipt times (A-10). */
function createAdviceWorker(): Worker {
  const worker = new AdviceWorker();
  worker.addEventListener('message', (event: MessageEvent<AdviceResponse>) => {
    const pending = record.requests.find((r) => r.id === event.data.id && r.replyAt === null);
    if (pending !== undefined) pending.replyAt = performance.now();
  });
  const post = worker.postMessage.bind(worker);
  worker.postMessage = ((request: AdviceRequest) => {
    record.requests.push({
      id: request.id,
      kind: request.kind,
      postAt: performance.now(),
      replyAt: null,
    });
    post(request);
  }) as Worker['postMessage'];
  return worker;
}

sharedAdviceClient(createAdviceWorker);
createRoot(root).render(
  <StrictMode>
    <main>
      <h1>Review speed</h1>
      <Table
        config={configForPlayers(DEFAULT_SESSION_CONFIG, players)}
        onHandComplete={() =>
          record.hands.push({ players, endAt: performance.now(), paintedAt: null })
        }
      />
    </main>
  </StrictMode>,
);
