/// <reference lib="webworker" />
import { CacheFirst, ExpirationPlugin, NetworkOnly, type PrecacheEntry, RangeRequestsPlugin, Serwist } from "serwist";
import { ALICE_CACHE, FONT_CACHE } from "./config/site";

declare const self: ServiceWorkerGlobalScope & { __SW_MANIFEST: (PrecacheEntry | string)[] | undefined };

const serwist: Serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  precacheOptions: {
    cleanupOutdatedCaches: true,
    // "in" is the language of a saved sentence. The page is the same one.
    ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^in$/],
  },
  skipWaiting: true,
  clientsClaim: true,
  runtimeCaching: [
    {
      matcher: ({ url, sameOrigin }) => sameOrigin && url.pathname.endsWith(".woff2"),
      handler: new CacheFirst({ cacheName: FONT_CACHE, plugins: [new ExpirationPlugin({ maxEntries: 60 })] }),
    },
    {
      // Kept by OfflineSetup, for the languages used on this device.
      matcher: ({ url, sameOrigin }) => sameOrigin && /^\/books\/alice\/.*\.(mp3|meanings\.json)$/.test(url.pathname),
      // iPhones ask for recordings in pieces, and won't play one that comes back whole.
      handler: new CacheFirst({ cacheName: ALICE_CACHE, plugins: [new RangeRequestsPlugin()] }),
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
