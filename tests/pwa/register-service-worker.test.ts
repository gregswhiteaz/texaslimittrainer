// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  browserServiceWorkerHost,
  registerServiceWorker,
  type ServiceWorkerHost,
} from '../../src/pwa/register-service-worker';

function fakeHost(overrides: Partial<ServiceWorkerHost> = {}) {
  const loadListeners: (() => void)[] = [];
  const register = vi.fn(() => Promise.resolve({}));
  const onLoad = vi.fn((listener: () => void) => {
    loadListeners.push(listener);
  });
  const host: ServiceWorkerHost = {
    production: true,
    baseUrl: '/',
    container: { register },
    onLoad,
    ...overrides,
  };
  const load = () => loadListeners.forEach((listener) => listener());
  return { host, register, onLoad, load };
}

describe('registerServiceWorker', () => {
  afterEach(() => vi.restoreAllMocks());

  it('does nothing outside a production build', () => {
    const { host, register, onLoad, load } = fakeHost({ production: false });
    registerServiceWorker(host);
    load();
    expect(onLoad).not.toHaveBeenCalled();
    expect(register).not.toHaveBeenCalled();
  });

  it('does nothing without a service-worker container', () => {
    const { host, onLoad } = fakeHost({ container: undefined });
    expect(() => registerServiceWorker(host)).not.toThrow();
    expect(onLoad).not.toHaveBeenCalled();
  });

  it('registers <base>sw.js with the base scope once the page has loaded', () => {
    const { host, register, load } = fakeHost();
    registerServiceWorker(host);
    expect(register).not.toHaveBeenCalled();
    load();
    expect(register).toHaveBeenCalledTimes(1);
    expect(register).toHaveBeenCalledWith('/sw.js', { scope: '/' });
  });

  it('swallows a rejected registration', async () => {
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    try {
      const register = vi.fn(() => Promise.reject(new Error('insecure')));
      const { host, load } = fakeHost({ container: { register } });
      registerServiceWorker(host);
      load();
      expect(register).toHaveBeenCalledTimes(1);
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off('unhandledRejection', unhandled);
    }
  });

  it('the browser host runs the load listener at once when the document is complete', () => {
    vi.spyOn(document, 'readyState', 'get').mockReturnValue('complete');
    const listener = vi.fn();
    browserServiceWorkerHost().onLoad(listener);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('the browser host waits for the load event while the document is loading', () => {
    vi.spyOn(document, 'readyState', 'get').mockReturnValue('loading');
    const listener = vi.fn();
    browserServiceWorkerHost().onLoad(listener);
    expect(listener).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('load'));
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
