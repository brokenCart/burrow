import type { RefObject } from "react";
import type { TappedWord } from "@/lib/page-text";
import { pieces } from "@/lib/reading";
import { spokenWords } from "@/lib/spoken";
import type { TextRange } from "@/lib/types";

/** A text on a card. It marks the word being read aloud, or the one whose meaning is open. */
export function CardText({
  id,
  text,
  word = -1,
  tapped,
  cursor,
  cursorRef,
}: {
  /** From cardTextId. */
  id: string;
  text: string;
  /** The word being read aloud, counted within this text. */
  word?: number;
  tapped?: TappedWord;
  /** The word the keyboard is on. */
  cursor?: TappedWord;
  cursorRef: RefObject<HTMLSpanElement | null>;
}) {
  const here = (one: TappedWord | undefined) => (one?.sentenceId === id ? one : undefined);
  const open = here(tapped);
  // They are the same word, unless only one of them is here.
  const looked = open ?? here(cursor);
  const range: TextRange | undefined = looked ? [looked.start, looked.end] : word < 0 ? undefined : spokenWords(text)[word];
  return (
    // A card is only in the reader's language, which is the side of the translation.
    <span data-sentence={id} data-side="translation">
      {pieces({ text }, range).map((piece, i) => {
        if (!piece.marked) return piece.text;
        const content = open ? <mark className="tapped">{piece.text}</mark> : piece.text;
        if (here(cursor)) {
          return (
            <span key={i} ref={cursorRef} data-cursor role="button" tabIndex={0} aria-expanded={!!open}>
              {content}
            </span>
          );
        }
        return open ? <mark key={i} className="tapped">{piece.text}</mark> : <span key={i} className="spoken">{piece.text}</span>;
      })}
    </span>
  );
}
