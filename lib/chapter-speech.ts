/** A run of whole sentences that is recorded as one clip. */
export type SpeechPart = {
  text: string;
  /** Where each sentence starts in the text. A very long one goes on in the next part, and is in both. */
  sentences: { id: string; start: number }[];
};

/** Cuts a text that is too long for one recording, after a comma or the like if there is one near the end. */
function cut(text: string, most: number): string[] {
  const pieces: string[] = [];
  let rest = text.trim();
  while (rest.length > most) {
    // One more, because the space after the last word can be just past the end.
    const start = rest.slice(0, most + 1);
    const pause = Math.max(...[...start.matchAll(/[,;:—–]\s/g)].map((match) => match.index + 1), 0);
    const at = pause > most / 2 ? pause : start.lastIndexOf(" ");
    pieces.push(rest.slice(0, at > 0 ? at : most).trim());
    rest = rest.slice(at > 0 ? at : most).trim();
  }
  return rest ? [...pieces, rest] : pieces;
}

/**
 * Cuts a chapter into recordings of up to so many characters. The cuts depend only on what
 * comes before them, so a recording made earlier still fits when the chapter has grown.
 */
export function speechParts(sentences: { id: string; text: string }[], most: number): SpeechPart[] {
  const parts: SpeechPart[] = [];
  for (const { id, text } of sentences) {
    for (const piece of cut(text, most)) {
      const last = parts.at(-1);
      if (last && last.text.length + 1 + piece.length <= most) {
        last.sentences.push({ id, start: last.text.length + 1 });
        last.text += ` ${piece}`;
      } else {
        parts.push({ text: piece, sentences: [{ id, start: 0 }] });
      }
    }
  }
  return parts;
}

/**
 * How far into a recording a sentence starts, from 0 to 1. It is worked out from the letters
 * before it, which in the recordings of Alice is mostly within a second of the truth.
 */
export const shareBefore = ({ text, sentences }: SpeechPart, id: string) =>
  (sentences.find((sentence) => sentence.id === id)?.start ?? 0) / text.length;

/** The sentence being read so far into a recording. */
export const sentenceAtShare = ({ text, sentences }: SpeechPart, share: number) =>
  sentences.findLast(({ start }) => start <= share * text.length + 0.5)!.id;
