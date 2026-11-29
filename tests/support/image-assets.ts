import { existsSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/** REQ-067.3: file extensions that count as image files (matched ignoring case). */
export const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'ico', 'avif'];

/** The only image files allowed under the scanned roots (A-8). */
export const ALLOWED_IMAGES = ['src/assets/tlh-logo.jpg'];

const SCANNED_ROOTS = ['src', 'public'];

export const isImageFile = (path: string): boolean =>
  IMAGE_EXTENSIONS.includes(path.split('.').at(-1)?.toLowerCase() ?? '');

/** Every file under `dir`, as posix paths relative to `root`. */
export function listFiles(root: string, dir: string = root): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return listFiles(root, path);
    return [relative(root, path).split(sep).join('/')];
  });
}

/** Image files under `root`/src and `root`/public other than the TLH logo, sorted. */
export function findStrayImages(root: string): string[] {
  return SCANNED_ROOTS.filter((dir) => existsSync(join(root, dir)))
    .flatMap((dir) => listFiles(root, join(root, dir)))
    .filter((path) => isImageFile(path) && !ALLOWED_IMAGES.includes(path))
    .sort();
}
