import type { MouseEvent } from "react";
import { decoded } from "./decoded";

/**
 * The address of the card to show when its feed opens again. The reader may have gone on to
 * another one since they left it. It is kept for the tab, because going back can load the app again.
 */
const KEY = "burrow-back";

/** The card that the way back leads to, once. */
export function cardToShow(): string | undefined {
  try {
    const [path, card] = sessionStorage.getItem(KEY)?.split("#") ?? [];
    sessionStorage.removeItem(KEY);
    return path === location.pathname && card ? decoded(card) : undefined;
  } catch {
    // Storage can be blocked. The feed then opens at the card it was left at.
    return undefined;
  }
}

/** How many steps back the last visit to a page was, as a negative number, or 0 if there was none. */
export function stepsBack(visited: (string | null)[], current: number, pathname: string): number {
  const at = visited.slice(0, current).findLastIndex((url) => url !== null && new URL(url).pathname === pathname);
  return at < 0 ? 0 : at - current;
}

/**
 * For a link that leads back to where the reader came from. It goes back in the browser's history
 * instead of adding to it. Otherwise the phone's own Back button would lead through all the same
 * pages again, and the page would open at its top. In browsers that don't tell, it is a normal link.
 */
export function goBack(event: MouseEvent<HTMLAnchorElement>) {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  if (typeof navigation === "undefined" || !navigation.currentEntry) return;
  const { pathname, hash } = new URL(event.currentTarget.href);
  const steps = stepsBack(navigation.entries().map(({ url }) => url), navigation.currentEntry.index, pathname);
  if (!steps) return;
  event.preventDefault();
  try {
    sessionStorage.setItem(KEY, pathname + hash);
  } catch {
    // As above.
  }
  history.go(steps);
}
