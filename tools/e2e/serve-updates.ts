// TASK-13.8: the e2e update server (A-7). Usage: node tools/e2e/serve-updates.ts --root dist-update --ports 4175,4176
// Each port serves <root>/n until `POST /__e2e/deploy?build=n1` on that port; listens on localhost only.
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type * as UpdateServer from './update-server';

// Node runs this file directly, so the import names the .ts file; typecheck sees it through the type import.
const { createUpdateServer } = (await import(
  new URL('./update-server.ts', import.meta.url).href
)) as typeof UpdateServer;

const { values } = parseArgs({
  options: { root: { type: 'string' }, ports: { type: 'string' } },
});
if (values.root === undefined || values.ports === undefined) {
  throw new Error('Usage: node tools/e2e/serve-updates.ts --root <dir> --ports <port>,<port>');
}
const root = resolve(values.root);
for (const port of values.ports.split(',').map(Number)) {
  if (!Number.isInteger(port) || port <= 0)
    throw new Error(`Invalid port in --ports: ${values.ports}`);
  createUpdateServer(root).listen(port, 'localhost', () => {
    console.log(`Update server: http://localhost:${port} (${root})`);
  });
}
