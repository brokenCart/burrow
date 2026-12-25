"use client";

import { type RefObject, useEffect, useRef, useState } from "react";
import { type SelectedText, selectedText } from "./page-text";

/** Follows what the reader selects inside an element. */
export function useSelectedText(root: RefObject<HTMLElement | null>) {
  const [selected, setSelected] = useState<SelectedText>();
  const held = useRef(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      clearTimeout(timer);
      // Phones drop the selection just before a button press arrives, so clearing waits longer.
      timer = setTimeout(
        () => {
          const next = root.current ? selectedText(root.current) : undefined;
          if (next || !held.current) setSelected(next);
        },
        getSelection()?.isCollapsed ? 350 : 120,
      );
    };
    document.addEventListener("selectionchange", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("selectionchange", update);
    };
  }, [root]);

  return {
    selected,
    /** Keeps the last selection on screen long enough to show that a button worked. */
    hold(ms: number) {
      held.current = true;
      setTimeout(() => {
        held.current = false;
        if (getSelection()?.isCollapsed !== false) setSelected(undefined);
      }, ms);
    },
  };
}
