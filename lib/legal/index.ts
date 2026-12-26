import type { LanguageCode } from "../config/languages";
import { ISSUES } from "../config/site";
import { bn } from "./bn";
import { en, type LegalText } from "./en";
import { gu } from "./gu";
import { hi } from "./hi";
import { kn } from "./kn";
import { ml } from "./ml";
import { mr } from "./mr";
import { or } from "./or";
import { pa } from "./pa";
import { ta } from "./ta";
import { te } from "./te";

/** The privacy policy and the terms. Only for their own pages, because together they are large. */
export const LEGAL: Record<LanguageCode, LegalText> = { bn, en, gu, hi, kn, ml, mr, or, pa, ta, te };

const LINKS = {
  privacy: "/privacy",
  issues: ISSUES,
  sarvam: "https://www.sarvam.ai",
  sarvamPolicy: "https://www.sarvam.ai/privacy-policy",
  vercelPolicy: "https://vercel.com/legal/privacy-policy",
  upstashPolicy: "https://upstash.com/privacy",
  googlePolicy: "https://policies.google.com/privacy",
  googleConnections: "https://myaccount.google.com/connections",
};

/** Splits text at its links, which are written as [words](name). */
export function withLinks(text: string): { text: string; href?: string }[] {
  // Every third piece is plain text, followed by the words of a link and its name.
  const pieces = text.split(/\[([^\]]+)\]\((\w+)\)/);
  return pieces.flatMap((piece, i) => {
    if (i % 3 === 2 || !piece) return [];
    return i % 3 === 0 ? { text: piece } : { text: piece, href: LINKS[pieces[i + 1] as keyof typeof LINKS] };
  });
}
