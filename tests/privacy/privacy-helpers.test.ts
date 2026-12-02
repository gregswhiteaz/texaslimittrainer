import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONTENT_SECURITY_POLICY, cspPlugin, injectCsp } from '../../tools/privacy/csp-plugin';
import { isPersonalDataText, personalDataKeys, words } from '../../tools/privacy/personal-data';
import { REPO_ROOT } from '../support/sandbox';

const CSP_LINE = `    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; worker-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'" />`;
const ANCHOR_ERROR =
  'index.html must contain exactly one <meta charset="UTF-8" /> to anchor the Content-Security-Policy';

type IndexHtmlHook = (html: string) => string;

function transform(enabled: boolean, html: string): string {
  const hook = cspPlugin({ enabled }).transformIndexHtml as IndexHtmlHook;
  return hook(html);
}

// TASK-13.5 SPEC-08: the CSP plugin's pure helpers.
describe('csp plugin', () => {
  const source = readFileSync(join(REPO_ROOT, 'index.html'), 'utf8');

  it('injectCsp adds the literal CSP meta line directly after the charset meta and changes nothing else', () => {
    const lines = injectCsp(source).split('\n');
    const charset = lines.indexOf('    <meta charset="UTF-8" />');
    expect(charset).toBeGreaterThanOrEqual(0);
    expect(lines[charset + 1]).toBe(CSP_LINE);
    expect(lines.filter((_, index) => index !== charset + 1)).toEqual(source.split('\n'));
  });

  it('injectCsp throws without exactly one charset meta', () => {
    expect(() => injectCsp('<html><head></head></html>')).toThrow(ANCHOR_ERROR);
    expect(() =>
      injectCsp('<head><meta charset="UTF-8" /><meta charset="UTF-8" /></head>'),
    ).toThrow(ANCHOR_ERROR);
  });

  it('the plugin applies to builds only and injects only when enabled', () => {
    expect(cspPlugin({ enabled: true }).apply).toBe('build');
    expect(cspPlugin({ enabled: true }).name).toBe('tlh-csp');
    expect(transform(true, source)).toBe(injectCsp(source));
    expect(transform(false, source)).toBe(source);
  });

  it('the policy needs no attribute escaping', () => {
    expect(CONTENT_SECURITY_POLICY).not.toContain('"');
  });
});

// TASK-13.5 SPEC-09: the personal-data matcher and key walker.
describe('personal-data helpers', () => {
  it('words splits camelCase, kebab-case and other non-letters', () => {
    expect(words('botName')).toEqual(['bot', 'name']);
    expect(words('default-speed')).toEqual(['default', 'speed']);
    expect(words('scrollbar')).toEqual(['scrollbar']);
    expect(words('HTMLInput2 x')).toEqual(['html', 'input', 'x']);
  });

  it('isPersonalDataText matches whole personal-data words only', () => {
    for (const text of ['Email', 'userName', 'Phone number', 'postcode']) {
      expect(isPersonalDataText(text), text).toBe(true);
    }
    for (const text of ['Style for ', 'stopTracking', 'scrollbar', 'default-speed']) {
      expect(isPersonalDataText(text), text).toBe(false);
    }
  });

  it('personalDataKeys lists unique sorted key paths with array indices collapsed', () => {
    expect(
      personalDataKeys({
        seats: [{ name: 'You' }, { name: 'Ava' }],
        email: 'x',
        n: { city: 'y' },
      }),
    ).toEqual(['email', 'n.city', 'seats[].name']);
    expect(personalDataKeys([{ phone: 1 }], 'rows')).toEqual(['rows[].phone']);
    expect(personalDataKeys('name')).toEqual([]);
  });
});
