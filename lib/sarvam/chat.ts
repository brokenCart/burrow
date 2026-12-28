import { type SarvamAI, SarvamAIClient, SarvamAIError } from "sarvamai";
import { z } from "zod";

/** The most the Starter plan allows. */
export const MAX_OUTPUT_TOKENS = 4096;

/** It has the same weights and price as sarvam-105b, but never reasons. */
const MODEL = "sarvam-105b-conversations";

export type Usage = { inputTokens: number; outputTokens: number; reasoningTokens: number };

type AfterCall = (usage: Usage | undefined, answer?: string) => void | Promise<void>;

export type ChatHooks = {
  /**
   * Runs before each request. Throw here to stop it. The function it returns runs
   * after the request; usage is undefined if Sarvam did not report any.
   */
  beforeCall(promptText: string, maxTokens?: number): AfterCall | Promise<AfterCall>;
};

/** The model answered, but the answer was unusable. This is worth one retry. */
export class BadAnswerError extends Error {}

/** A failure whose message is safe to show to the reader. */
export class SarvamError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

/**
 * Whether Sarvam itself said that a request failed, so that it costs nothing. After a timeout
 * or a lost connection nobody can tell, and it may still be charged for.
 */
export const isRefused = (error: unknown) =>
  error instanceof SarvamError && error.status !== undefined && error.status !== 408 && error.status !== 504;

export function createSarvamClient(apiKey: string) {
  // The SDK retries twice by default. Retries cost money, so they are only made here.
  return new SarvamAIClient({ apiSubscriptionKey: apiKey, maxRetries: 0, timeoutInSeconds: 45 });
}

type Request = {
  client: SarvamAIClient;
  prompt: { system: string; user: string };
  temperature: number;
  /** Set this near the longest sensible answer, so that a runaway one stops early. */
  maxTokens: number;
  hooks?: ChatHooks;
};

/**
 * Asks for JSON that fits the schema. `check` turns the parsed answer into the
 * result, or throws BadAnswerError.
 *
 * What testing on 26 and 28 December 2026 showed about JSON on v2:
 * - The prompt must describe the JSON as well. With the schema alone, the model
 *   does not know what the fields are for and can fill them with nonsense.
 * - sarvam-105b sometimes reasons even with a schema, until max_tokens is used up:
 *   in 6 of 24 tries at one passage, with a limit of 600 or of 2000. The one below
 *   did not in 24.
 * - Double quotation marks in the text can end a JSON string early. Ask for ‘ ’.
 */
export function askJson<Schema extends z.ZodType, Result>(
  request: Request,
  schemaName: string,
  schema: Schema,
  check: (answer: z.output<Schema>) => Result,
): Promise<Result> {
  const jsonSchema: Record<string, unknown> = z.toJSONSchema(schema);
  delete jsonSchema.$schema;
  return withRetry(async () => {
    const content = await send(request, {
      type: "json_schema",
      json_schema: { name: schemaName, strict: true, schema: jsonSchema },
    });
    let json: unknown;
    try {
      json = JSON.parse(content);
    } catch {
      throw new BadAnswerError("The answer was not valid JSON.");
    }
    const parsed = schema.safeParse(json);
    if (!parsed.success) throw new BadAnswerError(z.prettifyError(parsed.error));
    return check(parsed.data);
  });
}

/** Asks for plain text. */
export function askText<Result>(request: Request, check: (answer: string) => Result): Promise<Result> {
  return withRetry(async () => check(await send(request)));
}

/** Tries once more if the answer is unusable or never arrives. */
async function withRetry<Result>(ask: () => Promise<Result>): Promise<Result> {
  try {
    return await ask();
  } catch (error) {
    const noReply = error instanceof SarvamError && error.status === undefined;
    if (!(error instanceof BadAnswerError) && !noReply) throw error;
    try {
      return await ask();
    } catch (second) {
      if (!(second instanceof BadAnswerError)) throw second;
      throw new SarvamError(`Sarvam gave an unusable answer twice. ${second.message}`);
    }
  }
}

async function send(
  { client, prompt, temperature, maxTokens, hooks }: Request,
  responseFormat?: SarvamAI.ResponseFormat,
): Promise<string> {
  const limit = Math.min(maxTokens, MAX_OUTPUT_TOKENS);
  const afterCall = await hooks?.beforeCall(prompt.system + prompt.user, limit);

  let usage: Usage | undefined;
  let choice;
  try {
    const response = await client.chat.completionsV2({
      model: MODEL,
      messages: [
        { role: "system", content: prompt.system },
        { role: "user", content: prompt.user },
      ],
      temperature,
      max_tokens: limit,
      ...(responseFormat ? { response_format: responseFormat } : {}),
    });
    choice = response.choices[0];
    if (response.usage) {
      usage = {
        inputTokens: response.usage.prompt_tokens,
        outputTokens: response.usage.completion_tokens,
        reasoningTokens: response.usage.completion_tokens_details?.reasoning_tokens ?? 0,
      };
    }
  } catch (error) {
    throw toSarvamError(error);
  } finally {
    await afterCall?.(usage, choice?.message.content ?? undefined);
  }

  if (choice?.finish_reason === "length") throw new BadAnswerError("The answer was cut off.");
  if (!choice?.message.content) throw new BadAnswerError("The answer was empty.");
  return choice.message.content;
}

export function toSarvamError(error: unknown): Error {
  if (!(error instanceof SarvamAIError)) return error instanceof Error ? error : new Error(String(error));
  switch (error.statusCode) {
    case 402:
      return new SarvamError("The Sarvam credits have run out.", 402);
    case 429:
      return new SarvamError("Sarvam is getting too many requests. Try again in a minute.", 429);
    default: {
      const detail = (error.body as { error?: { message?: string } } | undefined)?.error?.message;
      return new SarvamError(
        `Sarvam returned an error${error.statusCode ? ` (${error.statusCode})` : ""}: ${detail ?? error.message}`,
        error.statusCode,
      );
    }
  }
}
