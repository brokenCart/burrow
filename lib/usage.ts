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
 * ARGV: site cap, seconds to keep, field, amount, daily limit, and for a chapter its ID
 * and the characters one covers. The chapter's own total then decides how many it counts as.
 */
const COUNT = `
if tonumber(redis.call("GET", KEYS[2]) or "0") >= tonumber(ARGV[1]) then return "site" end
local amount = tonumber(ARGV[4])
local chapter = ARGV[6] and "chapter:" .. ARGV[6]
if chapter then
  local before = tonumber(redis.call("HGET", KEYS[1], chapter) or "0")
  local size = tonumber(ARGV[7])
  amount = math.ceil((before + amount) / size) - math.ceil(before / size)
end
if tonumber(redis.call("HGET", KEYS[1], ARGV[3]) or "0") + amount > tonumber(ARGV[5]) then return "reader" end
if chapter then redis.call("HINCRBY", KEYS[1], chapter, ARGV[4]) end
redis.call("HINCRBY", KEYS[1], ARGV[3], amount)
redis.call("EXPIRE", KEYS[1], ARGV[2])
return "ok"`;

/** Takes back what COUNT added. ARGV: free failures a day, field, amount, and for a chapter its ID and the characters one covers. */
const GIVE_BACK = `
if redis.call("HINCRBY", KEYS[1], "failures", 1) > tonumber(ARGV[1]) then return "ok" end
local amount = tonumber(ARGV[3])
if ARGV[4] then
  local chapter = "chapter:" .. ARGV[4]
  local before = tonumber(redis.call("HGET", KEYS[1], chapter) or "0")
  local after = math.max(before - amount, 0)
  local size = tonumber(ARGV[5])
  redis.call("HSET", KEYS[1], chapter, after)
  amount = math.ceil(before / size) - math.ceil(after / size)
end
redis.call("HINCRBY", KEYS[1], ARGV[2], -amount)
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
  | { kind: "names"; count: number }
  | { kind: "pages"; count: number }
  /** Work on a chapter. The same chapter counts once a day, however many requests it takes, unless it is very long. */
  | { kind: "chapter"; chapter: string; characters: number };

/**
 * Counts something against a reader's daily limits, or throws. Call this before Sarvam.
 * Call the function it returns if nothing came of it, so that it doesn't count.
 */
export async function countUse(reader: string, use: Use): Promise<() => Promise<void>> {
  const { perDay, charactersPerChapter, freeFailuresPerDay } = LIMITS;
  const [field, amount, limit, ...chapter] =
    use.kind === "meaning"
      ? (["meanings", 1, perDay.meanings] as const)
      : use.kind === "clip"
        ? (["clips", 1, perDay.clips] as const)
        : use.kind === "names" || use.kind === "pages"
          ? ([use.kind, use.count, perDay[use.kind]] as const)
          : ([
              "chapters",
              use.characters,
              perDay.chapters,
              // Hashed, so that nothing about the book is stored.
              createHash("sha256").update(use.chapter).digest("base64url").slice(0, 16),
              charactersPerChapter,
            ] as const);
  const key = `burrow:reader:${reader}:${today()}`;
  mustBeOk(
    await redis().eval(COUNT, [key, siteKey()], [SITE_CAP, KEEP_SECONDS, field, amount, limit, ...chapter]),
  );
  return async () => {
    // If this fails, the reader's count is only too high.
    await redis().eval(GIVE_BACK, [key], [freeFailuresPerDay, field, amount, ...chapter]).catch(() => {});
  };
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

export type Reserve = typeof reserve;

/** Counts what each request to the language model costs. */
const chatHooks = (reserve: Reserve): ChatHooks => ({
  async beforeCall(promptText, maxTokens = MAX_OUTPUT_TOKENS) {
    // No tokenizer here, so assume one token per character, which is far too many.
    const worst = promptText.length * RUPEES.perInputToken + maxTokens * RUPEES.perOutputToken;
    const settle = await reserve(worst);
    // Without a usage report, the worst case stands.
    return (usage) =>
      settle(usage ? usage.inputTokens * RUPEES.perInputToken + usage.outputTokens * RUPEES.perOutputToken : worst);
  },
});

/** How a route accounts for the money it spends. */
export type Spending = { reserve: Reserve; chat: ChatHooks };

const counted: Spending = { reserve, chat: chatHooks(reserve) };
/** For a reader without limits. Leaves the day's money to the others. */
const uncounted: Reserve = async () => async () => {};
const free: Spending = { reserve: uncounted, chat: chatHooks(uncounted) };

export const spendingOf = ({ unlimited }: { unlimited: boolean }): Spending => (unlimited ? free : counted);
