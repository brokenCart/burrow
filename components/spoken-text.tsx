import { spokenWords } from "@/lib/spoken";
import { pieces } from "@/lib/reading";

/** Text that marks the word being read aloud. */
export function SpokenText({ text, word = -1 }: { text: string; /** Counted within this text. */ word?: number }) {
  const range = word < 0 ? undefined : spokenWords(text)[word];
  if (!range) return text;
  return pieces({ text }, range).map((piece, i) =>
    piece.marked ? (
      <span key={i} className="spoken">
        {piece.text}
      </span>
    ) : (
      piece.text
    ),
  );
}
