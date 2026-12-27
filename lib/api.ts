import type { SarvamAIClient } from "sarvamai";
import { z } from "zod";
import { signedInReader } from "./auth";
import { LANGUAGES, type LanguageCode } from "./config/languages";
import { createSarvamClient, SarvamError } from "./sarvam/chat";
import { countUse, LimitError, resetsAt, type Spending, spendingOf, type Use } from "./usage";

/** Why a request was refused. The app has a sentence for each. */
export type Problem = {
  problem: "signIn" | "readerLimit" | "siteLimit" | "invalid" | "credits" | "busy" | "sarvam" | "unavailable";
  /** For a limit, when it starts again. */
  resetsAt?: string;
};

/** The most a request body can hold, in bytes, unless it brings pages of a PDF. */
const MAX_BODY = 100_000;

const refuse = (status: number, problem: Problem["problem"]) => Response.json({ problem } satisfies Problem, { status });

/** What to tell the reader about something that went wrong on the way to Sarvam or back. */
export function explain(error: unknown): { status: number; why: Problem } {
  if (error instanceof LimitError) {
    const problem = error.limit === "reader" ? "readerLimit" : "siteLimit";
    return { status: 429, why: { problem, resetsAt: resetsAt().toISOString() } };
  }
  if (!(error instanceof SarvamError)) return { status: 503, why: { problem: "unavailable" } };
  if (error.status === 402) return { status: 503, why: { problem: "credits" } };
  if (error.status === 429) return { status: 503, why: { problem: "busy" } };
  return { status: 502, why: { problem: "sarvam" } };
}

/** Only the message: the error itself can hold book text. */
export const logError = (where: string, error: unknown) =>
  console.error(where, error instanceof Error ? error.message.slice(0, 200) : "failed");

/**
 * Wraps a route that calls Sarvam. In order: check the session, check the input,
 * count the use, and only then run. If any step fails, Sarvam is not called.
 * A run that fails doesn't count against the reader. Nothing is counted for one without limits.
 */
export function sarvamRoute<Schema extends z.ZodType>(
  schema: Schema,
  useOf: (input: z.output<Schema>) => Use,
  run: (client: SarvamAIClient, input: z.output<Schema>, spending: Spending) => Promise<Response>,
  maxBody = MAX_BODY,
) {
  return async (request: Request): Promise<Response> => {
    try {
      const reader = await signedInReader(request.headers);
      if (!reader) return refuse(401, "signIn");

      const body = await request.text();
      if (body.length > maxBody) return refuse(413, "invalid");
      const input = schema.safeParse(parse(body));
      if (!input.success) return refuse(400, "invalid");

      const apiKey = process.env.SARVAM_API_KEY;
      if (!apiKey) throw new Error("SARVAM_API_KEY is not set.");
      const giveBack = reader.unlimited ? undefined : await countUse(reader.id, useOf(input.data));
      try {
        return await run(createSarvamClient(apiKey), input.data, spendingOf(reader));
      } catch (error) {
        await giveBack?.();
        throw error;
      }
    } catch (error) {
      if (!(error instanceof LimitError)) logError(new URL(request.url).pathname, error);
      const { status, why } = explain(error);
      return Response.json(why, { status });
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
