import JSZip from "jszip";
import type { Block, Book, Chapter, Sentence, TextRange } from "../types";
import { splitSentences } from "./sentences";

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
const SKIP_TAGS = new Set(["script", "style", "head", "template", "nav"]);

export async function parseEpub(
  data: ArrayBuffer | Uint8Array,
  bookId: string,
  dom: DomParser = new DOMParser(),
): Promise<ParsedEpub> {
  const zip = await JSZip.loadAsync(data);

  const readText = async (path: string) => {
    const file = zip.file(path);
    if (!file) throw new Error(`This EPUB is missing a file: ${path}`);
    return file.async("string");
  };

  const container = dom.parseFromString(await readText("META-INF/container.xml"), "text/xml");
  const opfPath = byTag(container, "rootfile")[0]?.getAttribute("full-path");
  if (!opfPath) throw new Error("This EPUB does not say where its contents are.");

  const opf = dom.parseFromString(await readText(opfPath), "text/xml");
  const sourceLang = (textOf(opf, "language") ?? "en").toLowerCase();

  const manifest = new Map(
    byTag(opf, "item").map((item) => [
      item.getAttribute("id"),
      {
        href: item.getAttribute("href") ?? "",
        type: item.getAttribute("media-type") ?? "",
        isCover: item.getAttribute("properties")?.split(/\s+/).includes("cover-image"),
      },
    ]),
  );

  const title = textOf(opf, "title") ?? "Untitled";
  // EPUB 3 marks the cover in the manifest. EPUB 2 names it in the metadata.
  const coverId = byTag(opf, "meta").find((meta) => meta.getAttribute("name") === "cover")?.getAttribute("content");
  const cover = [...manifest.values()].find((item) => item.isCover) ?? manifest.get(coverId ?? null);

  const pages: { doc: Document; path: string }[] = [];
  for (const ref of byTag(opf, "itemref")) {
    if (ref.getAttribute("linear") === "no") continue;
    const item = manifest.get(ref.getAttribute("idref"));
    if (!item || !/html/.test(item.type)) continue;

    const path = resolvePath(opfPath, item.href);
    const doc = dom.parseFromString(toHtml(await readText(path)), "text/html");
    // Project Gutenberg's notices and licence are not part of the book.
    for (const notice of doc.querySelectorAll(".pg-boilerplate, #pg-header, #pg-footer")) notice.remove();
    if (!isContentsPage(doc)) pages.push({ path, doc });
  }

  const read = (needsHeading: boolean) => {
    const found: Chapter[] = [];
    for (const { doc, path } of pages) {
      const chapter = readChapter(doc, path, `c${found.length + 1}`, sourceLang, title, needsHeading);
      if (chapter) found.push(chapter);
    }
    return found;
  };
  // A heading marks a chapter. Books that have none get one chapter for each page of text.
  let chapters = read(true);
  if (chapters.length === 0) chapters = read(false);
  if (chapters.length === 0) throw new Error("No readable chapters were found in this EPUB.");

  return {
    book: {
      id: bookId,
      title,
      author: textOf(opf, "creator"),
      sourceLang,
      ...(cover?.type.startsWith("image/") ? { cover: resolvePath(opfPath, cover.href) } : {}),
      chapters,
    },
    async readImage(src) {
      const file = zip.file(src);
      if (!file) throw new Error(`This EPUB is missing an image: ${src}`);
      return file.async("uint8array");
    },
  };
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

/** Returns undefined for pages that are not chapters: no heading, or no paragraphs. */
function readChapter(
  doc: Document,
  path: string,
  id: string,
  lang: string,
  bookTitle: string,
  needsHeading: boolean,
): Chapter | undefined {
  const heading = findHeading(doc, bookTitle);
  if ((!heading && needsHeading) || !doc.querySelector("p")) return undefined;

  const blocks: Block[] = [];
  let paragraphs = 0;
  let images = 0;
  let run = newRun();

  const endParagraph = () => {
    const sentences = toSentences(run, `${id}-p${paragraphs + 1}`, lang);
    if (sentences.length > 0) {
      paragraphs++;
      blocks.push({ type: "p", id: `${id}-p${paragraphs}`, sentences });
    }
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
    if (SKIP_TAGS.has(tag) || element === heading) return;

    if (tag === "br") {
      run.add(" ", emphasised);
      return;
    }
    if (tag === "img" || tag === "image") {
      const href =
        element.getAttribute("src") ??
        element.getAttribute("href") ??
        element.getAttribute("xlink:href");
      if (!href || /^[a-z]+:/i.test(href)) return;
      endParagraph();
      images++;
      const alt = element.getAttribute("alt")?.trim();
      blocks.push({
        type: "img",
        id: `${id}-i${images}`,
        src: resolvePath(path, href),
        ...(alt ? { alt } : {}),
      });
      return;
    }

    const isBlock = BLOCK_TAGS.has(tag);
    if (isBlock) endParagraph();
    for (const child of element.childNodes) {
      visit(child, emphasised || tag === "em" || tag === "i");
    }
    if (isBlock) endParagraph();
  };

  // Anything above the heading, such as "Chapter 1", is a label rather than text.
  const all = [...doc.body.querySelectorAll("*")];
  for (const element of heading ? all.slice(0, all.indexOf(heading)) : []) {
    if (!element.contains(heading) && !element.querySelector("img") && element.localName !== "img") {
      element.textContent = "";
    }
  }
  visit(doc.body, false);
  endParagraph();

  if (paragraphs === 0) return undefined;
  return { id, title: collapse(heading?.textContent ?? ""), blocks };
}

/** Collects a paragraph's text, collapsing spaces and noting which parts are emphasised. */
function newRun() {
  let text = "";
  const emphasis: TextRange[] = [];
  return {
    get text() {
      return text;
    },
    emphasis,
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

function toSentences(run: ReturnType<typeof newRun>, paragraphId: string, lang: string): Sentence[] {
  // Skips ornaments such as "* * *".
  if (!/[\p{L}\p{N}]/u.test(run.text)) return [];
  return splitSentences(run.text, lang).map(([start, end], index) => {
    const emphasis = run.emphasis
      .map(([a, b]): TextRange => [Math.max(a, start) - start, Math.min(b, end) - start])
      .filter(([a, b]) => b > a);
    return {
      id: `${paragraphId}-s${index + 1}`,
      text: run.text.slice(start, end),
      ...(emphasis.length > 0 ? { emphasis } : {}),
    };
  });
}

/**
 * EPUB pages are XHTML but often malformed, so they are read with the forgiving
 * HTML parser. It ignores self-closing syntax, which would let an empty
 * <title/> or <a id="x"/> swallow the text after it.
 */
function toHtml(xhtml: string): string {
  return xhtml
    .replace(/^\uFEFF?\s*<\?xml[^>]*\?>/, "")
    .replace(/<(title|script|style|a|span|div|p|em|i|b)(\s[^<>]*)?\/>/gi, "<$1$2></$1>");
}

const collapse = (text: string) => text.replace(/\s+/g, " ").trim();

const byTag = (doc: Document, name: string) => [...doc.getElementsByTagNameNS("*", name)];

const textOf = (doc: Document, name: string) =>
  collapse(byTag(doc, name)[0]?.textContent ?? "") || undefined;

function resolvePath(from: string, href: string): string {
  const url = new URL(href, `epub:///${from.split("/").map(encodeURIComponent).join("/")}`);
  return decodeURIComponent(url.pathname).replace(/^\/+/, "");
}
