import { type RefObject, useEffect } from "react";

/** One notch of a mouse wheel is about 100 pixels or 3 lines. A trackpad starts with much less. */
const NOTCH = 50;
/** After this long without the wheel, the next turn of it is a new one. */
const PAUSE_MS = 200;
/** How long going to the next card takes. A wheel that is still turning doesn't skip that one. */
const MOVE_MS = 450;
/** Cards are rarely at a whole pixel. */
const NEAR = 8;

/**
 * One notch of a mouse wheel goes to the next card. The browser would move the page by that notch
 * and then pull it back, because it is less than half a card. Trackpads and fingers don't need it.
 */
export function useWheelCards(main: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = main.current!;
    let last = -Infinity;
    let moved = -Infinity;
    let isMouse = false;

    function turn(event: WheelEvent) {
      if (event.ctrlKey || event.shiftKey || (event.target as Element).closest("[role=listbox]")) return;
      const { timeStamp: now, deltaY } = event;
      if (now - last > PAUSE_MS) isMouse = event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL || Math.abs(deltaY) >= NOTCH;
      last = now;
      if (!isMouse || !deltaY) return;
      if (now - moved < MOVE_MS) return event.preventDefault();

      const cards = [...element.children].filter((child) => child.matches("article, footer, [data-coming]"));
      const at = cards.findLastIndex((card) => card.getBoundingClientRect().top <= NEAR);
      const box = cards[at]?.getBoundingClientRect();
      if (!box) return;
      // Inside a card that is taller than the screen, the wheel scrolls as usual.
      const isTall = box.height > innerHeight;
      if (isTall && (deltaY > 0 ? box.bottom > innerHeight + NEAR : box.top < -NEAR)) return;
      const next = cards[deltaY > 0 ? at + 1 : box.top < -NEAR ? at : at - 1];
      if (!next) return;
      event.preventDefault();
      moved = now;
      const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
      next.scrollIntoView({ behavior: isStill ? "instant" : "smooth", block: next.matches("footer") ? "end" : "start" });
    }

    element.addEventListener("wheel", turn, { passive: false });
    return () => element.removeEventListener("wheel", turn);
  }, [main]);
}
