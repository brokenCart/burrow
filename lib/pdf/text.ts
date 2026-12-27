import { isOnlyLabel } from "../epub/contents";
import { splitSentences } from "../epub/sentences";
import type { ReadPage } from "../sarvam/pages";
import type { Block } from "../types";

/** What surrounds the text on a page, and what can't be read as sentences. For a picture, Sarvam writes a description. */
const NOT_TEXT = /header|footer|footnote|page-number|folio|image|photo|chart|diagram|figure|advert|signature|table|formula/;
const HEADING = /headline|title|heading/;
const ENDS = /[.!?।॥…:][\s"'”’)\]]*$/;
const lettersOf = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");

/** Turns the pages that Sarvam read into the paragraphs of a chapter. */
export function pagesToBlocks(pages: ReadPage[], chapterId: string, title: string, lang: string): Block[] {
  const paragraphs: string[] = [];
  /** Whether the last paragraph may go on. A heading doesn't. */
  let open = false;
  for (const page of pages) {
    let first = true;
    for (const { tag, text: raw } of page) {
      // A word with a hyphen can go on in the next line.
      const text = raw.replace(/(?<=\S)-\s*\n\s*/g, "-").replace(/\s+/g, " ").trim();
      if (NOT_TEXT.test(tag) || !/[\p{L}\p{N}]/u.test(text)) continue;
      const isHeading = HEADING.test(tag);
      // The chapter's own name is shown above it already.
      if (isHeading && !paragraphs.length && (isOnlyLabel(text) || lettersOf(title).includes(lettersOf(text)))) continue;

      const last = paragraphs.at(-1);
      // A paragraph can be cut in two by the end of a page.
      if (first && open && !isHeading && last && !ENDS.test(last)) {
        paragraphs[paragraphs.length - 1] = /\p{L}-$/u.test(last) ? last.slice(0, -1) + text : `${last} ${text}`;
      } else {
        paragraphs.push(text);
      }
      open = !isHeading;
      first = false;
    }
  }
  return paragraphs.map((text, i) => {
    const id = `${chapterId}-p${i + 1}`;
    return { type: "p", id, sentences: splitSentences(text, lang).map(([start, end], n) => ({ id: `${id}-s${n + 1}`, text: text.slice(start, end) })) };
  });
}
