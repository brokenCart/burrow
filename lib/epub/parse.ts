import JSZip from "jszip";
import { chapterNames, isSameTitle } from "../chapter-names";
import { decoded } from "../decoded";
import { withHeading } from "../heading";
import type { Block, Book, Chapter, Sentence, TextRange } from "../types";
import { collapse, type Entry, isAlwaysShort, isChapterLabel, isForReading, isLetter, isName, isOnlyLabel, LONGEST_DEDICATION, numberedLabel, readContents, resolveLink, takeChapterList, withoutPageName, withoutStop } from "./contents";
import { chaptersElsewhere, headingLines, isSetApart, isWikisourcePage, removeExtras, removeWikiLists, removeWikiMarks } from "./extras";
import { bookLanguage, checkedLanguage } from "./language";
import { removeNoteMarks, removePageNumbers } from "./notes";
import { splitSentences } from "./sentences";
import { fixSlips } from "./slips";

/** The browser's DOMParser, or jsdom's when running in Node. */
type DomParser = { parseFromString(source: string, type: DOMParserSupportedType): Document };

export type ParsedEpub = {
  book: Book;
  /** Reads an image by the `src` of an "img" block. */
  readImage(src: string): Promise<Uint8Array>;
};

const BLOCK_TAGS = new Set(
  "address article aside blockquote body dd div dl dt figcaption figure footer h1 h2 h3 h4 h5 h6 header hr li main nav ol p pre section table tbody td th tr ul".split(" "),
);
const SKIP_TAGS = new Set(["script", "style", "head", "template", "nav", "title", "desc", "audio", "video", "iframe"]);

/** The file lists the chapters of a book, but they aren't in it. */
export class MissingTextError extends Error {}

