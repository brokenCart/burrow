import { decoded } from "../decoded";

/** A place where a chapter may start: a page, or an element in it, and what the contents call it. */
export type Entry = { path: string; fragment: string; label: string; depth?: number };

/** "Chapter" in the languages Burrow reads. */
const CHAPTER_WORDS = "chapter|अध्याय|प्रकरण|অধ্যায়|அத்தியாயம்|అధ్యాయం|ಅಧ್ಯಾಯ|അധ്യായം|પ્રકરણ|ਅਧਿਆਇ|ଅଧ୍ୟାୟ";
/** "Part" in Indian languages, which many of their books use for a chapter. */
const PART_WORDS = "भाग|परिच्छेद|ভাগ|পরিচ্ছেদ|பகுதி|భాగం|ಭಾಗ|ഭാഗം|ભાગ|ਭਾਗ|ଭାଗ";

/** Headings and links such as "Chapter IV". */
const CHAPTER = new RegExp(`^(${CHAPTER_WORDS})\\s+\\S`, "i");
export const isChapterLabel = (text: string) => text.length < 120 && CHAPTER.test(text);

/** "Chapter IV The Road", taken apart into its number and its title. A part has to be only a number. */
const NUMBERED = new RegExp(
  `^(?:(?:${CHAPTER_WORDS})\\s+(\\p{Nd}+|[ivxlc]+)(?![\\p{L}\\p{M}\\p{N}])[\\s.:–—-]*(.*)|(?:${PART_WORDS})\\s*[-–—]?\\s*(\\p{Nd}+)[\\s.:।–—-]*)$`,
  "iu",
);
/** "The New Flood - Chapter 4", where the name of a part comes first. */
const NUMBERED_LAST = new RegExp(`^(.*[^\\s:–—-])\\s*[:–—-]\\s*(?:${CHAPTER_WORDS})\\s+(\\p{Nd}+|[ivxlc]+)\\.?$`, "iu");
export function numberedLabel(text: string): { number: string; title: string } | undefined {
  const line = collapse(text);
  const [, chapter, title, part] = line.match(NUMBERED) ?? [];
  if (chapter ?? part) return { number: (chapter ?? part)!, title: title ?? "" };
  const [, name, last] = line.match(NUMBERED_LAST) ?? [];
  return last ? { number: last, title: name! } : undefined;
}
/** A line that is only "Chapter 4" or "भाग 4". */
export const isOnlyLabel = (text: string) => text.length < 60 && numberedLabel(text)?.title === "";

/** Parts of a book that are not for reading, and that nobody should spend a chapter on. */
const NOT_READING =
  /^(start|(half[- ]?)?title( ?page)?|cover( page)?|copyright.*|colophon|imprint|dedications?|also by.*|by the same author|praise for.*|((table|list) of )?(contents|chapters|illustrations|plates)|list of (figures|tables)|(original )?transcriber.{0,2}s?.? notes?|licen[cs]e|(\w+ )?edition|publisher|contributors|index|about the publishers?|(a )?note on the type|newsletter.*|safari\W+books online|how to contact us)\W*$/i;
export const isForReading = (title: string) => !NOT_READING.test(title);
/**
 * A dedication or a title page is never long. If it seems to be, the book itself follows under the
 * same heading. An index, a licence or a list can be long.
 */
export const isAlwaysShort = (title: string) =>
  !isForReading(title) && !/index|contents|list|chapters|illustrations|plates|licen[cs]e|copyright|contributors|transcriber/i.test(title);
/** "Contents", "Cover" and "Sources" in Indian languages. They say nothing about the text that follows them. */
const NO_NAME =
  /^(अनुक्रम(णिका)?|(विषय[- ]?)?सूची|সূচী?ি?(পত্র)?|বিষয়সূচি|பொருளடக்கம்|உள்ளடக்கம்|విషయ ?సూచిక|ముఖపత్రం|మూలాలు|ಪರಿವಿಡಿ|ವಿಷಯ ?ಸೂಚಿ(ಕೆ)?|ഉള്ളടക്കം|വിഷയ ?സൂചിക|અનુક્રમ(ણિકા)?|ਤਤਕਰਾ|ਸੂਚੀ|ସୂଚୀ?ି?(ପତ୍ର)?|ଏଥିରେ ଅଛି)[\s:।.-]*$/u;
export const isName = (title: string) => title !== "" && !NO_NAME.test(title);

