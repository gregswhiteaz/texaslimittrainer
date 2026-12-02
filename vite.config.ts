import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import pkg from './package.json' with { type: 'json' };
import { WeightedSequencer } from './tools/ci/sweep-shards.js';
import { cspPlugin } from './tools/privacy/csp-plugin.js';
import { installPlugin } from './tools/pwa/install-plugin.js';
import { precachePlugin } from './tools/pwa/precache-plugin.js';

export default defineConfig({
  // TLH_E2E_NO_CSP=1 exists only for the CSP-free e2e server on port 4173 (TASK-13.5 D-3); never ship it.
  // cspPlugin edits index.html before precachePlugin hashes the written files (D-5).
  // installPlugin emits the manifest and icons, so precachePlugin lists them too (TASK-13.12).
  plugins: [
    react(),
    cspPlugin({ enabled: process.env.TLH_E2E_NO_CSP !== '1' }),
    installPlugin(),
    precachePlugin(),
  ],
  // The port the user serves and installs the app from; e2e servers pass their own (TASK-13.12 D-6).
  preview: { port: 4180, strictPort: true },
  // Only the version string is inlined, never the rest of package.json (TASK-12.1 A-4).
  // TLH_E2E_APP_VERSION exists only for the e2e update server's builds N and N+1 (TASK-13.8 A-8); never ship it.
  define: { __APP_VERSION__: JSON.stringify(process.env.TLH_E2E_APP_VERSION || pkg.version) },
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
