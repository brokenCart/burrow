/** Everything that keeps the Sarvam bill down. All of it resets at midnight in India. Accounts in UNLIMITED_EMAILS have no limits. */
export const LIMITS = {
  /** For each signed-in reader. */
  perDay: {
    chapters: 6,
    meanings: 100,
    clips: 40,
    /** Names of books, authors and chapters to translate. About ₹0.05 each. */
    names: 300,
    /** Pages of a PDF to read. A chapter has 20 at most. */
    pages: 60,
  },
  /**
   * A request that fails doesn't count, but Sarvam may still charge for it. After this many
   * a day they count after all, so that nobody can use up the site's money on failures.
   */
  freeFailuresPerDay: 20,
  /**
   * The server can't check what a chapter is, so one that is longer than this counts as
   * two, and so on. It is about 20,000 characters of the book: each is sent twice, once
   * to be translated and once for the cards.
   */
  charactersPerChapter: 40_000,
  /** Across all readers with limits. Every call of theirs stops here. */
  siteRupeesPerDay: 150,
} as const;

/** What Sarvam charges, from https://docs.sarvam.ai/api/getting-started/pricing on 27 December 2026. */
export const RUPEES = {
  perInputToken: 10 / 1_000_000,
  perOutputToken: 25 / 1_000_000,
  perPrismToken: 4 / 1_000_000,
  perCharacterTranslated: 2 / 1000,
  perPageRead: 0.5,
  perCharacterSpoken: 2 / 1000,
  perSecondHeard: 0.49 / 60,
} as const;

/** The largest part of a PDF to send at once. As text it takes a third more, and Vercel allows 4.5 MB. */
export const MOST_PDF_BYTES = 3_200_000;
