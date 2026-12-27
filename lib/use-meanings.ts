"use client";

import { useEffect, useState } from "react";
import type { Meanings } from "./words";

/** Loads the prepared meanings as soon as a passage opens, so that taps answer at once. */
export function useMeanings(src: string) {
  const [loaded, setLoaded] = useState<{ src: string; result: Meanings | "loading" | "failed" }>();
  // The ones of another language don't count.
  const meanings = loaded?.src === src ? loaded.result : "loading";
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const stop = new AbortController();
    fetch(src, { signal: stop.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then(
        (result: Meanings) => setLoaded({ src, result }),
        () => {
          if (!stop.signal.aborted) setLoaded({ src, result: "failed" });
        },
      );
    return () => stop.abort();
  }, [src, attempt]);

  return {
    meanings,
    /** Tries again after a failure. */
    retry() {
      if (meanings !== "failed") return;
      setLoaded(undefined);
      setAttempt((n) => n + 1);
    },
  };
}
