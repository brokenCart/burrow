/** Everything that keeps the Sarvam bill down. All of it resets at midnight in India. */
export const LIMITS = {
  /** For each signed-in reader. */
  perDay: {
    chapters: 3,
    /** Of original text. The server can't check what a chapter is, so its size is limited too. */
    characters: 120_000,
    meanings: 50,
    clips: 20,
  },
  /** Across all readers. Every Sarvam call stops here. */
  siteRupeesPerDay: 50,
} as const;

/** What Sarvam charges, from https://docs.sarvam.ai/api/getting-started/pricing on 26 December 2026. */
export const RUPEES = {
  perInputToken: 10 / 1_000_000,
  perOutputToken: 25 / 1_000_000,
  perCharacterSpoken: 2 / 1000,
  perSecondHeard: 0.49 / 60,
} as const;
