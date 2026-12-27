import type { SarvamAI, SarvamAIClient } from "sarvamai";
import { LANGUAGES, type LanguageCode } from "../config/languages";
import { RUPEES } from "../config/limits";
import type { Reserve } from "../usage";
import { SarvamError, toSarvamError } from "./chat";

/** The parts of a page in reading order. The tag says what each is, such as "paragraph" or "footer". */
export type ReadPage = { tag: string; text: string }[];

const DONE = new Set(["completed", "partially_completed", "failed", "rejected"]);
/** Eight pages took 4 seconds on 27 December 2026. */
const PATIENCE_MS = 90_000;
const PAUSE_MS = 1000;
const pause = () => new Promise((resolve) => setTimeout(resolve, PAUSE_MS));

/**
 * Reads the pages of a PDF, printed or scanned, with Document AI. It looks at the page itself, and
 * not at the text inside the PDF, which is often broken in Indian languages: "कु छ" for "कुछ".
 */
export async function readPages(
  client: SarvamAIClient,
  { pdf, pages, lang }: { pdf: Buffer; /** How many there are. */ pages: number; lang: LanguageCode },
  reserve: Reserve,
): Promise<ReadPage[]> {
  const settle = await reserve(pages * RUPEES.perPageRead);
  /** The pages that Sarvam charges for. */
  let read = 0;
  try {
    const { job_id } = await client.docAi.parse({
      file: [{ data: pdf, filename: "pages.pdf", contentType: "application/pdf" }],
      language: LANGUAGES[lang].speech,
      output_format: "json",
    });
    read = pages;
    const deadline = Date.now() + PATIENCE_MS;
    let job: SarvamAI.DocAiJobStatusResponse;
    do {
      if (Date.now() > deadline) throw new SarvamError("Sarvam took too long to read the pages.");
      await pause();
      job = await client.docAi.getStatus(job_id);
    } while (!DONE.has(job.status));

    // The app says how many pages there are, so a wrong number is still paid for in full.
    read = job.usage?.pages_total ?? pages;
    if (read > pages) throw new SarvamError("There were more pages than the request said.");
    // Pages that are missing would leave a hole in the story.
    if (job.status !== "completed") throw new SarvamError(`Sarvam couldn't read every page: ${job.status}.`);

    const results = await client.docAi.getResults(job_id);
    if (results.type !== "digitise") throw new SarvamError("Sarvam sent something other than pages.");
    return results.documents
      .flatMap((document) => document.pages ?? [])
      .sort((a, b) => (a.page_num ?? 0) - (b.page_num ?? 0))
      .map(({ blocks = [] }) =>
        blocks
          .toSorted((a, b) => (a.reading_order ?? 0) - (b.reading_order ?? 0))
          .map(({ layout_tag = "", text = "" }) => ({ tag: layout_tag, text })),
      );
  } catch (error) {
    throw toSarvamError(error);
  } finally {
    await settle(read * RUPEES.perPageRead);
  }
}
