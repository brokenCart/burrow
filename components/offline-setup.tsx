"use client";

import { useEffect } from "react";
import { FONT_CACHE } from "@/lib/config/site";

/** Keeps the app and Alice on the device, so that they open without a connection. */
export function OfflineSetup() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") {
      // One left over from a production build would hide changes during development.
      navigator.serviceWorker.getRegistrations().then((all) => all.forEach((one) => one.unregister()), () => {});
      return;
    }
    navigator.serviceWorker
      .register("/sw/sw.js", { scope: "/" })
      .then(() => navigator.serviceWorker.ready)
      .then(keepFonts)
      // Reading online works without it.
      .catch(() => {});
  }, []);
  return null;
}

/** On the first visit, the fonts arrive before the service worker is there to keep them. */
async function keepFonts() {
  const cache = await caches.open(FONT_CACHE);
  const fonts = performance.getEntriesByType("resource").filter(({ name }) => name.endsWith(".woff2"));
  await Promise.all(fonts.map(async ({ name }) => (await caches.match(name)) ?? cache.add(name)));
}
