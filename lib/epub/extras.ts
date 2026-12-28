import { decoded } from "../decoded";
import { collapse, LONGEST_DEDICATION } from "./contents";

/** Wikisource puts its own title page and licence around every book. The title page has only its logo in common with others. */
export const isWikisourcePage = (doc: Document) =>
  doc.title.startsWith("MediaWiki:Wsexport") || !!doc.querySelector(`img[src*="Wikisource-logo"]`);

const NOT_READING = /(^|\s)(titlepage|halftitlepage|copyright-page|colophon|toc|landmarks|index|loi|lot|contributors|other-credits)(\s|$)/;

/** EPUB 3 can say what a page is for, whatever language its heading is in. */
export function isSetApart({ body }: Document): boolean {
  const isLong = (body.textContent ?? "").length > LONGEST_DEDICATION;
  // It is said on the page, or on the one element around everything on it.
  for (let at: Element | null = body; at; at = at.children.length === 1 ? at.firstElementChild : null) {
    const type = at.getAttribute("epub:type") ?? "";
    if (NOT_READING.test(type)) return !isLong || !/titlepage|colophon/.test(type);
  }
  return false;
}

/**
 * The chapters that a page from Wikisource lists, but that are only on its site: links with a line to
 * themselves, to pages below the one that the file was made from. A file of one chapter can link to the
 * others too, and lacks nothing.
 */
export function chaptersElsewhere(doc: Document, source: string): string[] {
  const pageOf = (url: string) => decoded(url.match(/wikisource\.org\/wiki\/([^?#]+)/)?.[1] ?? "").replace(/ /g, "_");
  const whole = pageOf(source);
  if (!whole) return [];
  return [...doc.querySelectorAll(`a[href*="wikisource.org/wiki/"]`)].flatMap((link) => {
    const page = pageOf(link.getAttribute("href")!);
    const isBelow = whole.includes("/") ? page.startsWith(`${whole}/`) : /^[^:]+\/./.test(page);
    const line = collapse(link.closest("li, tr, p, div")?.textContent ?? "");
    return isBelow && line.length < collapse(link.textContent ?? "").length + 15 ? [page] : [];
  });
}

/** Lines that look like headings, in a book that marks none: short, in the middle, and in bold or large letters. */
export function headingLines(doc: Document): Element[] {
  const middle = `center, [align="center"], [class*="center"], [style*="center"]`;
  return [...doc.querySelectorAll(middle)].filter((line) => {
    const text = collapse(line.textContent ?? "");
    return (
      text.length <= 80 && /\p{L}[\p{L}\p{M}]{2}/u.test(text) && !line.querySelector(middle) && !line.closest("table, li") &&
      !!line.querySelector(`b, strong, [style*="font-size"]`)
    );
  });
}

/** Found on every page that a wiki made. */
const FROM_WIKI = `[about^="#mwt"], [typeof^="mw:"]`;

/** Marks of a wiki that were left in its text by mistake. Books about programs have some of them on purpose. */
const WIKI_MARKS = /\{\{\{[^{}]*\}\}\}|<\/?poem>|\{\{|\}\}|\[\[|\]\]|^\s*(class|style)="[^"]*"\s*[>|]?/g;

export function removeWikiMarks(doc: Document) {
  if (!doc.querySelector(FROM_WIKI)) return;
  const texts = doc.createTreeWalker(doc.body, 4 /* text */);
  while (texts.nextNode()) {
    const { nodeValue } = texts.currentNode;
    const clean = nodeValue!.replace(WIKI_MARKS, "");
    if (clean !== nodeValue) texts.currentNode.nodeValue = clean;
  }
}

/** Takes out the tables that Wikisource itself marks as a list of contents or an index, which can be longer than a chapter. */
export function removeWikiLists(doc: Document) {
  for (const table of doc.querySelectorAll("table")) {
    if (table.querySelectorAll(`tr[class*="toc-row"], tr[class*="toc_row"]`).length > 3) table.remove();
  }
}

/** Takes out what isn't the author's text: what the page hides, links to the pages around it, and captions in headings. */
export function removeExtras(doc: Document) {
  for (const element of doc.querySelectorAll("[style], [hidden]")) {
    if (element.hasAttribute("hidden") || /display\s*:\s*none/i.test(element.getAttribute("style") ?? "")) element.remove();
  }
  for (const header of doc.querySelectorAll(".headertemplate, .header_notes, .wikisource-header-template")) header.remove();
  if (doc.querySelector(FROM_WIKI)) {
    // What a wiki doesn't print either, such as a player for sound.
    for (const box of doc.querySelectorAll(".noprint, .navbox")) box.remove();
    // A box with links to every chapter, which can be on every page.
    for (const box of doc.querySelectorAll("table.toccolours")) {
      const links = [...box.querySelectorAll("a[href]")].map((link) => collapse(link.textContent ?? "")).join("");
      if (links.length > collapse(box.textContent ?? "").length / 2) box.remove();
    }
  }
  // Wikisource's own notice about the rights, which can be on every page.
  for (const licence of doc.querySelectorAll(".licenseContainer, .licensetpl")) licence.remove();
  for (const error of doc.querySelectorAll(`.error[typeof^="mw:"]`)) error.remove();
  // Where it failed to number a page, it leaves links to its scan: "Page:The Book.djvu/75".
  for (const link of doc.querySelectorAll(`a[rel="mw:WikiLink"]`)) {
    const isScan = /\.(djvu|pdf)\/\p{Nd}+$/u.test(collapse(link.textContent ?? ""));
    if (isScan || /Proofreadpage_pagenum_template/.test(link.getAttribute("href") ?? "")) link.remove();
  }
  for (const table of doc.querySelectorAll("table")) {
    const text = collapse(table.textContent ?? "");
    if (text.length < 300 && /[←→]/.test(text) && table.querySelector("a[href]")) table.remove();
  }
  for (const caption of doc.querySelectorAll("h1 .caption, h2 .caption, h3 .caption, h4 .caption")) {
    const heading = caption.closest("h1, h2, h3, h4")!;
    // A heading that is nothing but a caption keeps it.
    if (collapse(heading.textContent ?? "") !== collapse(caption.textContent ?? "")) caption.remove();
  }
}
