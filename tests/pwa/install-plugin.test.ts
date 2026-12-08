import { fileURLToPath } from 'node:url';
import type { HtmlTagDescriptor, ResolvedConfig } from 'vite';
import { describe, expect, it } from 'vitest';
import {
  appManifest,
  installHeadTags,
  installPlugin,
  MANIFEST_PATH,
} from '../../tools/pwa/install-plugin';

const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const PAGES = '/texaslimittrainer/';

/** Runs the plugin with a fake resolved config; returns its head tags and the emitted manifest. */
function runPlugin(base: string): { tags: HtmlTagDescriptor[]; manifest: unknown } {
  const plugin = installPlugin();
  const emitted = new Map<string, string | Uint8Array>();
  const context = {
    emitFile: (file: { fileName: string; source: string | Uint8Array }) => {
      emitted.set(file.fileName, file.source);
      return file.fileName;
    },
  };
  (plugin.configResolved as (config: ResolvedConfig) => void)({
    root: REPO_ROOT,
    base,
  } as ResolvedConfig);
  const tags = (plugin.transformIndexHtml as () => HtmlTagDescriptor[])();
  (plugin.generateBundle as unknown as (this: typeof context) => void).call(context);
  return { tags, manifest: JSON.parse(String(emitted.get(MANIFEST_PATH))) };
}

const hrefs = (tags: HtmlTagDescriptor[]) =>
  tags.filter((tag) => tag.tag === 'link').map((tag) => tag.attrs?.href);

const themeColor = {
  tag: 'meta',
  attrs: { name: 'theme-color', content: '#0e0f12' },
  injectTo: 'head',
};

describe('install plugin base path (TASK-13.18)', () => {
  it('the install plugin prefixes the manifest and head links with the resolved base', () => {
    const manifest = appManifest(PAGES);
    expect([manifest.id, manifest.start_url, manifest.scope]).toEqual([PAGES, PAGES, PAGES]);
    expect(manifest.icons.map((icon) => icon.src)).toEqual([
      '/texaslimittrainer/icons/icon-192.png',
      '/texaslimittrainer/icons/icon-512.png',
      '/texaslimittrainer/icons/icon-maskable-512.png',
    ]);

    const tags = installHeadTags(PAGES);
    expect(hrefs(tags)).toEqual([
      '/texaslimittrainer/manifest.webmanifest',
      '/texaslimittrainer/icons/icon-192.png',
      '/texaslimittrainer/icons/apple-touch-icon-180.png',
    ]);
    expect(tags).toContainEqual(themeColor);

    const run = runPlugin(PAGES);
    expect(run.tags).toEqual(installHeadTags(PAGES));
    expect(run.manifest).toEqual(appManifest(PAGES));
  });

  it('without a base the manifest and head links stay at /', () => {
    const rootManifest = {
      id: '/',
      name: 'TLH Trainer',
      short_name: 'TLH Trainer',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      background_color: '#0e0f12',
      theme_color: '#0e0f12',
      icons: [
        { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        {
          src: '/icons/icon-maskable-512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    };
    expect(appManifest()).toEqual(rootManifest);
    expect(Object.keys(appManifest())).toEqual(Object.keys(rootManifest));
    expect(hrefs(installHeadTags())).toEqual([
      '/manifest.webmanifest',
      '/icons/icon-192.png',
      '/icons/apple-touch-icon-180.png',
    ]);
    expect(installHeadTags()).toContainEqual(themeColor);

    const run = runPlugin('/');
    expect(run.tags).toEqual(installHeadTags());
    expect(run.manifest).toEqual(rootManifest);
  });
});
