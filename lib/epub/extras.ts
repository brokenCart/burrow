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

/** Marks of a wiki that were left in its text by mistake. Books about programs have some of them on purpose. */
const WIKI_MARKS = /<\/?poem>|\{\{|\}\}|\[\[|\]\]|^\s*(class|style)="[^"]*"\s*[>|]?/g;

export function removeWikiMarks(doc: Document) {
  if (!doc.querySelector('[about^="#mwt"], [typeof^="mw:"]')) return;
  const texts = doc.createTreeWalker(doc.body, 4 /* text */);
  while (texts.nextNode()) {
    const { nodeValue } = texts.currentNode;
    const clean = nodeValue!.replace(WIKI_MARKS, "");
    if (clean !== nodeValue) texts.currentNode.nodeValue = clean;
  }
}

/** Takes out what isn't the author's text: what the page hides, links to the pages around it, and captions in headings. */
export function removeExtras(doc: Document) {
  for (const element of doc.querySelectorAll("[style], [hidden]")) {
    if (element.hasAttribute("hidden") || /display\s*:\s*none/i.test(element.getAttribute("style") ?? "")) element.remove();
  }
  for (const header of doc.querySelectorAll(".headertemplate, .header_notes, .wikisource-header-template")) header.remove();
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
