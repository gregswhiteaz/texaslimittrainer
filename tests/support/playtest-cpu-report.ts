import { writeSync } from 'node:fs';

// Preload (--import) for the REQ-117.3 runtime comparison: prints the process's CPU time (user + system) on exit.
// writeSync, because process.stderr to a pipe is asynchronous on macOS and could be lost at exit.
process.on('exit', () => {
  const { user, system } = process.cpuUsage();
  writeSync(2, `TLH playtest CPU ms: ${(user + system) / 1000}\n`);
});