/** After a change to what this returns for a real book, raise READER in reader.ts. */
export async function parseEpub(
  data: ArrayBuffer | Uint8Array,
  bookId: string,
  dom: DomParser = new DOMParser(),
  /** For a book whose language can't be told. */
  chosenLang?: string,
): Promise<ParsedEpub> {
  const zip = await JSZip.loadAsync(data);

  // Some programs leave the codes of a link, such as %20, in the names of the files themselves.
  const fileNames = new Map(Object.keys(zip.files).map((name) => [decoded(name), name]));
  const fileAt = (path: string) => zip.file(path) ?? zip.file(fileNames.get(path) ?? path);
  const readText = async (path: string) => {
    const file = fileAt(path);
    if (!file) throw new Error(`This EPUB is missing a file: ${path}`);
    return file.async("string");
  };

  const container = dom.parseFromString(await readText("META-INF/container.xml"), "text/xml");
  const opfPath = byTag(container, "rootfile")[0]?.getAttribute("full-path");
  if (!opfPath) throw new Error("This EPUB does not say where its contents are.");

  const opf = dom.parseFromString(await readText(opfPath), "text/xml");
  const manifest = new Map(
    byTag(opf, "item").map((item) => [
      item.getAttribute("id"),
      {
        href: item.getAttribute("href") ?? "",
        type: item.getAttribute("media-type") ?? "",
        isContents: item.getAttribute("properties")?.split(/\s+/).includes("nav"),
        isCover: item.getAttribute("properties")?.split(/\s+/).includes("cover-image"),
      },
    ]),
  );

  const title = withoutPageName(textOf(opf, "title") ?? "Untitled");
  const author = textOf(opf, "creator");
  // EPUB 3 marks the cover in the manifest. EPUB 2 names it in the metadata.
  const coverId = byTag(opf, "meta").find((meta) => meta.getAttribute("name") === "cover")?.getAttribute("content");
  const cover = [...manifest.values()].find((item) => item.isCover) ?? manifest.get(coverId ?? null);

  // A book without its own table of contents is still split at its headings.
  const contents = [...manifest.values()].find((item) => item.isContents || /ncx/.test(item.type));
  const contentsPath = contents && resolvePath(opfPath, contents.href);
  const contentsText = contentsPath && (await readText(contentsPath).catch(() => undefined));
  const isNcx = contents && /ncx/.test(contents.type);
  const contentsDoc = contentsText
    ? dom.parseFromString(isNcx ? contentsText : toHtml(contentsText), isNcx ? "text/xml" : "text/html")
    : undefined;
  const entries = contentsDoc ? readContents(contentsDoc, contentsPath!) : [];
  const allEntries = contentsDoc ? readContents(contentsDoc, contentsPath!, true) : [];

  const locked = lockedFiles(dom.parseFromString(await readText("META-INF/encryption.xml").catch(() => "<none/>"), "text/xml"));

  const pages: { doc: Document; path: string }[] = [];
  const read = byTag(opf, "itemref").filter((ref) => ref.getAttribute("linear") !== "no").map((ref) => manifest.get(ref.getAttribute("idref")));
  /** The chapters that Wikisource left out of the file. */
  const missing = new Set<string>();
  for (const [i, item] of read.entries()) {
    // Wikisource can list a page twice: where another one first mentions it, and then in its own place.
    if (!item || !/html/.test(item.type) || read.includes(item, i + 1)) continue;

    const path = resolvePath(opfPath, item.href);
    // A page that is listed but missing is no reason to refuse the rest of the book.
    const source = await readText(path).catch(() => undefined);
    if (source === undefined) continue;
    if (locked.has(path)) throw new Error("This EPUB is copy-protected.");
    const doc = dom.parseFromString(toHtml(source), "text/html");
    // Project Gutenberg's notices and licence are not part of the book.
    for (const notice of doc.querySelectorAll(".pg-boilerplate, #pg-header, #pg-footer")) notice.remove();
    if (isWikisourcePage(doc) || isSetApart(doc)) continue;
    removeExtras(doc);
    for (const chapter of chaptersElsewhere(doc, textOf(opf, "source") ?? "")) missing.add(chapter);
    removeWikiMarks(doc);
    // "CHAPTER I<br/>THE ROAD" is two lines, and not "CHAPTER ITHE ROAD".
    for (const line of doc.querySelectorAll("br")) line.after(" ");
    separateNumbers(doc);
    removeNoteMarks(doc);
    removePageNumbers(doc);
    const isContents = isContentsPage(doc);
    // These come first, because they can say more than "Chapter I".
    entries.unshift(...takeChapterList(doc, path));
    if (isContents) keepOnlyTitle(doc);
    removeWikiLists(doc);
    pages.push({ path, doc });
  }

  if (missing.size >= 5 && missing.size > 2 * pages.length) throw new MissingTextError("This EPUB lists chapters that are not in it.");

  // The start of every page is enough to tell.
  const sample = pages.map(({ doc }) => (doc.body.textContent ?? "").slice(0, 5000)).join("\n");
  const sourceLang = chosenLang ?? checkedLanguage(bookLanguage(textOf(opf, "language")), sample);

  const chaptersFrom = (startsIn: (doc: Document, path: string) => Map<Element, string>) =>
    readChapters(pages.map(({ doc, path }) => readPage(doc, path, startsIn(doc, path), sourceLang, findSections(doc, path, allEntries))), title, author);
  const numbers = numberHeadings(pages.map(({ doc }) => doc), title);
  let drafts = chaptersFrom((doc, path) => findStarts(doc, path, title, entries, numbers));
  // Nobody can find their way in one that long, so it is split wherever there is any kind of heading.
  if (drafts.length === 1 && countSentences(drafts[0]!, sourceLang) > LONGEST_CHAPTER) {
    const split = chaptersFrom((doc, path) => findAllStarts(doc, path, allEntries));
    if (split.length > 2) drafts = split;
  }
  // With nothing to say where chapters start, each page is one.
  if (drafts.length === 0) {
    const withText = pages.filter(({ doc }) => doc.querySelector("p"));
    drafts = readChapters(withText.map(({ doc, path }) => readPage(doc, path, new Map([[doc.body, ""]]), sourceLang, new Map())), title, author);
  }
  const chapters = toChapters(drafts, title, sourceLang);
  if (chapters.length === 0) throw new Error("No readable chapters were found in this EPUB.");

  return {
    book: {
      id: bookId,
      title,
      author,
      sourceLang,
      ...(cover?.type.startsWith("image/") ? { cover: resolvePath(opfPath, cover.href) } : {}),
      chapters,
    },
    async readImage(src) {
      const file = fileAt(src);
      if (!file) throw new Error(`This EPUB is missing an image: ${src}`);
      return file.async("uint8array");
    },
  };
}

/** The files that can't be read without the shop's key. Fonts are often scrambled in a book that isn't protected. */
function lockedFiles(encryption: Document): Set<string> {
  const locked = byTag(encryption, "EncryptedData").filter((data) => {
    const method = [...data.children].find(({ localName }) => localName === "EncryptionMethod")?.getAttribute("Algorithm") ?? "";
    return !/idpf\.org\/2008\/embedding|adobe\.com\/pdf\/enc/.test(method);
  });
  const files = locked.flatMap((data) => [...data.getElementsByTagNameNS("*", "CipherReference")]);
  return new Set(files.map((file) => decoded(file.getAttribute("URI") ?? "")));
}

/** A page that is mostly links, apart from its headings, lists the chapters rather than being one. */
function isContentsPage(doc: Document): boolean {
  const lengthOf = (selector: string) =>
    [...doc.querySelectorAll(selector)].reduce((sum, el) => sum + collapse(el.textContent ?? "").length, 0);
  return lengthOf("a[href]") > (lengthOf("body") - lengthOf("h1, h2, h3")) / 2;
}

/** Such a page can still say which part of the book comes next, such as one play of many. */
function keepOnlyTitle({ body }: Document) {
  const title = [...body.querySelectorAll("h1, h2, h3")].find((heading) => !heading.querySelector("a[href]") && !heading.closest("a[href]"));
  body.replaceChildren(...(title && isForReading(collapse(title.textContent ?? "")) ? [title] : []));
}

/** The first chapter's page may repeat the book's title above the chapter's own heading. */
function findHeading(doc: Document, bookTitle: string): Element | null {
  const [first, second] = doc.querySelectorAll("h1, h2, h3");
  const repeats = first && collapse(first.textContent ?? "").toLowerCase() === bookTitle.toLowerCase();
  return (repeats && second) || first || null;
}

