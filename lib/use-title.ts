"use client";

import { useEffect } from "react";
import { SITE } from "./config/site";

/** Names the browser tab after a book that only this device knows about. */
export function useTitle(name: string | undefined) {
  useEffect(() => {
    if (!name) return;
    const title = `${name} · ${SITE.name}`;
    document.title = title;
    return () => {
      // The next page may have set its own already.
      if (document.title === title) document.title = SITE.name;
    };
  }, [name]);
}
