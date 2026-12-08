import type { BrowserContext, Page, Request, Response } from '@playwright/test';

export interface ServiceWorkerControl {
  scriptURL: string;
  state: string;
}

/**
 * Waits, on events only (safe under a paused clock), until the page's registration is active, the page is
 * controlled and the active worker has finished activating. Returns the controller's script and state.
 */
export function waitForServiceWorkerControl(page: Page): Promise<ServiceWorkerControl> {
  return page.evaluate(async () => {
    const container = navigator.serviceWorker;
    const registration = await container.ready;
    if (container.controller === null) {
      await new Promise((resolve) =>
        container.addEventListener('controllerchange', resolve, { once: true }),
      );
    }
    const active = registration.active as ServiceWorker;
    if (active.state !== 'activated') {
      await new Promise((resolve) =>
        active.addEventListener('statechange', resolve, { once: true }),
      );
    }
    return { scriptURL: container.controller?.scriptURL ?? '', state: active.state };
  });
}

/** Takes the context offline, opens a new page in it, runs `setup` on the page, then opens `path`. */
export async function relaunchOffline(
  context: BrowserContext,
  setup: (page: Page) => Promise<void> = async () => undefined,
  path = '/',
): Promise<Page> {
  await context.setOffline(true);
  const page = await context.newPage();
  await setup(page);
  await page.goto(path);
  return page;
}

export interface NetworkLog {
  readonly requests: Request[];
  readonly responses: Map<Request, Response>;
  /** `<url> <failure text>` per failed request. */
  readonly failed: string[];
}

/** Records the page's requests, their responses and any failures from now on. */
export function recordNetwork(page: Page): NetworkLog {
  const log: NetworkLog = { requests: [], responses: new Map(), failed: [] };
  page.on('request', (request) => log.requests.push(request));
  page.on('response', (response) => log.responses.set(response.request(), response));
  page.on('requestfailed', (request) =>
    log.failed.push(`${request.url()} ${request.failure()?.errorText ?? ''}`),
  );
  return log;
}
