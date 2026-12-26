"use client";

import { useEffect } from "react";
import type { LimitsAnswer } from "@/app/api/limits/route";
import { forget, setStored, useStored } from "./stored";

const KEY = "burrow-unlimited";

/** Whether the reader has no limits. Remembered from the last time, so that a page is right from the start. */
export function useUnlimited(): boolean {
  useEffect(() => {
    fetch("/api/limits", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return;
        const { unlimited } = (await response.json()) as LimitsAnswer;
        if (unlimited) setStored(KEY, "yes");
        else forget(KEY);
      })
      // Without a connection, the last answer stands.
      .catch(() => {});
  }, []);
  return useStored(KEY) === "yes";
}
