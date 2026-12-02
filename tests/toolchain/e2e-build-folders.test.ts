import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import config from '../../playwright.config';
import { REPO_ROOT } from '../support/sandbox';

interface WebServer {
  command: string;
  env?: Record<string, string>;
}

// TASK-13.12 AC#9: the CSP-free e2e build never occupies dist, the folder `npm run preview` serves.
describe('e2e build folders', () => {
  it('only the CSP build is written to dist and the CSP-free build stays in dist-e2e', () => {
    const servers = config.webServer as WebServer[];
    const noCsp = servers.filter((server) => server.env?.TLH_E2E_NO_CSP === '1');
    expect(noCsp).toHaveLength(1);
    for (const server of noCsp) {
      expect(server.command).toContain('npm run build -- --outDir dist-e2e');
      expect(server.command).toContain('npm run preview -- --outDir dist-e2e');
    }

    for (const server of servers) {
      const builds = server.command.split('&&').filter((step) => step.includes('npm run build'));
      const unpinned = builds.some((step) => !step.includes('--outDir'));
      if (unpinned) expect(server.env?.TLH_E2E_NO_CSP, server.command).toBeUndefined();
    }

    const writesDist = servers.filter((server) => /cp -R dist-csp dist(\s|$)/.test(server.command));
    expect(writesDist).toHaveLength(1);
    expect(writesDist[0]?.env?.TLH_E2E_NO_CSP).toBeUndefined();
    expect(writesDist[0]?.command).toContain('npm run build -- --outDir dist-csp');
    expect(writesDist[0]?.command).not.toContain('TLH_E2E_NO_CSP');

    const lines = (file: string) =>
      readFileSync(join(REPO_ROOT, file), 'utf8')
        .split('\n')
        .map((line) => line.trim());
    expect(lines('.gitignore')).toContain('dist-e2e/');
    expect(lines('.prettierignore')).toContain('dist-e2e');
    expect(lines('eslint.config.js')).toContain("'dist-e2e',");
  });
});
