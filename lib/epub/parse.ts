import JSZip from "jszip";
import { isSameTitle } from "../chapter-names";
import { decoded } from "../decoded";
import { withHeading } from "../heading";
import type { Block, Book, Chapter, Sentence, TextRange } from "../types";
import { collapse, type Entry, isChapterLabel, isForReading, isOnlyLabel, readContents, resolveLink, takeChapterList, withoutStop } from "./contents";
import { isWikisourcePage, removeExtras } from "./extras";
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
const SKIP_TAGS = new Set(["script", "style", "head", "template", "nav", "title", "desc"]);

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

  const title = textOf(opf, "title") ?? "Untitled";
  const author = textOf(opf, "creator");
  // EPUB 3 marks the cover in the manifest. EPUB 2 names it in the metadata.
  const coverId = byTag(opf, "meta").find((meta) => meta.getAttribute("name") === "cover")?.getAttribute("content");
  const cover = [...manifest.values()].find((item) => item.isCover) ?? manifest.get(coverId ?? null);

  // A book without its own table of contents is still split at its headings.
  const contents = [...manifest.values()].find((item) => item.isContents || /ncx/.test(item.type));
  const contentsPath = contents && resolvePath(opfPath, contents.href);
  const contentsText = contentsPath && (await readText(contentsPath).catch(() => undefined));
  const isNcx = contents && /ncx/.test(contents.type);
  const entries = contentsText
    ? readContents(dom.parseFromString(isNcx ? contentsText : toHtml(contentsText), isNcx ? "text/xml" : "text/html"), contentsPath!)
    : [];

  const locked = lockedFiles(dom.parseFromString(await readText("META-INF/encryption.xml").catch(() => "<none/>"), "text/xml"));

  const pages: { doc: Document; path: string }[] = [];
  for (const ref of byTag(opf, "itemref")) {
    if (ref.getAttribute("linear") === "no") continue;
    const item = manifest.get(ref.getAttribute("idref"));
    if (!item || !/html/.test(item.type)) continue;

    const path = resolvePath(opfPath, item.href);
    // A page that is listed but missing is no reason to refuse the rest of the book.
    const source = await readText(path).catch(() => undefined);
    if (source === undefined) continue;
    if (locked.has(path)) throw new Error("This EPUB is copy-protected.");
    const doc = dom.parseFromString(toHtml(source), "text/html");
    // Project Gutenberg's notices and licence are not part of the book.
    for (const notice of doc.querySelectorAll(".pg-boilerplate, #pg-header, #pg-footer")) notice.remove();
    if (isWikisourcePage(doc)) continue;
    removeExtras(doc);
    // "CHAPTER I<br/>THE ROAD" is two lines, and not "CHAPTER ITHE ROAD".
    for (const line of doc.querySelectorAll("br")) line.after(" ");
    removeNoteMarks(doc);
    removePageNumbers(doc);
    const isContents = isContentsPage(doc);
    // These come first, because they can say more than "Chapter I".
    entries.unshift(...takeChapterList(doc, path));
    if (!isContents) pages.push({ path, doc });
  }

  // The start of every page is enough to tell.
  const sample = pages.map(({ doc }) => (doc.body.textContent ?? "").slice(0, 5000)).join("\n");
  const sourceLang = chosenLang ?? checkedLanguage(bookLanguage(textOf(opf, "language")), sample);

  let chapters = readChapters(
    pages.map(({ doc, path }) => readPage(doc, path, findStarts(doc, path, title, entries), sourceLang)),
    sourceLang,
    title,
    author,
  );
  // With nothing to say where chapters start, each page is one.
  if (chapters.length === 0) {
    const withText = pages.filter(({ doc }) => doc.querySelector("p"));
    chapters = readChapters(withText.map(({ doc, path }) => readPage(doc, path, new Map([[doc.body, ""]]), sourceLang)), sourceLang, title, author);
  }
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

/** The first chapter's page may repeat the book's title above the chapter's own heading. */
function findHeading(doc: Document, bookTitle: string): Element | null {
  const [first, second] = doc.querySelectorAll("h1, h2, h3");
  const repeats = first && collapse(first.textContent ?? "").toLowerCase() === bookTitle.toLowerCase();
  return (repeats && second) || first || null;
}