/** Some books only set a number apart by its looks: "1.1" and "The Elements" are two words, and not "1.1The Elements". */
function separateNumbers(doc: Document) {
  for (const part of doc.querySelectorAll("h1 > span, h2 > span, h3 > span, h4 > span")) {
    const next = part.nextSibling;
    if (/\p{Nd}$/u.test(part.textContent ?? "") && /^(?!\p{Ll})\p{L}/u.test(next?.textContent ?? "")) part.after(" ");
  }
}

/** "[ 4 ]" or "IV" */
const isNumber = (text: string) => /^\[?\s*(\p{Nd}{1,3}|[IVXLC]+)\s*\]?\.?$/u.test(text);

/** The kind of heading that numbers the chapters, if most pages start with one. A part's name can then stand above it. */
function numberHeadings(docs: Document[], bookTitle: string): string | undefined {
  const firsts = docs.flatMap((doc) => findHeading(doc, bookTitle) ?? []);
  const numbers = firsts.filter((heading) => isNumber(withoutStop(heading.textContent ?? "")));
  const [first] = numbers;
  return numbers.length > 2 && numbers.length > firsts.length / 2 && numbers.every(({ localName }) => localName === first!.localName)
    ? first!.localName
    : undefined;
}

/** Where the sections of the contents start, for a chapter that is too long to be read whole. */
function findSections(doc: Document, path: string, entries: Entry[]): Map<Element, Pause> {
  const sections = new Map<Element, Pause>();
  for (const { path: page, fragment, label, depth = 1 } of entries) {
    const target = page !== path ? null : fragment ? doc.getElementById(fragment) : doc.body;
    if (target && isForReading(label) && isName(label)) sections.set((fragment && headingAt(doc, target)) || target, { pause: label, level: depth });
  }
  return sections;
}

/** The elements of a page where chapters start, and their titles. */
function findStarts(doc: Document, path: string, bookTitle: string, entries: Entry[], numbers?: string): Map<Element, string> {
  const starts = new Map<Element, string>();
  const titleOf = (heading: Element) =>
    withoutStop(heading.textContent ?? "") || withoutStop(heading.querySelector("img[alt]")?.getAttribute("alt") ?? "");

  const first = findHeading(doc, bookTitle);
  if (first) starts.set(first, titleOf(first));
  for (const heading of doc.querySelectorAll("h1, h2, h3, h4")) {
    // Parts that aren't for reading start here too, so that they can be left out.
    const title = titleOf(heading);
    if (title && (isChapterLabel(title) || !isForReading(title) || (heading.localName === numbers && isNumber(title)))) starts.set(heading, title);
  }
  // The book itself can follow a dedication on the same page, under a smaller heading.
  if ((doc.body.textContent ?? "").length > LONGEST_DEDICATION) {
    const headings = [...doc.querySelectorAll("h1, h2, h3, h4")].filter(titleOf);
    headings.forEach((heading, i) => {
      if (i && isAlwaysShort(titleOf(headings[i - 1]!)) && !starts.has(heading)) starts.set(heading, titleOf(heading));
    });
  }
  const own = entries.filter((entry) => entry.path === path);
  // The only heading can be "Notes", below the chapter. Then the chapter starts where the page does.
  const startsAbove = !!first && own.length === 1 && !own[0]!.fragment && !isSameTitle(own[0]!.label, titleOf(first)) && textAbove(first).length > 200;
  if (startsAbove && !isChapterLabel(titleOf(first))) starts.delete(first);
  for (const entry of own) {
    const target = entry.fragment
      ? doc.getElementById(entry.fragment) ?? doc.querySelector(`[name="${quoted(entry.fragment)}"]`)
      : (!startsAbove && first) || doc.body;
    if (!target) continue;
    const heading = headingAt(doc, target);
    const start = heading ?? target;
    // The contents can name a heading that is empty, or that only says "Contents".
    const title = starts.get(start) ?? (heading ? titleOf(heading) : "");
    starts.set(start, isName(title) ? title : entry.label);
  }
  // Some books only have a plain line such as "भाग 4", and contents that don't list the chapters.
  const isListed = entries.filter(({ label }) => isForReading(label)).length > 1;
  if (!isListed && [...starts.values()].every((title) => !isForReading(title))) {
    for (const line of doc.querySelectorAll("p, div")) {
      const label = withoutStop(line.textContent ?? "");
      if (!line.querySelector("p, div") && isOnlyLabel(label)) starts.set(line, label);
    }
  }
  return starts;
}

function textAbove(element: Element): string {
  const above = element.ownerDocument.createRange();
  above.setStart(element.ownerDocument.body, 0);
  above.setEndBefore(element);
  return collapse(above.toString());
}

/** In sentences, for a chapter that is the whole book. */
const LONGEST_CHAPTER = 800;
const countSentences = ({ content }: Draft, lang: string) =>
  content.reduce((sum, item) => sum + ("run" in item ? splitSentences(item.run.text, lang).length : 0), 0);

