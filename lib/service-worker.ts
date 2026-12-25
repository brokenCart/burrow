/// <reference lib="webworker" />
import { CacheFirst, ExpirationPlugin, NetworkOnly, type PrecacheEntry, RangeRequestsPlugin, Serwist } from "serwist";
import { FONT_CACHE } from "./config/site";

declare const self: ServiceWorkerGlobalScope & { __SW_MANIFEST: (PrecacheEntry | string)[] | undefined };

const serwist: Serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  // iPhones ask for recordings in pieces, and won't play one that comes back whole.
  precacheOptions: { cleanupOutdatedCaches: true, plugins: [new RangeRequestsPlugin()] },
  skipWaiting: true,
  clientsClaim: true,
  runtimeCaching: [
    {
      matcher: ({ url, sameOrigin }) => sameOrigin && url.pathname.endsWith(".woff2"),
      handler: new CacheFirst({ cacheName: FONT_CACHE, plugins: [new ExpirationPlugin({ maxEntries: 60 })] }),
    },
    {
      // Any other page: a reader's own book, which /offline can put together from this device.
      matcher: ({ request, sameOrigin, url }) =>
        sameOrigin && request.mode === "navigate" && !url.pathname.startsWith("/api/"),
      handler: new NetworkOnly({
        networkTimeoutSeconds: 4,
        plugins: [{ handlerDidError: async () => serwist.matchPrecache("/offline") }],
      }),
    },
  ],
});

serwist.addEventListeners();