/** Wikisource can add the name of a book's first page to its title: "The Book — Contents". */
export function withoutPageName(bookTitle: string): string {
  const [, name, page] = bookTitle.match(/^(.+?) — (.+)$/) ?? [];
  return name && page && (!isName(page) || page.startsWith(name)) ? name : bookTitle;
}
/** In characters. */
export const LONGEST_DEDICATION = 20_000;
/** A dedication can also be a whole letter, such as the one that opens "The Prince". */
export const isLetter = (title: string, length: number) =>
  /^dedications?\W*$/i.test(title) && length > 1000 && length <= LONGEST_DEDICATION;

/** Also takes out marks for the direction of text, which can't be seen. */
export const collapse = (text: string) => text.replace(/[\u200E\u200F]/g, "").replace(/\s+/g, " ").trim();
/** Old books end their headings with a full stop. */
export const withoutStop = (text: string) => collapse(text).replace(/(?<=\p{L}{3})\.$/u, "");
const textOf = (node: Node | null | undefined) => collapse(node?.textContent ?? "");

/** Returns undefined for links that leave the book, or that make no sense. */
export function resolveLink(from: string, href: string): { path: string; fragment: string } | undefined {
  if (/^[a-z][a-z\d+.-]*:/i.test(href)) return undefined;
  try {
    const url = new URL(href, `epub:///${from.split("/").map(encodeURIComponent).join("/")}`);
    return { path: decoded(url.pathname).replace(/^\/+/, ""), fragment: decoded(url.hash.slice(1)) };
  } catch {
    return undefined;
  }
}

/**
 * Reads the EPUB's own table of contents: nav in EPUB 3, or toc.ncx in EPUB 2.
 * Entries inside others are often sections of a chapter, so they only count if they
 * are chapters themselves, as when a book is divided into parts, or if all of them are asked for.
 */
export function readContents(doc: Document, path: string, all = false): Entry[] {
  const entries: Entry[] = [];
  const add = (href: string | null | undefined, label: string, depth: number) => {
    const target = href && resolveLink(path, href);
    if (target && label && (all || depth === 1 || isChapterLabel(label))) entries.push({ ...target, label: withoutPageName(label), depth });
  };

  const depthIn = (element: Element, name: string) => {
    let depth = 0;
    for (let at: Element | null = element; at; at = at.parentElement) if (at.localName === name) depth++;
    return depth;
  };
  for (const point of doc.getElementsByTagNameNS("*", "navPoint")) {
    const child = (name: string) => [...point.children].find((element) => element.localName === name);
    add(child("content")?.getAttribute("src"), textOf(child("navLabel")), depthIn(point, "navPoint"));
  }
  const navs = [...doc.querySelectorAll("nav")];
  const nav = navs.find((element) => /\btoc\b/.test(element.getAttribute("epub:type") ?? "")) ?? navs[0];
  for (const link of nav?.querySelectorAll("a[href]") ?? []) {
    add(link.getAttribute("href"), textOf(link), depthIn(link, "li"));
  }
  return entries;
}

/**
 * Finds a list of chapters printed in the book itself, which can name chapters that the
 * EPUB's own contents leave out. Takes the list away, because it is not text to read.
 */
export function takeChapterList(doc: Document, path: string): Entry[] {
  const links = [...doc.querySelectorAll("a[href]")].filter((link) => isChapterLabel(textOf(link)) && startsLine(link));
  // One or two are only mentions of another chapter.
  if (links.length < 3) return [];
  const entries = links.flatMap((link) => {
    const target = resolveLink(path, link.getAttribute("href")!);
    return target ? [{ ...target, label: lineOf(link) }] : [];
  });
  for (const link of links) {
    const holder = link.closest("li, tr, p, div");
    if (holder && textOf(holder).length < 200 * holder.querySelectorAll("a[href]").length) holder.remove();
  }
  return entries;
}

/** Whether a link comes first in its line. In "as we saw in Chapter 4" it doesn't, and that is no list. */
function startsLine(link: Element): boolean {
  const holder = link.closest("li, tr, p, div, body")!;
  const before = link.ownerDocument.createRange();
  before.setStart(holder, 0);
  before.setEndBefore(link);
  const lines = [...holder.querySelectorAll("br")].filter((line) => line.compareDocumentPosition(link) & 4);
  if (lines.length) before.setStartAfter(lines.at(-1)!);
  return !/[\p{L}\p{N}]/u.test(before.toString());
}

/** The whole line that a link is in, such as "CHAPTER I.—The Cyclone", without a page number. */
function lineOf(link: Element): string {
  let line = link.closest("li, tr")?.textContent ?? "";
  if (!line) {
    line = link.textContent ?? "";
    for (let next = link.nextSibling; next && !["br", "a"].includes((next as Element).localName); next = next.nextSibling) {
      line += next.textContent;
    }
  }
  return withoutStop(collapse(line).replace(/(\S+ \S+.*?)[\s.…]+\d{1,3}$/, "$1"));
}
