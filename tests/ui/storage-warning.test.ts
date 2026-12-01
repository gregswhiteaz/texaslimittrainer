import { describe, expect, it } from 'vitest';
import { showsStorageWarning } from '../../src/ui/settings/SettingsScreen';

// TASK-12.9 SPEC-06: which readPersistentStorage() results show the Settings storage warning.

describe('showsStorageWarning', () => {
  it('shows the warning for false and null, not for true or before the read', () => {
    expect(showsStorageWarning(undefined)).toBe(false);
    expect(showsStorageWarning(true)).toBe(false);
    expect(showsStorageWarning(false)).toBe(true);
    expect(showsStorageWarning(null)).toBe(true);
  });
});
