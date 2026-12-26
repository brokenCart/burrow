import { isChapterLabel, numberedLabel } from "./epub/contents";
import type { Chapter } from "./types";

export type ChapterName = {
  /** Shown as "Chapter 3" in the reader's language. An introduction has none. */
  number?: number;
  title: string;
  /** The part of the book it is in, if the book names its parts. */
  part?: string;
};

const ROMAN: Record<string, number> = { i: 1, v: 5, x: 10, l: 50, c: 100 };

/**
 * Splits headings such as "Chapter IV The Road" into a number and a title. A book
 * that numbers its chapters keeps its own numbers, so an introduction doesn't shift
 * them. The chapters of any other book are counted from 1.
 */
export function chapterNames(headings: string[]): ChapterName[] {
  const hasLabels = headings.some((heading) => isChapterLabel(heading) || numberedLabel(heading));
  return headings.map((heading, index) => {
    const label = numberedLabel(heading);
    if (label) return { number: toNumber(label.number), title: label.title };
    return hasLabels && heading ? { title: heading } : { number: index + 1, title: heading };
  });
}

/**
 * The names of a book's chapters. When neighbours have the same name, it is the name of the
 * part they are in, and a chapter's own name is the line it opens with, if there is one.
 */
export function namesOfChapters(chapters: Chapter[]): ChapterName[] {
  const names = chapterNames(chapters.map(({ title }) => title));
  const result: ChapterName[] = [];
  for (let start = 0; start < names.length; start = result.length) {
    const { number, title } = names[start]!;
    let end = start + 1;
    while (number && title && names[end]?.number && names[end]!.title === title) end++;
    if (end === start + 1) {
      result.push(names[start]!);
      continue;
    }
    const openings = chapters.slice(start, end).map(headingOf);
    // Now and then a story opens with a short line. Only a book that names its chapters always does.
    const named = openings.filter(Boolean).length >= 0.8 * openings.length;
    openings.forEach((opening, i) => result.push({ number: names[start + i]!.number, title: (named && opening) || "", part: title }));
  }
  return result;
}

/** The first line of a chapter, if it looks like a heading: marked with asterisks, or short and without a full stop. */
function headingOf({ blocks }: Chapter): string | undefined {
  const first = blocks.find((block) => block.type === "p");
  const line = first?.type === "p" ? first.sentences.map(({ text }) => text).join(" ") : "";
  const marked = line.match(/^\*\*\s*([^*]+?)\s*\*\*$/)?.[1];
  if (marked) return marked.length <= 120 ? marked : undefined;
  return line.length <= 60 && /[\p{L}\p{M}\p{N}]$/u.test(line) ? line : undefined;
}

const lettersOf = (title: string) => title.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
/** Whether two titles differ only in capitals, spaces and punctuation. */
export const isSameTitle = (a: string, b: string) => lettersOf(a) !== "" && lettersOf(a) === lettersOf(b);

function toNumber(text: string): number {
  // Every Indian script's digits start six places into a row of sixteen.
  const digits = text.replace(/[^\d\P{Nd}]/gu, (digit) => String((digit.codePointAt(0)! % 16) - 6));
  if (/^\d+$/.test(digits)) return Number(digits);
  const values = [...text.toLowerCase()].map((letter) => ROMAN[letter]!);
  // A smaller numeral before a larger one is taken away, as in IV.
  return values.reduce((sum, value, i) => sum + (value < (values[i + 1] ?? 0) ? -value : value), 0);
}
