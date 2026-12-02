export interface ServiceWorkerHost {
  readonly production: boolean;
  readonly baseUrl: string;
  readonly container:
    { register(url: string, options: { scope: string }): Promise<unknown> } | undefined;
  onLoad(listener: () => void): void;
}

/** Registers `<base>sw.js` after load in production builds; a failure is swallowed (TASK-13.4 A-5). */
export function registerServiceWorker(host: ServiceWorkerHost): void {
  const { container } = host;
  if (!host.production || container === undefined) return;
  host.onLoad(() => {
    void container.register(`${host.baseUrl}sw.js`, { scope: host.baseUrl }).catch(() => undefined);
  });
}

export function browserServiceWorkerHost(): ServiceWorkerHost {
  return {
    production: import.meta.env.PROD,
    baseUrl: import.meta.env.BASE_URL,
    container: 'serviceWorker' in navigator ? navigator.serviceWorker : undefined,
    onLoad(listener) {
      if (document.readyState === 'complete') listener();
      else window.addEventListener('load', listener, { once: true });
    },
  };
}