/** Every heading of a page, small ones and lines that only look like one included. */
function findAllStarts(doc: Document, path: string, entries: Entry[]): Map<Element, string> {
  const headings = [...doc.querySelectorAll("h1, h2, h3")];
  const starts = new Map<Element, string>();
  for (const line of headings.length > 2 ? headings : headingLines(doc)) {
    const title = withoutStop(line.textContent ?? "");
    if (title) starts.set(line, title);
  }
  if (!starts.size) for (const line of numberLines(doc)) starts.set(line, collapse(line.textContent ?? ""));
  for (const { path: page, fragment, label } of entries) {
    const target = page === path && fragment ? doc.getElementById(fragment) : null;
    const start = target && (headingAt(doc, target) ?? target);
    // The contents can say more than the heading: "190 A Four-Leaved Clover", and not only "190".
    if (start && label.startsWith(starts.get(start) ?? "")) starts.set(start, label);
  }
  return starts;
}

/** Lines with only a number, if they count up from 1 and so must number the chapters. */
function numberLines(doc: Document): Element[] {
  const found: Element[] = [];
  for (const line of doc.querySelectorAll("p, div")) {
    if (collapse(line.textContent ?? "").replace(/\.$/, "") === String(found.length + 1) && !line.querySelector("p, div")) found.push(line);
  }
  return found.length > 2 ? found : [];
}

