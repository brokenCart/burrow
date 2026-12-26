import { signedInReader } from "@/lib/auth";

export type LimitsAnswer = { unlimited: boolean };

/** Whether the reader who asks has no limits, so that the app doesn't tell them about any. */
export async function GET(request: Request) {
  const reader = await signedInReader(request.headers).catch(() => undefined);
  const answer: LimitsAnswer = { unlimited: reader?.unlimited ?? false };
  return Response.json(answer, { headers: { "cache-control": "no-store" } });
}
