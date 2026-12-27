"use client";

import { type RefObject, useEffect, useEffectEvent, useRef } from "react";

/**
 * A thin line under the header that grows as the reader gets through a chapter. The scrollbar
 * already tells screen readers the same, so this is only for the eye.
 */
export function ReadingProgress({ article, made }: { article: RefObject<HTMLElement | null>; /** How much of the chapter is on the page, up to 1. */ made: number }) {
  const line = useRef<HTMLDivElement>(null);
  const draw = useEffectEvent(() => {
    if (!article.current || !line.current) return;
    const top = line.current.getBoundingClientRect().top;
    const box = article.current.getBoundingClientRect();
    // The end is reached when the last line is on the screen, not when it is at the top.
    const toScroll = box.height - (innerHeight - top);
    const through = toScroll > 0 ? Math.min(Math.max((top - box.top) / toScroll, 0), 1) : 1;
    line.current.style.transform = `scaleX(${through * made})`;
  });
  useEffect(() => {
    const changed = () => draw();
    // The text also grows by itself: with its size, its language, and as more of it is made.
    const observer = new ResizeObserver(changed);
    observer.observe(article.current!);
    addEventListener("scroll", changed, { passive: true });
    addEventListener("resize", changed);
    return () => {
      observer.disconnect();
      removeEventListener("scroll", changed);
      removeEventListener("resize", changed);
    };
  }, [article]);
  return <div ref={line} aria-hidden style={{ transform: "scaleX(0)" }} className="absolute inset-x-0 top-full h-[3px] origin-left bg-handle" />;
}
