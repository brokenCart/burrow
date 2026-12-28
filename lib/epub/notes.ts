import { collapse } from "./contents";

/** "12", "[12]", "(a)", "*" or "†": what links to a note, and is no part of the sentence. */
const MARK = /^(?:[[(]?(?:\d{1,4}|[a-z]|[ivxl]{1,6}|[*†‡§¶]{1,4})[\])]?[\s,.]*)+$/i;
const NOTE_LINK = /#(?:.*[^a-z])?(?:fn|ftn|foot|note|endnote)/i;

/**
 * Takes out the numbers that lead to footnotes. They would be read as part of the word
 * before them: "the war12". The notes themselves stay, with their own numbers.
 */
export function removeNoteMarks(doc: Document) {
  for (const element of doc.querySelectorAll("sup, a[href]")) {
    // It may have been inside one that is already gone.
    if (!element.isConnected || !isNoteMark(element) || startsParagraph(doc, element)) continue;
    element.remove();
  }
}

/** What some programs and Project Gutenberg call the places where a page of the printed book began. */
const PAGE_MARK = /(^|\s)(pagebreak|doc-pagebreak|page-?num(ber)?|page-?no|x-ebookmaker-pageno)(\s|$)/i;
const PAGE_NUMBER = /^[[({]?\s*(p(age|g)?\b\.?)?\s*(\p{Nd}{1,4}|[ivxlc]{1,7})\s*[\])}]?$/iu;

/**
 * Empties the page numbers of the printed book, which can come in the middle of a sentence.
 * The elements stay, because the contents may lead to them.
 */
export function removePageNumbers(doc: Document) {
  for (const element of doc.querySelectorAll("span, a, div, p")) {
    const kind = ["epub:type", "role", "class"].map((name) => element.getAttribute(name) ?? "").join(" ");
    // Wikisource only puts them in the margin.
    const isInMargin = /position:\s*absolute/.test(element.getAttribute("style") ?? "");
    if (!(PAGE_MARK.test(kind) || isInMargin) || !PAGE_NUMBER.test(collapse(element.textContent ?? ""))) continue;
    for (const node of [element, ...element.querySelectorAll("*")]) {
      for (const child of node.childNodes) if (child.nodeType === 3) child.nodeValue = "";
    }
  }
}

function isNoteMark(element: Element): boolean {
  const link = element.matches("a") ? element : element.querySelector("a[href]");
  // Without a link it could be a power, as in 10².
  if (!link) return false;
  if (/noteref/.test(`${link.getAttribute("epub:type")} ${link.getAttribute("role")}`)) return true;
  const text = collapse(element.textContent ?? "");
  if (!MARK.test(text)) return false;
  return element.matches("sup") || !!element.querySelector("sup") || /^[[(*†‡§¶]/.test(text) || NOTE_LINK.test(link.getAttribute("href")!);
}

/** A note starts with its own number, which links back to the text. */
function startsParagraph(doc: Document, element: Element): boolean {
  const paragraph = element.closest("p, li, dt, dd, td, h1, h2, h3, h4, h5, h6, blockquote, aside, div, body");
  if (!paragraph) return true;
  const before = doc.createRange();
  before.setStart(paragraph, 0);
  before.setEndBefore(element);
  return before.toString().trim() === "";
}
