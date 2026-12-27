import type { PDFDocumentProxy } from "pdfjs-dist";
import { LANGUAGES } from "../config/languages";
import { collapse, isChapterLabel } from "../epub/contents";
import { bookLanguage, checkedLanguage, UNKNOWN } from "../epub/language";
import type { Book } from "../types";
import { type Mark, markOnPage, planChapters } from "./chapters";

export const isPdf = (data: ArrayBuffer) =>
  new TextDecoder("latin1").decode(new Uint8Array(data, 0, Math.min(1024, data.byteLength))).includes("%PDF-");

/** Opens a PDF on this device. It is only loaded when it is needed, because it is large. */
async function openPdf(data: ArrayBuffer): Promise<PDFDocumentProxy> {
  // The version for older browsers, which many phones have.
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (typeof window !== "undefined") {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  }
  // It takes the data away from whoever passes it in.
  return pdfjs.getDocument({ data: new Uint8Array(data.slice(0)), verbosity: 0 }).promise;
}

/** Reads what a PDF says about itself: its title, author, language and chapters. The text comes later. */
export async function parsePdf(data: ArrayBuffer, bookId: string, fileName: string, chosenLang?: string): Promise<Book> {
  const pdf = await openPdf(data);
  try {
    const allowed = await pdf.getPermissions();
    const COPY = 16;
    if (allowed && !allowed.has(COPY)) throw new Error("This PDF doesn't allow its text to be copied.");

    const { info } = (await pdf.getMetadata()) as { info: { Title?: string; Author?: string; Language?: string } };
    const contents = await readOutline(pdf);
    const texts: string[] = [];
    // The first pages are enough to tell the language. Chapters can start on any page.
    for (let page = 1; page <= (contents.length > 1 ? Math.min(20, pdf.numPages) : pdf.numPages); page++) {
      texts.push(await textOf(pdf, page));
    }
    const marks = contents.length > 1 ? contents : texts.flatMap((text, i) => markOnPage(text, i + 1) ?? []);
    const author = collapse(info.Author ?? "");
    const title = titleOf(info.Title, fileName);
    return {
      id: bookId,
      title,
      ...(author && !/:\/\//.test(author) ? { author } : {}),
      sourceLang: chosenLang ?? languageOf(info.Language, texts.join("\n")),
      chapters: planChapters(marks, pdf.numPages, title),
    };
  } finally {
    await pdf.loadingTask.destroy();
  }
}

/** Some of a PDF's pages as PDFs of their own, each small enough to send. */
export async function cutPages(data: ArrayBuffer, [first, last]: [number, number], mostBytes: number) {
  const pdf = await openPdf(data);
  const cut = async (from: number, to: number): Promise<{ pages: number; data: Uint8Array }[]> => {
    const part = await pdf.extractPages([{ document: null, includePages: [[from - 1, to - 1]] }]);
    if (!part) throw new Error("The pages couldn't be cut out of the PDF.");
    if (part.length <= mostBytes || from === to) return [{ pages: to - from + 1, data: part }];
    const middle = Math.floor((from + to) / 2);
    return [...(await cut(from, middle)), ...(await cut(middle + 1, to))];
  };
  try {
    return await cut(first, last);
  } finally {
    await pdf.loadingTask.destroy();
  }
}

type OutlineItem = Awaited<ReturnType<PDFDocumentProxy["getOutline"]>>[number];

/** The PDF's own list of contents. An entry inside another only counts if it is a chapter itself. */
async function readOutline(pdf: PDFDocumentProxy): Promise<Mark[]> {
  const marks: Mark[] = [];
  const read = async (items: OutlineItem[], depth: number) => {
    for (const { title: raw, dest, items: inside } of items) {
      const title = collapse(raw);
      if (title && title.length <= 300 && (depth === 1 || isChapterLabel(title))) {
        // A link that leads nowhere is no reason to refuse the book.
        const page = await pageOf(pdf, dest).catch(() => undefined);
        if (page) marks.push({ title, page });
      }
      await read(inside, depth + 1);
    }
  };
  await read((await pdf.getOutline()) ?? [], 1);
  return marks;
}

async function pageOf(pdf: PDFDocumentProxy, dest: OutlineItem["dest"]): Promise<number | undefined> {
  const [target] = (typeof dest === "string" ? await pdf.getDestination(dest) : dest) ?? [];
  if (typeof target === "number") return target + 1;
  return target ? (await pdf.getPageIndex(target)) + 1 : undefined;
}

async function textOf(pdf: PDFDocumentProxy, page: number): Promise<string> {
  const { items } = await (await pdf.getPage(page)).getTextContent();
  return items.map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : "")).join("");
}

/** Programs often put the name of the file they were given in place of a title. */
const NOT_A_TITLE = /^(untitled.*|microsoft word\b.*|.*\.(docx?|odt|rtf|pdf|indd|qxd|tex|dvi|html?))$/i;
function titleOf(title: string | undefined, fileName: string): string {
  const own = collapse(title ?? "");
  if (own && !NOT_A_TITLE.test(own)) return own.slice(0, 300);
  return collapse(fileName.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ")).slice(0, 300) || "PDF";
}

/** Most PDFs don't name their language. The letters settle it for most Indian ones, and the reader for the rest. */
function languageOf(declared: string | undefined, text: string): string {
  const labelled = bookLanguage(declared);
  if (labelled !== UNKNOWN) return checkedLanguage(labelled, text);
  const found = checkedLanguage("en", text);
  return found in LANGUAGES && found !== "en" ? found : UNKNOWN;
}
