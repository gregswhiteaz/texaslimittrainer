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
  // e2e/privacy.spec.ts, e2e/update.spec.ts, e2e/launch-speed.spec.ts and e2e/pages-base.spec.ts allow them. e2e/install.spec.ts launches
  // its own Chromium profiles for the install check.
  use: { baseURL: 'http://localhost:4173', viewport, serviceWorkers: 'block' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport } },
    { name: 'webkit', use: { ...devices['Desktop Safari'], viewport } },
  ],
  // Two builds (TASK-13.5 D-3). Locked specs start blob: workers and add inline <style>/<script>, which the
  // production CSP blocks (WebKit blocks blob: workers even with bypassCSP), so they run on a CSP-free build
  // at 4173. Only e2e/privacy.spec.ts, e2e/launch-speed.spec.ts and e2e/install.spec.ts use 4174, the real
  // production build with the CSP.
  // TASK-13.12 D-3: the CSP-free build lives only in the test-only dist-e2e. 4174 also copies its CSP build to
  // dist, so the folder `npm run preview` serves always holds the production build.
  webServer: [
    {
      command:
        'npm run build -- --outDir dist-e2e --emptyOutDir && npm run preview -- --outDir dist-e2e --port 4173 --strictPort',
      env: { TLH_E2E_NO_CSP: '1' },
      url: 'http://localhost:4173',
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command:
        'npm run build -- --outDir dist-csp --emptyOutDir && rm -rf dist && cp -R dist-csp dist && npm run preview -- --outDir dist-csp --port 4174 --strictPort',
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
    // TASK-13.18 D-4: the GitHub Pages build (production CSP) served under /texaslimittrainer/, kept out of dist.
    {
      command:
        'npm run build:pages -- --outDir dist-pages --emptyOutDir && npm run preview -- --outDir dist-pages --base /texaslimittrainer/ --port 4177 --strictPort',
      url: 'http://localhost:4177/texaslimittrainer/',
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
