import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { RUPEES } from "../lib/config/limits";
import { MAX_OUTPUT_TOKENS, type ChatHooks, type Usage } from "../lib/sarvam/chat";
import type { Reserve } from "../lib/usage";

/** What the languages after Hindi have cost. Hindi's own total is in usage.json. */
const LEDGER = "scripts/output/usage-languages.json";
const LIMIT_RUPEES = 150;
/** Sarvam allows 60 requests a minute to the language model. */
const CALLS_PER_MINUTE = 50;

type Totals = Usage & { calls: number; rupees: number };
const zero = (): Totals => ({ calls: 0, inputTokens: 0, outputTokens: 0, reasoningTokens: 0, rupees: 0 });

/** Keeps the Alice demo under its limit, counted across every run through a file on disk. */
export async function openBudget() {
  const total: Totals = await readFile(LEDGER, "utf8").then(JSON.parse, (error) => {
    if (error.code === "ENOENT") return zero();
    throw error;
  });
  const run = zero();
  /** Money set aside for calls that are still running. */
  let reserved = 0;
  /** When the next request to the language model may start. */
  let nextStart = 0;

  const add = (to: Totals, usage: Usage, rupees: number) => {
    to.calls++;
    to.inputTokens += usage.inputTokens;
    to.outputTokens += usage.outputTokens;
    to.reasoningTokens += usage.reasoningTokens;
    to.rupees += rupees;
  };

  const hooks: ChatHooks = {
    async beforeCall(promptText) {
      const start = Math.max(Date.now(), nextStart);
      nextStart = start + 60_000 / CALLS_PER_MINUTE;
      await new Promise((resolve) => setTimeout(resolve, start - Date.now()));

      // No tokenizer here, so assume one token per character, which is far too many.
      const worstCase =
        promptText.length * RUPEES.perInputToken + MAX_OUTPUT_TOKENS * RUPEES.perOutputToken;
      if (total.rupees + reserved + worstCase > LIMIT_RUPEES) {
        throw new Error(`Stopped: the next call could pass the ₹${LIMIT_RUPEES} limit.`);
      }
      reserved += worstCase;

      return (usage, answer) => {
        reserved -= worstCase;
        // A call that fails without reporting usage is counted at its worst case.
        const rupees = usage
          ? usage.inputTokens * RUPEES.perInputToken + usage.outputTokens * RUPEES.perOutputToken
          : worstCase;
        const counted = usage ?? { inputTokens: 0, outputTokens: 0, reasoningTokens: 0 };
        add(run, counted, rupees);
        add(total, counted, rupees);
        // Written synchronously, so that calls running side by side cannot mix up the file.
        mkdirSync("scripts/output", { recursive: true });
        appendFileSync("scripts/output/answers.log", `${answer ?? "(no answer)"}\n\n`);
        writeFileSync(LEDGER, JSON.stringify(total, null, 2) + "\n");
      };
    },
  };

  /** Counts a call with a known price, such as speech, before it is made. */
  function spend(rupees: number) {
    if (total.rupees + reserved + rupees > LIMIT_RUPEES) {
      throw new Error(`Stopped: the next call would pass the ₹${LIMIT_RUPEES} limit.`);
    }
    const none = { inputTokens: 0, outputTokens: 0, reasoningTokens: 0 };
    add(run, none, rupees);
    add(total, none, rupees);
    mkdirSync("scripts/output", { recursive: true });
    writeFileSync(LEDGER, JSON.stringify(total, null, 2) + "\n");
  }

  /** For calls whose price is small and known. */
  const reserve: Reserve = async (rupees) => {
    spend(rupees);
    return async () => {};
  };

  const line = (label: string, t: Totals) =>
    `${label}: ${t.calls} calls, ${t.inputTokens} input + ${t.outputTokens} output tokens (${t.reasoningTokens} reasoning), ₹${t.rupees.toFixed(2)}`;

  return { hooks, spend, reserve, run, total, report: () => `${line("This run", run)}\n${line("All runs", total)}` };
}
