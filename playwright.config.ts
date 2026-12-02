import { defineConfig, devices } from '@playwright/test';

const viewport = { width: 1280, height: 720 };

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  // Service workers would serve cached builds and bypass page.route; only e2e/offline.spec.ts,
  // e2e/privacy.spec.ts, e2e/update.spec.ts and e2e/launch-speed.spec.ts allow them.
  use: { baseURL: 'http://localhost:4173', viewport, serviceWorkers: 'block' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport } },
    { name: 'webkit', use: { ...devices['Desktop Safari'], viewport } },
  ],
  // Two builds (TASK-13.5 D-3). Locked specs start blob: workers and add inline <style>/<script>, which the
  // production CSP blocks (WebKit blocks blob: workers even with bypassCSP), so they run on a CSP-free build
  // at 4173. Only e2e/privacy.spec.ts and e2e/launch-speed.spec.ts use 4174, the real production build with the
  // CSP.
  webServer: [
    {
      command: 'npm run build && npm run preview -- --port 4173 --strictPort',
      env: { TLH_E2E_NO_CSP: '1' },
      url: 'http://localhost:4173',
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command:
        'npm run build -- --outDir dist-csp --emptyOutDir && npm run preview -- --outDir dist-csp --port 4174 --strictPort',
      url: 'http://localhost:4174',
      reuseExistingServer: false,
      timeout: 120_000,
    },
    // TASK-13.8 D-5: builds N (1.0.0) and N+1 (1.0.1) with the production CSP, served by one test-only server on
    // 4175 (chromium) and 4176 (webkit), each switched from N to N+1 by e2e/update.spec.ts.
    {
      command:
        'TLH_E2E_APP_VERSION=1.0.0 npm run build -- --outDir dist-update/n --emptyOutDir && TLH_E2E_APP_VERSION=1.0.1 npm run build -- --outDir dist-update/n1 --emptyOutDir && node tools/e2e/serve-updates.ts --root dist-update --ports 4175,4176',
      url: 'http://localhost:4175',
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
