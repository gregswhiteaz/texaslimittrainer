import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { HtmlTagDescriptor, Plugin } from 'vite';
import { decodeLogo, generateIcons, ICONS } from './app-icons.js';

/** The only image the icons are made from (TASK-13.12 A-1, AC#8). */
export const LOGO_PATH = 'src/assets/tlh-logo.jpg';
export const MANIFEST_PATH = 'manifest.webmanifest';

const THEME_COLOR = '#0e0f12';

/** The web app manifest; the app is served at `/` on localhost (decision-10). */
export function appManifest() {
  return {
    id: '/',
    name: 'TLH Trainer',
    short_name: 'TLH Trainer',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: THEME_COLOR,
    theme_color: THEME_COLOR,
    icons: ICONS.filter((icon) => icon.purpose !== 'apple').map((icon) => ({
      src: `/${icon.file}`,
      sizes: `${icon.size}x${icon.size}`,
      type: 'image/png',
      purpose: icon.purpose,
    })),
  };
}

/** Appended to the end of `<head>`, after the CSP meta (D-2). */
export const INSTALL_HEAD_TAGS: HtmlTagDescriptor[] = [
  { tag: 'link', attrs: { rel: 'manifest', href: `/${MANIFEST_PATH}` }, injectTo: 'head' },
  {
    tag: 'link',
    attrs: { rel: 'apple-touch-icon', href: '/icons/apple-touch-icon-180.png' },
    injectTo: 'head',
  },
  { tag: 'meta', attrs: { name: 'theme-color', content: THEME_COLOR }, injectTo: 'head' },
];

/** Emits the manifest and the icons generated from the logo, and links them from index.html (build only, A-6). */
export function installPlugin(): Plugin {
  let root = '';
  return {
    name: 'tlh-install',
    apply: 'build',
    configResolved(config) {
      root = config.root;
    },
    transformIndexHtml: () => INSTALL_HEAD_TAGS,
    generateBundle() {
      const logo = decodeLogo(readFileSync(resolve(root, LOGO_PATH)), LOGO_PATH);
      for (const { file, bytes } of generateIcons(logo)) {
        this.emitFile({ type: 'asset', fileName: file, source: bytes });
      }
      this.emitFile({
        type: 'asset',
        fileName: MANIFEST_PATH,
        source: `${JSON.stringify(appManifest(), null, 2)}\n`,
      });
    },
  };
}
