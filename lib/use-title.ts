"use client";

import { useLayoutEffect } from "react";
import { SITE } from "./config/site";

/** Names the browser tab in the reader's language, or after a book that only this device knows about. */
export function useTitle(name: string | undefined) {
  // A layout effect, so that it has let go of the title before the next page sets its own.
  useLayoutEffect(() => {
    if (!name) return;
    const title = `${name} · ${SITE.name}`;
    const keep = () => {
      if (document.title !== title) document.title = title;
    };
    keep();
    // The title the page was built with can arrive late, and would replace this one.
    const observer = new MutationObserver(keep);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      if (document.title === title) document.title = SITE.name;
    };
  }, [name]);
}
