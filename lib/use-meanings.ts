"use client";

import { useEffect, useState } from "react";
import type { Meanings } from "./words";

/** Loads the prepared meanings as soon as a passage opens, so that taps answer at once. */
export function useMeanings(src: string) {
  const [meanings, setMeanings] = useState<Meanings | "loading" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const stop = new AbortController();
    fetch(src, { signal: stop.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then(setMeanings, () => {
        if (!stop.signal.aborted) setMeanings("failed");
      });
    return () => stop.abort();
  }, [src, attempt]);

  return {
    meanings,
    /** Tries again after a failure. */
    retry() {
      if (meanings !== "failed") return;
      setMeanings("loading");
      setAttempt((n) => n + 1);
    },
  };
}
