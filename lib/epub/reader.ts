/**
 * Goes up by one whenever EPUBs are read differently: when parse.ts, or anything it uses, gives
 * another text or other chapters for a real book. Books that are here already are then read again.
 */
export const READER = 2;
