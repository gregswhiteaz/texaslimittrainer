import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import pkg from './package.json' with { type: 'json' };
import { WeightedSequencer } from './tools/ci/sweep-shards.js';
import { cspPlugin } from './tools/privacy/csp-plugin.js';
import { precachePlugin } from './tools/pwa/precache-plugin.js';

export default defineConfig({
  // TLH_E2E_NO_CSP=1 exists only for the CSP-free e2e server on port 4173 (TASK-13.5 D-3); never ship it.
  // cspPlugin edits index.html before precachePlugin hashes the written files (D-5).
  plugins: [react(), cspPlugin({ enabled: process.env.TLH_E2E_NO_CSP !== '1' }), precachePlugin()],
  // Only the version string is inlined, never the rest of package.json (TASK-12.1 A-4).
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
    environment: 'node',
    reporters: ['verbose'],
    sequence: { sequencer: WeightedSequencer },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/main.tsx'],
      reporter: ['text'],
      thresholds: {
        lines: 70,
        'src/{engine,bots,advice,stats,playtest,table}/**': { lines: 90 },
      },
    },
  },
});