const quoted = (text: string) => text.replace(/["\\]/g, "\\$&");

/** The heading that a link leads to: around it, in it, or straight after it. */
function headingAt(doc: Document, target: Element): Element | undefined {
  const around = target.closest("h1, h2, h3, h4");
  if (around) return around;
  const next = [...doc.querySelectorAll("h1, h2, h3, h4")].find(
    (heading) => target.compareDocumentPosition(heading) & 4, // comes after it, or is inside it
  );
  if (!next) return undefined;
  const between = doc.createRange();
  between.setStartBefore(target);
  between.setEndBefore(next);
  return between.toString().trim() === "" ? next : undefined;
}

type Run = ReturnType<typeof newRun>;
/**
 * A section of the contents, a small heading, or a line or an ornament between two scenes, where a very
 * long chapter can be split. The lower its level, the more it is worth. Headings come after the contents.
 */
type Pause = { pause: string; level: number };
const HEADING_LEVEL = 100;
type Item = { start: string } | { run: Run } | { src: string; alt?: string } | Pause;
type Content = Exclude<Item, { start: string }>;
/** A chapter before its sentences are split and numbered. */
type Draft = { title: string; content: Content[]; part?: string };

/** Flattens a page into its paragraphs and pictures, and the starts of chapters among them. */
function readPage(doc: Document, path: string, starts: Map<Element, string>, lang: string, sections: Map<Element, Pause>): Item[] {
  const items: Item[] = [];
  let run = newRun();
  const endParagraph = () => {
    run.fixSlips(lang);
    // Skips ornaments such as "* * *".
    if (/[\p{L}\p{N}]/u.test(run.text)) items.push({ run });
    else if (run.text.trim()) items.push({ pause: "", level: 0 });
    run = newRun();
  };

  const visit = (node: Node, emphasised: boolean) => {
    if (node.nodeType === 3) {
      run.add(node.nodeValue ?? "", emphasised);
      return;
    }
    if (node.nodeType !== 1) return;
    const element = node as Element;
    const tag = element.localName;
    if (SKIP_TAGS.has(tag)) return;

    const start = starts.get(element);
    if (start !== undefined) {
      endParagraph();
      items.push({ start });
      const text = withoutStop(element.textContent ?? "");
      if (/^h[1-6]$/.test(tag) || isOnlyLabel(text) || (start && text === start)) return;
    }
    const section = sections.get(element);
    if (section !== undefined && start === undefined) {
      endParagraph();
      items.push(section);
    }
    if (tag === "br") {
      run.endLine(emphasised);
      return;
    }
    if (tag === "img" || tag === "image") {
      const href =
        element.getAttribute("src") ??
        element.getAttribute("href") ??
        element.getAttribute("xlink:href");
      const link = href && resolveLink(path, href);
      if (!link) return;
      endParagraph();
      const alt = element.getAttribute("alt")?.trim();
      items.push({ src: link.path, ...(alt ? { alt } : {}) });
      return;
    }

    const isBlock = BLOCK_TAGS.has(tag);
    if (isBlock) endParagraph();
    if (tag === "hr") items.push({ pause: "", level: 0 });
    // The title of a tip or a note in a box isn't one of the chapter's own headings.
    if (start === undefined && /^h[1-6]$/.test(tag) && !element.closest("aside, table, figure, blockquote")) items.push({ pause: withoutStop(element.textContent ?? ""), level: HEADING_LEVEL + Number(tag[1]) });
    for (const child of element.childNodes) {
      visit(child, emphasised || tag === "em" || tag === "i");
    }
    if (isBlock) endParagraph();
  };
  visit(doc.body, false);
  endParagraph();
  return items;
}

/** Puts the pages together into chapters, which can begin and end in the middle of a page. */
function readChapters(pages: Item[][], bookTitle: string, author?: string): Draft[] {
  const drafts: Draft[] = [];
  /** What a book says about itself on a page of its own, before its first chapter. */
  const notes: Content[] = [];
  for (const items of pages) {
    const isStart = (item: Item): item is { start: string } => "start" in item;
    const firstStart = items.findIndex(isStart);
    const before = (firstStart < 0 ? items : items.slice(0, firstStart)) as Content[];
    // Text at the top of a page carries on the last chapter, unless it is only a label such as "Chapter 1".
    const opensBook = !drafts.length && isForeword(before);
    const carriesOn = firstStart < 0 || opensBook || isProse(before);
    if (opensBook) drafts.push({ title: "", content: before });
    else if (!drafts.length || isList(drafts.at(-1)!.title)) notes.push(...before.filter(isNote));
    else if (carriesOn) drafts.at(-1)!.content.push(...before);
    if (firstStart < 0) continue;

    /** A chapter's picture can come above its heading. */
    let above = carriesOn ? [] : before.filter((item) => "src" in item);
    /** "Chapter I" can be a heading of its own, above the one with the title. */
    let label = "";
    for (const item of items.slice(firstStart)) {
      if (!isStart(item)) {
        drafts.at(-1)!.content.push(item);
        continue;
      }
      const last = drafts.at(-1);
      if (last && last.content.every((item) => "pause" in item) && /^\S+ \S+$/.test(last.title) && isChapterLabel(last.title) && !isChapterLabel(item.start)) {
        label = `${last.title} `;
      }
      drafts.push({ title: label + item.start, content: isForReading(item.start) ? [...notes.splice(0), ...above] : above });
      above = [];
      label = "";
    }
  }

  return joinRepeats(withParts(withoutWholeBook(drafts), bookTitle), bookTitle, author);
}

function toChapters(drafts: Draft[], bookTitle: string, lang: string): Chapter[] {
  const titles = drafts.map(({ title }) => title);
  const isNumbered = chapterNames(titles).some(({ number, title }, i) => number !== i + 1 || title !== titles[i]);
  return drafts.flatMap((draft) => splitLong(draft, bookTitle, lang, isNumbered)).map(({ title, content, part }, index) => {
    // Wikisource can name a chapter "The Book/The Chapter".
    const name = title.startsWith(`${bookTitle}/`) ? title.slice(bookTitle.length + 1) : title;
    return withHeading({ ...toChapter(`c${index + 1}`, name, content, lang), ...(part ? { part } : {}) });
  });
}

/** Whether someone wrote what comes before the first chapter, and it isn't only what every book has there. */
function isForeword(content: Content[]): boolean {
  const lines = linesOf({ title: "", content });
  return isForReading(lines[0] ?? "") && countWritten(lines, 200) > 2;
}

/** In sentences. A chapter longer than the first is split, into scenes that are at least as long as the second. */
const VERY_LONG = 1500;
const LONG_ENOUGH = 300;
/** How long the parts are if nothing in the text says where to split it. */
const EVEN = 500;
const SHORT = 20;

/** How many sentences come before each item, and after the last one. */
function countBefore(content: Content[], lang: string): number[] {
  const counts = [0];
  for (const item of content) counts.push(counts.at(-1)! + ("run" in item ? splitSentences(item.run.text, lang).length : 0));
  return counts;
}

/**
 * Splits a very long chapter at its own small headings, or else between its scenes, and what is
 * still very long at the ends of paragraphs. Its title then names the part of the book that these
 * are in. Parts without a name are counted, but in a book that numbers its chapters itself they are
 * called "1/3", so that they don't shift those numbers.
 */
function splitLong(draft: Draft, bookTitle: string, lang: string, isNumbered: boolean): Draft[] {
  if (countBefore(draft.content, lang).at(-1)! <= VERY_LONG) return [draft];
  const pieces = (draft.part ? [draft] : splitAtPauses(draft, lang)).map((piece) => ({ piece, parts: splitEvenly(piece.content, lang) }));
  const all = pieces.flatMap(({ piece, parts }) =>
    parts.map((content, i) => ({ title: parts.length > 1 && piece.title ? `${piece.title} (${i + 1}/${parts.length})` : piece.title, content })),
  );
  if (all.length === 1) return [draft];
  const part = draft.part ?? (isSameTitle(draft.title, bookTitle) ? undefined : draft.title || undefined);
  return all.map(({ title, content }, i) => ({ title: title || (isNumbered ? `${i + 1}/${all.length}` : ""), content, part }));
}

/** The pieces have no titles if they are scenes. A chapter that has too few of both comes back whole, without its own title. */
function splitAtPauses({ title, content, part }: Draft, lang: string): Draft[] {
  const before = countBefore(content, lang);
  const total = before.at(-1)!;
  const headings = content.filter((item): item is Pause => "pause" in item && !!item.pause);
  const levels = [...new Set(headings.map((heading) => heading.level))].sort((a, b) => a - b);
  const level = levels.find((n) => {
    const found = headings.filter((heading) => heading.level === n).length;
    // The contents can list every song of a book, and those are too short to be chapters.
    return found > 2 && (n > HEADING_LEVEL || total / found >= SHORT);
  });
  const hasLevel = level !== undefined;
  const isHeading = (item: Content) => "pause" in item && item.level === level && !!item.pause;
  /** "The End" can have nothing after it but its own line, and is then no chapter. */
  const hasMore = ({ pause }: Pause, i: number) => content.slice(i + 1).some((item) => "run" in item && withoutStop(item.run.text) !== pause);
  const pieces: Draft[] = [{ title: "", content: [] }];
  let from = 0;
  content.forEach((item, i) => {
    const last = pieces.at(-1)!;
    const isEnough = hasLevel ? hasText(last) : before[i]! - from >= LONG_ENOUGH && total - before[i]! >= LONG_ENOUGH;
    const isHere = "pause" in item && (!hasLevel || (isHeading(item) && hasMore(item, i)));
    if (isHere && isEnough) {
      pieces.push({ title: hasLevel ? item.pause : "", content: [] });
      from = before[i]!;
    } else if (isHere && hasLevel && !last.title) last.title = item.pause;
    // The heading is the title now, and not text.
    else if (!("run" in item && last.title && !hasText(last) && withoutStop(item.run.text) === last.title)) last.content.push(item);
  });
  const [opening, next] = pieces;
  if (hasLevel && next && !opening!.title) {
    // A line or two before the first heading are no chapter.
    if (before[content.findIndex(isHeading)]! < SHORT) {
      next.content.unshift(...opening!.content);
      pieces.shift();
    } else opening!.title = title;
  }
  return pieces.length > 2 ? pieces : [{ title: "", content, part }];
}

/** Splits a very long text at the ends of paragraphs, into parts of about the same length. */
function splitEvenly(content: Content[], lang: string): Content[][] {
  const before = countBefore(content, lang);
  const total = before.at(-1)!;
  if (total <= VERY_LONG) return [content];
  const size = total / Math.round(total / EVEN);
  const parts: Content[][] = [[]];
  content.forEach((item, i) => {
    // An ornament or a picture after the last sentence is no part of its own.
    if (before[i]! >= size * parts.length - 0.5 && before[i]! < total) parts.push([]);
    parts.at(-1)!.push(item);
  });
  return parts;
}

const hasText = ({ content }: Draft) => content.some((item) => "run" in item);

/**
 * A heading with nothing under it can name a part of the book, such as one play of many. That is
 * only worth telling if the parts have chapters with the same names or numbers.
 */
function withParts(drafts: Draft[], bookTitle: string): Draft[] {
  const groups: { part?: string; drafts: Draft[] }[] = [{ drafts: [] }];
  for (const draft of drafts) {
    const { title } = draft;
    if (hasText(draft)) groups.at(-1)!.drafts.push(draft);
    else if (title && isForReading(title) && !isChapterLabel(title) && !isSameTitle(title, bookTitle)) {
      groups.push({ part: /^by\s/i.test(title) || !isName(title) ? undefined : title, drafts: [] });
    }
  }
  const numberOf = ({ title }: Draft) => numberedLabel(title)?.number.toLowerCase();
  const isSame = (a: Draft, b: Draft) => (numberOf(a) ?? numberOf(b) ? numberOf(a) === numberOf(b) : isSameTitle(a.title, b.title));
  const isShared = (draft: Draft) => groups.filter((group) => group.drafts.some((other) => isSame(other, draft))).length > 1;
  const isTold = groups.some(({ part, drafts: group }) => part && group.some(isShared));
  return groups.flatMap(({ part, drafts: group }) => {
    if (!part || !isTold) return group;
    // What follows the last of those can be outside the part, and so is a second "Act I".
    const again = group.findIndex((draft, i) => draft.title && group.findIndex((other) => isSame(other, draft)) < i);
    const own = again < 0 ? group : group.slice(0, again);
    // A part can have numbers that no other one has.
    const last = own.findLastIndex((draft) => isShared(draft) || numberOf(draft) !== undefined);
    return group.map((draft, i) => (i <= last ? { ...draft, part } : draft));
  });
}

/** The most text, in characters, that can stand between a title and the same title printed again. */
const LONGEST_OPENING = 1000;

/**
 * Some books print a title twice: above a poem or picture, and again above the text.
 * The two are one chapter. The book's own title does the same: first on its title page,
 * which is not for reading, and then above whatever opens the first chapter.
 */
function joinRepeats(drafts: Draft[], bookTitle: string, author?: string): Draft[] {
  const titlePage = drafts.find(({ title }) => isSameTitle(title, bookTitle));
  const readable = drafts.filter(hasText).flatMap((draft) => {
    if (isForReading(draft.title) || isLetter(draft.title, lengthOf(draft.content))) return [draft];
    return isAlwaysShort(draft.title) && lengthOf(draft.content) > LONGEST_DEDICATION ? [{ ...draft, title: "" }] : [];
  });
  const withText = readable.filter((draft, index) => index > 0 || !isOpeningPage(draft, readable.slice(1), bookTitle));
  // It can come after a page with only the title.
  const chapters = withText.filter((draft, index) => index > 1 || !isTitlePage(draft, author));
  const forReading = chapters.length ? chapters : withText;
  const joined: Draft[] = [];
  // A page that is left out can still say a word about the book.
  let opening: Content[] = readable.length > withText.length ? readable[0]!.content.filter(isNote) : [];
  forReading.forEach((draft, index) => {
    const { title, content, part } = draft;
    const next = forReading[index + 1];
    const opensNext = next && lengthOf(content) <= LONGEST_OPENING && [next.title, bookTitle].some((other) => isSameTitle(title, other));
    if (!opensNext) {
      const own = isSameTitle(title, bookTitle) ? withoutTitlePage(content) : content;
      joined.push({ title, content: [...opening, ...own], part });
      opening = [];
    } else {
      opening.push(...(draft === titlePage ? content.filter(isNote) : content));
    }
  });
  return joined;
}

/** Some books say a word about themselves under their title, as "Dracula" does. */
function isNote(item: Content): boolean {
  if (!("run" in item) || item.run.text.length <= 200 || [LICENCE, PUBLISHER, SITE].some((pattern) => pattern.test(item.run.text))) return false;
  // Most words of a list, such as "Chapter: I., II., III.", have a capital.
  const words = item.run.text.match(/\p{L}[\p{L}\p{M}]*/gu) ?? [];
  return words.filter((word) => /^\p{Lu}/u.test(word)).length < words.length / 2;
}
const isList = (title: string) => /^((table|list) of )?(contents|illustrations|chapters|plates)\W*$/i.test(title);

const lengthOf = (content: Content[]) => content.reduce((sum, item) => sum + ("run" in item ? item.run.text.length : 0), 0);

/** A page with little more than "by Mary Shelley", or only the name, is not a chapter. */
function isTitlePage({ title, content }: Draft, author = ""): boolean {
  const names = author.match(/[\p{L}\p{M}]{3,}/gu) ?? [];
  const isByline = (line: string) => /^by\s/i.test(line) && names.some((name) => line.toLowerCase().includes(name.toLowerCase()));
  return isByline(title) || (lengthOf(content) < 200 && isSameTitle(title, author)) || (lengthOf(content) < 200 && content.some((item) => "run" in item && isByline(item.run.text)));
}

const linesOf = ({ content }: Draft) => content.flatMap((item) => ("run" in item ? [item.run.text] : []));

/** Those who typed the book can say so at the front, with a link to their site. */
const SITE = /https?:\/\//;
const LICENCE = /creativecommons\.org|public domain|copyright|©|\bISBN\b|all rights reserved/i;

/** Paragraphs longer than this that aren't about the rights to the book. */
const countWritten = (lines: string[], length: number) => lines.filter((line) => line.length > length && !LICENCE.test(line)).length;

/**
 * A page with the book's licence or a list of its chapters comes before the first one. If someone
 * wrote more than that on it, such as a foreword, it is kept.
 */
function isOpeningPage(draft: Draft, others: Draft[], bookTitle: string): boolean {
  const lines = linesOf(draft);
  if (others.length < 3 || countWritten(lines, 200) > 2) return false;
  if (isSameTitle(draft.title, bookTitle) && lines.some((line) => LICENCE.test(line))) return true;
  const listed = others.filter(({ title }) => lines.some((line) => isSameTitle(line, title)));
  return !countWritten(lines, 100) && listed.length >= Math.max(3, others.length / 2);
}

/**
 * Some files have the whole book on one page, and then each chapter again on its own. The chapters
 * can stop before the book does, so the rest of that page is kept, as the last chapter.
 */
function withoutWholeBook(drafts: Draft[]): Draft[] {
  const isLong = (line: string) => line.length > 60;
  const whole = drafts.slice(0, 3).find((draft) => linesOf(draft).filter(isLong).length >= 50);
  if (!whole || drafts.length < 4) return drafts;
  const others = drafts.filter((draft) => draft !== whole);
  const lines = new Set(others.flatMap(linesOf).filter(isLong));
  const isRepeated = (item: Content) => "run" in item && lines.has(item.run.text);
  const end = whole.content.findLastIndex(isRepeated) + 1;
  const before = whole.content.slice(0, end).filter((item) => "run" in item && isLong(item.run.text));
  if (before.length < 50 || before.filter(isRepeated).length < 0.98 * before.length) return drafts;

  const rest = whole.content.slice(end).filter((item) => !("pause" in item));
  if (lengthOf(rest) < 200) return others;
  const [first] = rest;
  const title = first && "run" in first && first.run.text.length < 80 ? withoutStop(first.run.text) : "";
  const written = new Set(linesOf(whole).filter(isLong));
  const last = others.findLastIndex((draft) => linesOf(draft).some((line) => written.has(line)));
  return [...others.slice(0, last + 1), { title, content: title ? rest.slice(1) : rest }, ...others.slice(last + 1)];
}

const PUBLISHER = /^(first )?(published|printed)\b|^copyright\b|^all rights reserved|©/i;

/**
 * A short book can be one story straight after its title page, all under one heading.
 * Leaves out the title page's lines, from "By" to the publisher's last one, but not its pictures.
 */
function withoutTitlePage(content: Content[]): Content[] {
  const firstLong = content.findIndex((item) => "run" in item && item.run.text.length > 150);
  const top = content.slice(0, firstLong < 0 ? undefined : firstLong).slice(0, 20);
  const last = top.findLastIndex((item) => "run" in item && PUBLISHER.test(item.run.text));
  const rest = content.filter((item, index) => index > last || "src" in item);
  return rest.some((item) => "run" in item) ? rest : content;
}

/** Ends like a sentence, and is not "CHAPTER 1." or "PART ONE." */
const isProse = (content: Content[]) => {
  const text = content.map((item) => ("run" in item ? item.run.text : "")).join(" ").trim();
  const allCapitals = /\p{Lu}/u.test(text) && !/\p{Ll}/u.test(text);
  return /[.!?।…]["'”’)]*$/.test(text) && !allCapitals && !isChapterLabel(text);
};

function toChapter(id: string, title: string, content: Content[], lang: string): Chapter {
  let paragraphs = 0;
  let images = 0;
  const blocks = content.flatMap((item): Block[] => {
    if ("pause" in item) return [];
    if ("src" in item) return [{ type: "img", id: `${id}-i${++images}`, ...item }];
    const paragraph = `${id}-p${++paragraphs}`;
    return [{ type: "p", id: paragraph, sentences: toSentences(item.run, paragraph, lang) }];
  });
  return { id, title, blocks };
}

/** Collects a paragraph's text, collapsing spaces and noting which parts are emphasised. */
function newRun() {
  let text = "";
  let emphasis: TextRange[] = [];
  /** Where new lines start. */
  let lines: number[] = [];
  return {
    get text() {
      return text;
    },
    get emphasis() {
      return emphasis;
    },
    get lines() {
      return lines;
    },
    /** For when all of the text is there, since a slip can lie across two of its pieces. */
    fixSlips(lang: string) {
      const fixed = fixSlips(text, lang);
      text = fixed.text;
      emphasis = emphasis.map(([start, end]): TextRange => [fixed.moved(start), fixed.moved(end)]);
      lines = lines.map(fixed.moved);
    },
    endLine(emphasised: boolean) {
      this.add(" ", emphasised);
      if (text && lines.at(-1) !== text.length) lines.push(text.length);
    },
    add(raw: string, emphasised: boolean) {
      let piece = raw.replace(/\s+/g, " ");
      if (text === "" || text.endsWith(" ")) piece = piece.trimStart();
      if (!piece) return;
      const start = text.length;
      text += piece;
      if (!emphasised) return;
      const last = emphasis.at(-1);
      if (last && last[1] === start) last[1] = text.length;
      else emphasis.push([start, text.length]);
    },
  };
}

function toSentences(run: Run, paragraphId: string, lang: string): Sentence[] {
  const ranges = splitSentences(run.text, lang);
  return ranges.map(([start, end], index) => {
    // A line can end inside a sentence, or between it and the next one.
    const next = ranges[index + 1]?.[0] ?? end - 1;
    const breaks = run.lines.filter((at) => at > start && (at < end || at <= next)).map((at) => Math.min(at, end) - start);
    const emphasis = run.emphasis
      .map(([a, b]): TextRange => [Math.max(a, start) - start, Math.min(b, end) - start])
      .filter(([a, b]) => b > a);
    return {
      id: `${paragraphId}-s${index + 1}`,
      text: run.text.slice(start, end),
      ...(emphasis.length > 0 ? { emphasis } : {}),
      ...(breaks.length > 0 ? { breaks } : {}),
    };
  });
}

/**
 * EPUB pages are XHTML but often malformed, so they are read with the forgiving
 * HTML parser. It ignores self-closing syntax, which would let an empty
 * <title/> or <a id="x"/> swallow the text after it. Soft hyphens only say where a
 * word may be split, and would keep it from being found or read aloud as one word.
 */
function toHtml(xhtml: string): string {
  return xhtml
    .replace(/^\uFEFF?\s*<\?xml[^>]*\?>/, "")
    .replace(/\u00AD|&(shy|#173|#xad);/gi, "")
    .replace(SELF_CLOSED, (tag, name: string, rest = "") => (NEVER_CLOSED.has(name.toLowerCase()) ? tag : `<${name}${rest}></${name}>`));
}

const SELF_CLOSED = /<([a-z][\w:.-]*)(\s[^<>]*)?\/>/gi;
/** The elements that are always empty in HTML, and have no closing tag. */
const NEVER_CLOSED = new Set("area base br col embed hr img image input link meta param source track wbr".split(" "));

const byTag = (doc: Document, name: string) => [...doc.getElementsByTagNameNS("*", name)];

const textOf = (doc: Document, name: string) =>
  collapse(byTag(doc, name)[0]?.textContent ?? "") || undefined;

const resolvePath = (from: string, href: string) => resolveLink(from, href)?.path ?? href;
