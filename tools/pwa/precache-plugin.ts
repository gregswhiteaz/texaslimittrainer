import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, posix, relative, resolve, sep } from 'node:path';
import type { Plugin } from 'vite';

const FILES_MARKER = '/* @precache-files */ []';
const VERSION_MARKER = "/* @precache-version */ ''";
const SERVICE_WORKER = 'sw.js';
const TEMPLATE = 'src/pwa/service-worker.js';

/** Every regular file under `outDir` as sorted POSIX paths relative to it, without the root `sw.js`. */
export function listOutputFiles(outDir: string): string[] {
  return readdirSync(outDir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(outDir, join(entry.parentPath, entry.name)).split(sep).join(posix.sep))
    .filter((file) => file !== SERVICE_WORKER)
    .sort();
}

/** First 16 hex chars of SHA-256 over each file's path and bytes, in order. */
export function precacheVersion(outDir: string, files: readonly string[]): string {
  const hash = createHash('sha256');
  for (const file of files) {
    hash.update(`${file}\0`);
    hash.update(readFileSync(join(outDir, file)));
    hash.update('\0');
  }
  return hash.digest('hex').slice(0, 16);
}

function replaceOnce(source: string, marker: string, value: string): string {
  const parts = source.split(marker);
  if (parts.length !== 2) throw new Error(`service-worker template is missing marker ${marker}`);
  return parts.join(value);
}

export function renderServiceWorker(
  template: string,
  files: readonly string[],
  version: string,
): string {
  const withFiles = replaceOnce(template, FILES_MARKER, JSON.stringify(files));
  return replaceOnce(withFiles, VERSION_MARKER, JSON.stringify(version));
}

/** The files array of a rendered `sw.js`. */
export function readPrecacheList(swSource: string): string[] {
  const match = /const PRECACHE_FILES = (\[[^\]]*\]);/.exec(swSource);
  if (match?.[1] === undefined) throw new Error('sw.js has no PRECACHE_FILES list');
  return JSON.parse(match[1]) as string[];
}

/** One sorted message per output file missing from `list` and per `list` entry that is not an output file. */
export function precacheProblems(list: readonly string[], files: readonly string[]): string[] {
  const listed = new Set(list);
  const present = new Set(files);
  return [
    ...files
      .filter((file) => !listed.has(file))
      .map((file) => `missing from precache list: ${file}`),
    ...list.filter((file) => !present.has(file)).map((file) => `not in build output: ${file}`),
  ].sort();
}

/** Writes `<outDir>/sw.js` precaching every file of the build output (TASK-13.4 D-1, D-2). */
export function precachePlugin(): Plugin {
  let root = '';
  let outDir = '';
  return {
    name: 'tlh-precache',
    apply: 'build',
    enforce: 'post',
    configResolved(config) {
      root = config.root;
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle(error?: Error) {
      if (error) return;
      const template = readFileSync(resolve(root, TEMPLATE), 'utf8');
      const files = listOutputFiles(outDir);
      const source = renderServiceWorker(template, files, precacheVersion(outDir, files));
      writeFileSync(join(outDir, SERVICE_WORKER), source);
    },
  };
}
