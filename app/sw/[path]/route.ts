import { createSerwistRoute } from "@serwist/turbopack";
import { ALICE_CHAPTERS } from "@/lib/alice";
import { LEGAL_PAGES } from "@/lib/config/site";

/** The pages that open without a connection. Their text changes with each build. */
const pages = [
  "/",
  "/offline",
  "/words",
  ...LEGAL_PAGES,
  ...Object.entries(ALICE_CHAPTERS).flatMap(([chapterId, { languages }]) => [
    `/alice/${chapterId}`,
    `/alice/${chapterId}/read`,
    ...languages.hi!.cards.map((card) => `/alice/${chapterId}/${card.id}`),
  ]),
];
const revision = crypto.randomUUID();

/** Builds the service worker, /sw/sw.js, along with the list of files it keeps. */
export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } = createSerwistRoute({
  swSrc: "lib/service-worker.ts",
  useNativeEsbuild: true,
  // One plain script, because not every browser takes a module here.
  esbuildOptions: { format: "iife", sourcemap: false },
  globPatterns: [
    ".next/static/**/*.{js,css}",
    // Only the fonts that every page preloads. The rest are kept when they are first used.
    ".next/static/media/*.p.*.woff2",
    "public/books/alice/*.webp",
  ],
  additionalPrecacheEntries: pages.map((url) => ({ url, revision })),
});
