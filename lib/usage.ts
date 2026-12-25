import { createHash } from "node:crypto";
import { LIMITS, RUPEES } from "./config/limits";
import { redis } from "./redis";
import { MAX_OUTPUT_TOKENS, type ChatHooks } from "./sarvam/chat";

/** Money is counted in whole millionths of a rupee, so that Redis can add it exactly. */
const MICRO = 1_000_000;
const SITE_CAP = LIMITS.siteRupeesPerDay * MICRO;
const KEEP_SECONDS = 2 * 24 * 60 * 60;
const INDIA = 5.5 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

export class LimitError extends Error {
  constructor(readonly limit: "reader" | "site") {
    super(`The ${limit} limit for today is used up.`);
  }
}

/** Today's date in India. */
export const today = (now = Date.now()) => new Date(now + INDIA).toISOString().slice(0, 10);

/** When the limits start again: the next midnight in India. */
export const resetsAt = (now = Date.now()) => new Date((Math.floor((now + INDIA) / DAY) + 1) * DAY - INDIA);

const siteKey = () => `burrow:site:${today()}`;

/**
 * Checks and counts in one step, so that requests arriving together can't slip past.
 * ARGV: site cap, seconds to keep, chapter ID or "", chapter limit, then field, amount and limit for each count.
 */
const COUNT = `
if tonumber(redis.call("GET", KEYS[2]) or "0") >= tonumber(ARGV[1]) then return "site" end
local isNew = ARGV[3] ~= "" and redis.call("HEXISTS", KEYS[1], "chapter:" .. ARGV[3]) == 0
if isNew and tonumber(redis.call("HGET", KEYS[1], "chapters") or "0") >= tonumber(ARGV[4]) then return "reader" end
for i = 5, #ARGV, 3 do
  local used = tonumber(redis.call("HGET", KEYS[1], ARGV[i]) or "0")
  if used + tonumber(ARGV[i + 1]) > tonumber(ARGV[i + 2]) then return "reader" end
end
if isNew then
  redis.call("HSET", KEYS[1], "chapter:" .. ARGV[3], 1)
  redis.call("HINCRBY", KEYS[1], "chapters", 1)
end
for i = 5, #ARGV, 3 do redis.call("HINCRBY", KEYS[1], ARGV[i], ARGV[i + 1]) end
redis.call("EXPIRE", KEYS[1], ARGV[2])
return "ok"`;

const RESERVE = `
if tonumber(redis.call("GET", KEYS[1]) or "0") + tonumber(ARGV[2]) > tonumber(ARGV[1]) then return "site" end
redis.call("INCRBY", KEYS[1], ARGV[2])
redis.call("EXPIRE", KEYS[1], ARGV[3])
return "ok"`;

/** Anything but "ok" stops the call, including an answer that makes no sense. */
function mustBeOk(answer: unknown) {
  if (answer === "ok") return;
  if (answer === "reader" || answer === "site") throw new LimitError(answer);
  throw new Error("Redis gave an unexpected answer.");
}

export type Use =
  | { kind: "meaning" }
  | { kind: "clip" }
  /** Work on a chapter. The same chapter counts once a day, however many requests it takes. */
  | { kind: "chapter"; chapter: string; characters: number };

/** Counts something against a reader's daily limits, or throws. Call this before Sarvam. */
export async function countUse(reader: string, use: Use): Promise<void> {
  const { perDay } = LIMITS;
  const counts: [field: string, amount: number, limit: number] =
    use.kind === "meaning"
      ? ["meanings", 1, perDay.meanings]
      : use.kind === "clip"
        ? ["clips", 1, perDay.clips]
        : ["characters", use.characters, perDay.characters];
  // Hashed, so that nothing about the book is stored.
  const chapter = use.kind === "chapter" ? createHash("sha256").update(use.chapter).digest("base64url").slice(0, 16) : "";
  mustBeOk(
    await redis().eval(
      COUNT,
      [`burrow:reader:${reader}:${today()}`, siteKey()],
      [SITE_CAP, KEEP_SECONDS, chapter, perDay.chapters, ...counts],
    ),
  );
}

/**
 * Sets money aside before a call, or throws if the day's cap could be passed.
 * Call the function it returns with the real cost, to give back the rest.
 */
export async function reserve(rupees: number): Promise<(spent: number) => Promise<void>> {
  const key = siteKey();
  const set = Math.ceil(rupees * MICRO);
  mustBeOk(await redis().eval(RESERVE, [key], [SITE_CAP, set, KEEP_SECONDS]));
  return async (spent) => {
    const rest = set - Math.ceil(spent * MICRO);
    // If this fails, the day's count is only too high, which is the safe side.
    if (rest !== 0) await redis().decrby(key, rest).catch(() => {});
  };
}

/** Counts what each request to the language model costs. */
export const chatSpending: ChatHooks = {
  async beforeCall(promptText, maxTokens = MAX_OUTPUT_TOKENS) {
    // No tokenizer here, so assume one token per character, which is far too many.
    const worst = promptText.length * RUPEES.perInputToken + maxTokens * RUPEES.perOutputToken;
    const settle = await reserve(worst);
    // Without a usage report, the worst case stands.
    return (usage) =>
      settle(usage ? usage.inputTokens * RUPEES.perInputToken + usage.outputTokens * RUPEES.perOutputToken : worst);
  },
};
