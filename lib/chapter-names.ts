export type ChapterName = {
  /** Shown as "Chapter 3" in the reader's language. An introduction has none. */
  number?: number;
  title: string;
};

const LABEL = /^chapter\b/i;
const NUMBERED = /^chapter\s+(\d+|[ivxlc]+)(?![\p{L}\p{N}])[\s.:–—-]*(.*)$/iu;
const ROMAN: Record<string, number> = { i: 1, v: 5, x: 10, l: 50, c: 100 };

/**
 * Splits headings such as "Chapter IV The Road" into a number and a title. A book
 * that numbers its chapters keeps its own numbers, so an introduction doesn't shift
 * them. The chapters of any other book are counted from 1.
 */
export function chapterNames(headings: string[]): ChapterName[] {
  const hasLabels = headings.some((heading) => LABEL.test(heading));
  return headings.map((heading, index) => {
    const [, number, title] = heading.match(NUMBERED) ?? [];
    if (number) return { number: toNumber(number), title: title! };
    return hasLabels && heading ? { title: heading } : { number: index + 1, title: heading };
  });
}

const lettersOf = (title: string) => title.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
/** Whether two titles differ only in capitals, spaces and punctuation. */
export const isSameTitle = (a: string, b: string) => lettersOf(a) !== "" && lettersOf(a) === lettersOf(b);

function toNumber(text: string): number {
  if (/^\d/.test(text)) return Number(text);
  const values = [...text.toLowerCase()].map((letter) => ROMAN[letter]!);
  // A smaller numeral before a larger one is taken away, as in IV.
  return values.reduce((sum, value, i) => sum + (value < (values[i + 1] ?? 0) ? -value : value), 0);
}
