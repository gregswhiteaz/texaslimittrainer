// TASK-4.3 (REQ-023.4): the action log's collapsed state, kept across hands, sessions and launches.

/** The META_STORE key of the action-log preference record, { collapsed: boolean } (TASK-4.3 D-1). */
export const ACTION_LOG_KEY = 'actionLog';

export interface ActionLogPreferenceReader {
  /** true/false = stored collapsed flag; null = no valid record (A-2). Rejects only on a DB error. */
  readActionLogCollapsed(): Promise<boolean | null>;
}

export interface ActionLogPreferenceWriter {
  /** Puts { collapsed } under ACTION_LOG_KEY in META_STORE (strict durability). */
  writeActionLogCollapsed(collapsed: boolean): Promise<void>;
}

/** The record → its collapsed flag, or null unless `value` is a non-array object with a boolean `collapsed`. */
export function parseActionLogPreference(value: unknown): boolean | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const collapsed: unknown = (value as { collapsed?: unknown }).collapsed;
  return typeof collapsed === 'boolean' ? collapsed : null;
}