/** The elements of a page where chapters start, and their titles. */
function findStarts(doc: Document, path: string, bookTitle: string, entries: Entry[]): Map<Element, string> {
  const starts = new Map<Element, string>();
  const titleOf = (heading: Element) =>
    withoutStop(heading.textContent ?? "") || withoutStop(heading.querySelector("img[alt]")?.getAttribute("alt") ?? "");

  const first = findHeading(doc, bookTitle);
  if (first) starts.set(first, titleOf(first));
  for (const heading of doc.querySelectorAll("h1, h2, h3, h4")) {
    // Parts that aren't for reading start here too, so that they can be left out.
    const title = titleOf(heading);
    if (title && (isChapterLabel(title) || !isForReading(title))) starts.set(heading, title);
  }
  for (const entry of entries) {
    if (entry.path !== path) continue;
    const target = entry.fragment
      ? doc.getElementById(entry.fragment) ?? doc.querySelector(`[name="${quoted(entry.fragment)}"]`)
      : first ?? doc.body;
    if (!target) continue;
    const heading = headingAt(doc, target);
    const start = heading ?? target;
    if (!starts.has(start)) starts.set(start, (heading && titleOf(heading)) || entry.label);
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
type Item = { start: string } | { run: Run } | { src: string; alt?: string };
type Content = Exclude<Item, { start: string }>;
/** A chapter before its sentences are split and numbered. */
type Draft = { title: string; content: Content[] };

/** Flattens a page into its paragraphs and pictures, and the starts of chapters among them. */
function readPage(doc: Document, path: string, starts: Map<Element, string>, lang: string): Item[] {
  const items: Item[] = [];
  let run = newRun();
  const endParagraph = () => {
    run.fixSlips(lang);
    // Skips ornaments such as "* * *".
    if (/[\p{L}\p{N}]/u.test(run.text)) items.push({ run });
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
      if (/^h[1-6]$/.test(tag) || isOnlyLabel(element.textContent ?? "")) return;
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
function readChapters(pages: Item[][], lang: string, bookTitle: string, author?: string): Chapter[] {
  const drafts: Draft[] = [];
  for (const items of pages) {
    const isStart = (item: Item): item is { start: string } => "start" in item;
    const firstStart = items.findIndex(isStart);
    const before = (firstStart < 0 ? items : items.slice(0, firstStart)) as Content[];
    // Text at the top of a page carries on the last chapter, unless it is only a label such as "Chapter 1".
    const carriesOn = firstStart < 0 || isProse(before);
    if (carriesOn) drafts.at(-1)?.content.push(...before);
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
      if (last && last.content.length === 0 && /^\S+ \S+$/.test(last.title) && isChapterLabel(last.title) && !isChapterLabel(item.start)) {
        label = `${last.title} `;
      }
      drafts.push({ title: label + item.start, content: above });
      above = [];
      label = "";
    }
  }

  return joinRepeats(drafts, bookTitle, author).map(({ title, content }, index) =>
    // Wikisource can name a chapter "The Book/The Chapter".
    withHeading(toChapter(`c${index + 1}`, title.startsWith(`${bookTitle}/`) ? title.slice(bookTitle.length + 1) : title, content, lang)),
  );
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
  const withText = drafts.filter(({ title, content }) => isForReading(title) && content.some((item) => "run" in item));
  // It can come after a page with only the title.
  const chapters = withText.filter((draft, index) => index > 1 || !isTitlePage(draft, author));
  const forReading = chapters.length ? chapters : withText;
  const joined: Draft[] = [];
  let opening: Content[] = [];
  forReading.forEach((draft, index) => {
    const { title, content } = draft;
    const next = forReading[index + 1];
    const opensNext = next && lengthOf(content) <= LONGEST_OPENING && [next.title, bookTitle].some((other) => isSameTitle(title, other));
    if (!opensNext) {
      const own = isSameTitle(title, bookTitle) ? withoutTitlePage(content) : content;
      joined.push({ title, content: [...opening, ...own] });
      opening = [];
    } else if (draft !== titlePage) {
      opening.push(...content);
    }
  });
  return joined;
}

const lengthOf = (content: Content[]) => content.reduce((sum, item) => sum + ("run" in item ? item.run.text.length : 0), 0);

/** A page with little more than "by Mary Shelley" is not a chapter. */
function isTitlePage({ title, content }: Draft, author = ""): boolean {
  const names = author.match(/[\p{L}\p{M}]{3,}/gu) ?? [];
  const isByline = (line: string) => /^by\s/i.test(line) && names.some((name) => line.includes(name));
  return isByline(title) || (lengthOf(content) < 200 && content.some((item) => "run" in item && isByline(item.run.text)));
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
  const blocks = content.map((item): Block => {
    if ("src" in item) return { type: "img", id: `${id}-i${++images}`, ...item };
    const paragraph = `${id}-p${++paragraphs}`;
    return { type: "p", id: paragraph, sentences: toSentences(item.run, paragraph, lang) };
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
