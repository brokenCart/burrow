import type { Block, Chapter, TextRange } from "./types";

/** Text between two pairs of asterisks, which some programs leave behind in place of bold letters. */
const MARKED = /\*\*\s*([^*\s](?:[^*]*[^*\s])?)\s*\*\*/g;
const MARKED_LINE = new RegExp(`^${MARKED.source}$`);
export const withoutMarks = (text: string) => text.replace(MARKED, "$1");

/** For the translation of a heading, which may have kept the asterisks on one side only. */
export const withoutMarksAround = (text: string) => text.replace(/^[*\s]+|[*\s]+$/g, "") || text;

type Paragraph = Extract<Block, { type: "p" }>;
const lineOf = ({ sentences }: Paragraph) => sentences.map(({ text }) => text).join(" ");

/**
 * Takes the asterisks off the line a chapter opens with, and keeps that line as the chapter's
 * heading. The sentences keep their IDs, so whatever was made from them still fits.
 */
export function withHeading(chapter: Chapter): Chapter {
  const first = chapter.blocks.find((block) => block.type === "p");
  const heading = first && lineOf(first).match(MARKED_LINE)?.[1];
  if (!first || !heading) return chapter;

  const sentences = first.sentences.map((sentence, i) => {
    const start = i === 0 ? sentence.text.match(/^\*\*\s*/)![0].length : 0;
    const end = i === first.sentences.length - 1 ? sentence.text.search(/\s*\*\*$/) : sentence.text.length;
    const move = (at: number) => Math.min(Math.max(at, start), end) - start;
    const { emphasis, breaks } = sentence;
    return {
      ...sentence,
      text: sentence.text.slice(start, end),
      ...(emphasis && { emphasis: emphasis.map(([from, to]): TextRange => [move(from), move(to)]).filter(([from, to]) => to > from) }),
      ...(breaks && { breaks: breaks.map(move) }),
    };
  });
  // The marks were a sentence of their own. Every ID has to keep some text.
  if (sentences.some(({ text }) => !text)) return chapter;
  return { ...chapter, heading, blocks: chapter.blocks.map((block) => (block === first ? { ...first, sentences } : block)) };
}
