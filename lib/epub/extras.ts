import { collapse } from "./contents";

/** Wikisource puts its own title page and licence around every book. The title page has only its logo in common with others. */
export const isWikisourcePage = (doc: Document) =>
  doc.title.startsWith("MediaWiki:Wsexport") || !!doc.querySelector(`img[src*="Wikisource-logo"]`);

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
