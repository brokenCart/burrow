import type { Problem as ServerProblem } from "./api";

export type Problem = Omit<ServerProblem, "problem"> & { problem: ServerProblem["problem"] | "offline" };

/** A live request that didn't work, and why. */
export class LiveError extends Error {
  constructor(readonly why: Problem) {
    super(why.problem);
  }
}

export const problemOf = (error: unknown): Problem =>
  error instanceof LiveError ? error.why : { problem: "unavailable" };

/** Sends something to one of the routes that call Sarvam. Throws LiveError if it is refused or fails. */
export async function ask<Result>(route: "pages" | "cards" | "translate" | "names" | "define" | "speak", body: object): Promise<Result> {
  let response: Response;
  try {
    response = await fetch(`/api/${route}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) return (await response.json()) as Result;
  } catch {
    throw new LiveError({ problem: "offline" });
  }
  const why = await response.json().catch(() => undefined);
  throw new LiveError(why?.problem ? why : { problem: "unavailable" });
}
