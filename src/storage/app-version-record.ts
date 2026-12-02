// TASK-13.8 (REQ-065.3): the version that last ran, so Home says "Updated to version <x>" once per update.

/** The META_STORE key of the last-run version record, { version: string } (TASK-13.8 D-1). */
export const APP_VERSION_KEY = 'appVersion';

export interface AppVersionReader {
  /** The stored version; null = no valid record (A-3). Rejects only on a DB error. */
  readLastRunVersion(): Promise<string | null>;
}

export interface AppVersionWriter {
  /** Puts { version } under APP_VERSION_KEY in META_STORE (strict durability). */
  writeLastRunVersion(version: string): Promise<void>;
}

/** The record → its version, or null unless `value` is a non-array object with a non-empty string `version`. */
export function parseAppVersionRecord(value: unknown): string | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const version: unknown = (value as { version?: unknown }).version;
  return typeof version === 'string' && version !== '' ? version : null;
}
