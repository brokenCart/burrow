import { z } from "zod";
import { language, sarvamRoute } from "@/lib/api";
import { MOST_PDF_BYTES } from "@/lib/config/limits";
import { readPages } from "@/lib/sarvam/pages";

export const maxDuration = 120;

/** As base64, which takes four letters for every three bytes, with some room for the rest. */
const MAX_BODY = Math.ceil(MOST_PDF_BYTES / 3) * 4 + 1000;

const input = z.object({
  lang: language,
  pages: z.int().min(1).max(20),
  // "%PDF-" in base64.
  pdf: z.string().startsWith("JVBERi"),
});

/** Reads some pages of a reader's PDF. Nothing is kept here. */
export const POST = sarvamRoute(
  input,
  ({ pages }) => ({ kind: "pages", count: pages }),
  async (client, { pdf, ...request }, { reserve }) =>
    Response.json({ pages: await readPages(client, { ...request, pdf: Buffer.from(pdf, "base64") }, reserve) }),
  MAX_BODY,
);
