// TASK-13.8 (REQ-065.3): on the first launch of a new version, Home says "Updated to version <x>" once.
import type { AppVersionReader, AppVersionWriter } from '../storage/app-version-record';
import { sharedHandStore } from '../storage/hand-store';
import { APP_VERSION } from '../ui/app-version';

export const updateNoticeText = (version: string): string => `Updated to version ${version}`;

/** Reads the last-run version, records `current` if it differs (or none is stored), and returns `current` when
 *  the app was updated from another stored version, else null. Rejects only if the read or write rejects. */
export async function checkUpdate(
  store: AppVersionReader & AppVersionWriter,
  current: string,
): Promise<string | null> {
  const previous = await store.readLastRunVersion();
  if (previous === current) return null;
  await store.writeLastRunVersion(current);
  return previous === null ? null : current;
}

let launched: Promise<string | null> | null = null;

/** Once per page load: checkUpdate(sharedHandStore(), APP_VERSION). Never rejects: a failed read or write
 *  is logged and shows no notice (A-2). */
export function launchUpdateNotice(): Promise<string | null> {
  return (launched ??= checkUpdate(sharedHandStore(), APP_VERSION).catch((error: unknown) => {
    console.error('App version could not be recorded', error);
    return null;
  }));
}
