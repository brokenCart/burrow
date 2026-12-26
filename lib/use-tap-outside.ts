"use client";

import { type RefObject, useEffect, useEffectEvent } from "react";

/** Closes something that is open when the reader presses anywhere outside its elements. */
export function useTapOutside(open: boolean, close: () => void, ...inside: RefObject<HTMLElement | null>[]) {
  const press = useEffectEvent((target: Node) => {
    if (!inside.some((element) => element.current?.contains(target))) close();
  });
  useEffect(() => {
    if (!open) return;
    const listen = (event: PointerEvent) => press(event.target as Node);
    document.addEventListener("pointerdown", listen);
    return () => document.removeEventListener("pointerdown", listen);
  }, [open]);
}
