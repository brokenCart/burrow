import { isSameTitle } from "../chapter-names";
import { isAlwaysShort, isChapterLabel, isForReading } from "../epub/contents";
import type { Chapter } from "../types";

/** A page where something starts, counted from 1, and what the PDF calls it. */
export type Mark = { title: string; page: number };

/** The most pages in one chapter, which is also the most that Sarvam reads at once. */
const MOST = 20;
/** The size of the parts when nothing says where chapters start. */
const PART = 10;

/**
 * Cuts a PDF into chapters at whole pages. Their text is read later, each when it is opened, because
 * every page costs money. A part without a title is called by its pages.
 */
export function planChapters(marks: Mark[], pageCount: number, bookTitle = ""): Chapter[] {
  const starts = new Map<number, string>();
  for (const { title, page } of marks) {
    if (page < 1 || page > pageCount) continue;
    // "Part One" and "Chapter 1" can start on the same page. The chapter's name says more.
    const before = starts.get(page);
    if (before === undefined || (isChapterLabel(title) && !isChapterLabel(before))) starts.set(page, title);
  }
  const inOrder = [...starts].sort(([a], [b]) => a - b);
  // A cover and a title page can be left out, but not a long beginning that the contents forgot.
  if (!inOrder.length || inOrder[0]![0] > PART) inOrder.unshift([1, ""]);

  const parts = inOrder.flatMap(([first, title], i) => {
    const last = (inOrder[i + 1]?.[0] ?? pageCount + 1) - 1;
    // The book's own title, with only a page or two before something else, is its title page.
    const isTitlePage = isSameTitle(title, bookTitle) && i + 1 < inOrder.length && last - first < 2;
    // With this many pages, the book itself must follow the dedication.
    const isMore = isAlwaysShort(title) && last - first >= PART;
    if ((!isForReading(title) && !isMore) || isTitlePage) return [];
    if (isMore) return cut(first, last, PART).map((pages) => ({ title: "", pages }));
    return cut(first, last, title ? MOST : PART).map((pages, n) => ({ title: n ? "" : title, pages }));
  });
  const all = parts.length ? parts : cut(1, pageCount, PART).map((pages) => ({ title: "", pages }));
  return all.map((part, i) => ({ id: `c${i + 1}`, ...part, unread: true, blocks: [] }));
}

/** Parts of about the same size, none with more pages than this. */
function cut(first: number, last: number, most: number): [first: number, last: number][] {
  const count = Math.ceil((last - first + 1) / most);
  const start = (n: number) => first + Math.round((n * (last - first + 1)) / count);
  return Array.from({ length: count }, (_, n) => [start(n), start(n + 1) - 1]);
}

/**
 * The chapter that a page starts, going by its first lines: "Chapter 4" or "अध्याय 4". A page that
 * names several is a list of them.
 */
export function markOnPage(text: string, page: number): Mark | undefined {
  const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
  if (lines.filter(isChapterLabel).length > 1) return undefined;
  const title = lines.slice(0, 4).find((line) => line.length <= 80 && isChapterLabel(line));
  return title && !/[,;।]$/.test(title) ? { title, page } : undefined;
}
