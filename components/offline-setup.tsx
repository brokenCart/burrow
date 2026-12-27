"use client";

import { useEffect } from "react";
import { aliceAudio, aliceMeanings, aliceText } from "@/lib/alice-book";
import type { LanguageCode } from "@/lib/config/languages";
import { ALICE_CACHE, FONT_CACHE } from "@/lib/config/site";
import { currentLanguage, useHasChosen, useLanguage } from "@/lib/use-language";

/** Keeps the app and Alice on the device, so that they open without a connection. */
export function OfflineSetup({ aliceCards }: { aliceCards: string[] }) {
  const lang = useLanguage();
  const chosen = useHasChosen();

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

  useEffect(() => {
    // A guess at the language is no reason to download its recordings.
    if (!chosen || !("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
    navigator.serviceWorker.ready
      // The page is built in Hindi. By now the reader's own language is known.
      .then(() => (lang === currentLanguage() ? keepAlice(lang, aliceCards) : undefined))
      .catch(() => {});
  }, [lang, chosen, aliceCards]);
  return null;
}

/** On the first visit, the fonts arrive before the service worker is there to keep them. */
async function keepFonts() {
  const cache = await caches.open(FONT_CACHE);
  const fonts = performance.getEntriesByType("resource").filter(({ name }) => name.endsWith(".woff2"));
  await Promise.all(fonts.map(async ({ name }) => (await caches.match(name)) ?? cache.add(name)));
}

/** Alice's recordings, word meanings and cards in one language. All eleven together would be a big download. */
async function keepAlice(lang: LanguageCode, cards: string[]) {
  for (const name of await caches.keys()) {
    if (name.startsWith("burrow-alice-") && name !== ALICE_CACHE) await caches.delete(name);
  }
  const cache = await caches.open(ALICE_CACHE);
  const files = [aliceMeanings("c1", lang), aliceText("c1", lang), ...cards.map((id) => aliceAudio(id, lang))];
  await Promise.all(files.map(async (file) => (await cache.match(file)) ?? cache.add(file)));
}
