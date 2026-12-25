import type { SarvamAIClient } from "sarvamai";
import { z } from "zod";
import { signedInReader } from "./auth";
import { LANGUAGES, type LanguageCode } from "./config/languages";
import { createSarvamClient, SarvamError } from "./sarvam/chat";
import { countUse, LimitError, resetsAt, type Use } from "./usage";

/** Why a request was refused. The app has a sentence for each. */
export type Problem = {
  problem: "signIn" | "readerLimit" | "siteLimit" | "invalid" | "credits" | "busy" | "sarvam" | "unavailable";
  /** For a limit, when it starts again. */
  resetsAt?: string;
};

/** The most a request body can hold, in bytes. */
const MAX_BODY = 100_000;

const refuse = (status: number, problem: Problem["problem"]) =>
  Response.json(
    { problem, ...(status === 429 && problem !== "busy" ? { resetsAt: resetsAt().toISOString() } : {}) } satisfies Problem,
    { status },
  );

/**
 * Wraps a route that calls Sarvam. In order: check the session, check the input,
 * count the use, and only then run. If any step fails, Sarvam is not called.
 */
export function sarvamRoute<Schema extends z.ZodType>(
  schema: Schema,
  useOf: (input: z.output<Schema>) => Use,
  run: (client: SarvamAIClient, input: z.output<Schema>) => Promise<Response>,
) {
  return async (request: Request): Promise<Response> => {
    try {
      const reader = await signedInReader(request.headers);
      if (!reader) return refuse(401, "signIn");

      const body = await request.text();
      if (body.length > MAX_BODY) return refuse(413, "invalid");
      const input = schema.safeParse(parse(body));
      if (!input.success) return refuse(400, "invalid");

      const apiKey = process.env.SARVAM_API_KEY;
      if (!apiKey) throw new Error("SARVAM_API_KEY is not set.");
      await countUse(reader, useOf(input.data));
      return await run(createSarvamClient(apiKey), input.data);
    } catch (error) {
      if (error instanceof LimitError) return refuse(429, error.limit === "reader" ? "readerLimit" : "siteLimit");
      // Only the message: the error itself can hold book text.
      console.error(new URL(request.url).pathname, error instanceof Error ? error.message.slice(0, 200) : "failed");
      if (!(error instanceof SarvamError)) return refuse(503, "unavailable");
      if (error.status === 402) return refuse(503, "credits");
      if (error.status === 429) return refuse(503, "busy");
      return refuse(502, "sarvam");
    }
  };
}

function parse(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return undefined;
  }
}

export const language = z.enum(Object.keys(LANGUAGES) as [LanguageCode, ...LanguageCode[]]);
export const title = z.string().max(300);
export const longText = z.string().min(1).max(4000);
export const sentence = z.object({ id: z.string().regex(/^c\d+-p\d+-s\d+$/), text: longText });
/** Tells chapters apart when counting them. */
export const chapterRef = { bookId: z.string().min(1).max(100), chapterId: z.string().regex(/^c\d+$/) };

export const uniqueIds = (items: { id: string }[]) => new Set(items.map((item) => item.id)).size === items.length;
