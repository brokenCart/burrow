"use client";

import { type PointerEvent, type ReactNode, type RefObject, useLayoutEffect, useRef, useState } from "react";
import { type Box, barTop, linesBehind, rangesOf, type Selected } from "@/lib/page-text";

type Handles = {
  grab: (end: "start" | "end") => void;
  moveTo: (x: number, y: number) => void;
  stop: () => void;
};

type Places = { lines: Box[]; bar: { middle: number; top: number } };

/** The name used by ::highlight() in globals.css. */
const TEXT = "selection-text";

/**
 * Draws the selection behind the text, with a handle at each end.
 * It is measured and drawn apart from the text, because changing the text itself would
 * break the browser's selection in the middle of a drag.
 */
export function SelectionLayer({
  root,
  selected,
  handles,
  children,
}: {
  root: RefObject<HTMLElement | null>;
  selected: Selected;
  handles: Handles;
  /** The bar of buttons, given where it goes. */
  children: (at: Places["bar"]) => ReactNode;
}) {
  const [places, setPlaces] = useState<Places>();
  const ends = JSON.stringify(selected);

  useLayoutEffect(() => {
    const element = root.current!;
    const measure = () => {
      const ranges = rangesOf(element, JSON.parse(ends) as Selected);
      // The original is gray, which is too faint on blue. Browsers without this keep the gray.
      if (typeof Highlight !== "undefined") CSS.highlights.set(TEXT, new Highlight(...ranges));
      const lines = linesBehind(element, ranges);
      const first = lines[0];
      const last = lines.at(-1);
      if (!first || !last) return setPlaces(undefined);

      const page = element.getBoundingClientRect();
      const header = element.previousElementSibling?.getBoundingClientRect().bottom ?? 0;
      const top = barTop(
        { top: first.top + page.top, bottom: last.bottom + page.top },
        { top: header, bottom: innerHeight },
      ) - page.top;
      // Lined up with the end of the selection that it is next to.
      const near = top < first.top ? first : last;
      setPlaces({ lines, bar: { middle: (near.left + near.right) / 2, top } });
    };
    measure();
    // Turning the phone, or a font that arrives late, moves the lines.
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    return () => watch.disconnect();
  }, [root, ends]);

  useLayoutEffect(
    () => () => {
      if (typeof Highlight !== "undefined") CSS.highlights.delete(TEXT);
    },
    [],
  );

  if (!places) return null;
  const first = places.lines[0]!;
  const last = places.lines.at(-1)!;
  return (
    <>
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-1">
        {places.lines.map(({ left, top, right, bottom }, i) => (
          <div
            key={i}
            data-highlight="selection"
            className="absolute bg-selection"
            style={{ left, top, width: right - left, height: bottom - top }}
          />
        ))}
      </div>
      <Handle end="start" x={first.left} line={first} handles={handles} />
      <Handle end="end" x={last.right} line={last} handles={handles} />
      {children(places.bar)}
    </>
  );
}

/** A thin line with a round end: at the top where the selection starts, at the bottom where it ends. */
function Handle({ end, x, line, handles }: { end: "start" | "end"; x: number; line: Box; handles: Handles }) {
  const isStart = end === "start";
  /** From the finger to the middle of the line of text, which the finger should not have to cover. */
  const offset = useRef<{ x: number; y: number }>(null);

  function down(event: PointerEvent<HTMLDivElement>) {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const page = event.currentTarget.offsetParent!.getBoundingClientRect();
    // Just inside the selection, so that the end word is the nearest one.
    const inside = isStart ? 2 : -2;
    offset.current = {
      x: x + inside + page.left - event.clientX,
      y: (line.top + line.bottom) / 2 + page.top - event.clientY,
    };
    handles.grab(end);
  }
  function up() {
    if (!offset.current) return;
    offset.current = null;
    handles.stop();
  }
  return (
    <div
      aria-hidden
      data-selection-controls
      data-handle={end}
      onPointerDown={down}
      onMouseDown={(event) => event.preventDefault()}
      onPointerMove={({ clientX, clientY }) =>
        offset.current && handles.moveTo(clientX + offset.current.x, clientY + offset.current.y)
      }
      onPointerUp={up}
      onPointerCancel={up}
      style={{ left: x, top: line.top, height: line.bottom - line.top }}
      // The part that can be touched is bigger than what is drawn, and away from the other handle.
      className={`absolute z-4 w-0 cursor-ew-resize touch-none select-none before:absolute before:w-4 pointer-coarse:before:w-tap ${
        isStart ? "before:-top-4 before:-right-2 before:bottom-0" : "before:top-0 before:-bottom-4 before:-left-2"
      }`}
    >
      <span className={`absolute -left-px w-0.5 bg-handle ${isStart ? "-top-1 bottom-0.5" : "-top-0.5 bottom-0"}`} />
      <span className={`absolute -left-[5px] size-2.5 rounded-full bg-handle ${isStart ? "-top-2.5" : "-bottom-[5px]"}`} />
    </div>
  );
}
