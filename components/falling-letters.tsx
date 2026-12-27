"use client";

import { type CSSProperties, useEffect, useState } from "react";
import type { LanguageCode } from "@/lib/config/languages";
import { LETTERS } from "@/lib/letters";

const COLORS = ["text-card-red", "text-card-blue", "text-handle", "text-ink"];
const MANY = 44;
/** The last letter is gone by then. Anything that moves for longer than five seconds needs a way to stop it. */
const OVER_MS = 4800;

const between = (least: number, most: number) => least + Math.random() * (most - least);

/** Letters of the reader's language that fall down the screen once, like confetti. They are never in the way of a tap. */
export function FallingLetters({ lang, onOver }: { lang: LanguageCode; onOver: () => void }) {
  const [letters] = useState(() =>
    Array.from({ length: MANY }, (_, i) => ({
      text: LETTERS[lang][Math.floor(Math.random() * LETTERS[lang].length)]!,
      color: COLORS[i % COLORS.length]!,
      style: {
        // Spread evenly, so that no part of the screen stays empty.
        left: `${((i + Math.random()) / MANY) * 100}%`,
        fontSize: `${between(1.5, 3.25)}rem`,
        animationDuration: `${between(2.2, 3.5)}s`,
        animationDelay: `${between(0, 1.2)}s`,
        "--drift": `${between(-5, 5)}rem`,
        "--from": `${between(-90, 90)}deg`,
        "--to": `${between(-300, 300)}deg`,
      } as CSSProperties,
    })),
  );
  useEffect(() => {
    const timer = setTimeout(onOver, OVER_MS);
    return () => clearTimeout(timer);
  }, [onOver]);
  return (
    <div aria-hidden lang={lang} className="pointer-events-none fixed inset-0 z-40 overflow-hidden font-reading font-semibold select-none">
      {letters.map(({ text, color, style }, i) => (
        <span key={i} style={style} className={`falling ${color}`}>
          {text}
        </span>
      ))}
    </div>
  );
}
