// @vitest-environment happy-dom
import { IDBFactory } from 'fake-indexeddb';
import v8 from 'node:v8';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OPEN_TIMEOUT_MS, openHandStore } from '../../src/storage/hand-store';
import { AppRoot } from '../../src/ui/AppRoot';
import {
  MIGRATION_HEADING,
  MIGRATION_KEPT,
  MigrationErrorScreen,
} from '../../src/ui/error/MigrationErrorScreen';
import {
  rawStores,
  seedV1,
  testSchema,
  throwingAt2,
  v1Fixture,
  type RawStores,
} from '../support/schema-fixture';

// TASK-13.7 (REQ-054.3): AppRoot shows the migration error screen, never Home, when a migration fails. App is a
// stub (it needs a Worker and the real indexedDB) and launchReady is the real one bound to a fixture store (A-7).

type AppStore = ReturnType<typeof openHandStore>;

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const launchStore = vi.hoisted(() => ({ current: null as AppStore | null }));

vi.mock('../../src/ui/splash/launch', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/ui/splash/launch')>();
  return {
    launchReady: () =>
      actual.launchReady(
        () => Promise.resolve(),
        () => (launchStore.current as AppStore).ready(),
      ),
  };
});

vi.mock('../../src/ui/App', () => ({ default: () => <h1>TLH Trainer</h1> }));

const CONTROLS =
  'button, a, input, select, textarea, form, dialog, [role="button"], [role="link"], [role="dialog"], [role="alertdialog"], [tabindex]:not([tabindex="-1"])';

const roots: { root: Root; container: HTMLElement }[] = [];

afterEach(() => {
  for (const { root, container } of roots.splice(0)) {
    act(() => root.unmount());
    container.remove();
  }
  vi.restoreAllMocks();
});

/** Mounts AppRoot with launch bound to `store` and waits until the splash has gone. */
async function mountApp(store: AppStore): Promise<HTMLElement> {
  launchStore.current = store;
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  roots.push({ root, container });
  act(() => root.render(<AppRoot />));
  for (let i = 0; i < 500 && container.querySelector('.splash-screen') !== null; i++) {
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
  }
  return container;
}

/** Seeds v1 data and mounts AppRoot over the throwingAt2 build. */
async function failedLaunch(
  factory: IDBFactory,
): Promise<{ container: HTMLElement; before: RawStores }> {
  await seedV1(factory, 'fixture', v1Fixture());
  const before = await rawStores(factory, 'fixture');
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const store = openHandStore(
    factory,
    'fixture',
    OPEN_TIMEOUT_MS,
    throwingAt2(new Error('step 2→3 failed')),
  );
  return { container: await mountApp(store), before };
}

const headings = (container: HTMLElement): string[] =>
  [...container.querySelectorAll('h1')].map((h) => h.textContent ?? '');

describe('Migration error screen acceptance (TASK-13.7)', () => {
  it('a failing step shows the migration error naming the step instead of Home', async () => {
    const { container } = await failedLaunch(new IDBFactory());
    expect(headings(container)).toEqual([MIGRATION_HEADING]);
    expect(container.textContent).toContain('Could not update your data from version 2 to 3.');
    expect(container.textContent).toContain(MIGRATION_KEPT);
    expect(headings(container)).not.toContain('TLH Trainer');
    expect(container.querySelector('.splash-screen')).toBeNull();
    expect(document.activeElement).toBe(container.querySelector('h1'));

    expect(renderToString(<MigrationErrorScreen from={2} to={3} />)).toBe(
      '<main class="screen error-screen"><h1>Your data could not be updated</h1><p class="error-message">Could not update your data from version 2 to 3.</p><p class="error-message">Nothing was changed: your hands, sessions and settings are kept as they were. A later version of TLH Trainer will update them.</p></main>',
    );
  }, 30_000);

  it('a working build opens Home over the same data', async () => {
    const factory = new IDBFactory();
    await failedLaunch(factory);
    const container = await mountApp(
      openHandStore(factory, 'fixture', OPEN_TIMEOUT_MS, testSchema([])),
    );
    expect(headings(container)).toEqual(['TLH Trainer']);
    expect(container.textContent).not.toContain(MIGRATION_HEADING);
  }, 30_000);

  it('the migration error screen has no control that starts a session or writes', async () => {
    const factory = new IDBFactory();
    const { container, before } = await failedLaunch(factory);
    expect(headings(container)).toEqual([MIGRATION_HEADING]);
    expect(container.querySelectorAll(CONTROLS)).toHaveLength(0);
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    const after = await rawStores(factory, 'fixture');
    expect(Buffer.compare(v8.serialize(after), v8.serialize(before))).toBe(0);
  }, 30_000);
});
