import { flushSync } from "react-dom";

/** The most the page may stay as it was while the new text is being read from the device. */
const LONGEST_WAIT_MS = 500;

/** Resolves once the changed page has its text and fonts. Pages that are still opening have `data-loading`. */
async function settled() {
  const end = performance.now() + LONGEST_WAIT_MS;
  while (performance.now() < end) {
    // The fonts of another language only start to load once its text has been laid out.
    void document.body.offsetHeight;
    if (!document.querySelector("[data-loading]") && document.fonts.status === "loaded") return;
    await new Promise((resolve) => setTimeout(resolve, 16));
  }
}

/** Makes a change that the reader asked for, and fades from the old page to the new one when that is ready. */
export function smoothly(change: () => void) {
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
  const transition = document.startViewTransition(async () => {
    flushSync(change);
    await settled();
  });
  // Skipped when another change follows quickly, or the page is hidden. The change itself is still made.
  transition.ready.catch(() => {});
}
