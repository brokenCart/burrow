import type { useWordCursor } from "@/lib/use-word-cursor";

type Keyboard = ReturnType<typeof useWordCursor>;

/** Where the Tab key enters a text. It has a fixed place, so that focusing it never scrolls the page. */
export const WordKeysEntry = ({ keyboard, label }: { keyboard: Keyboard; label: string }) => (
  <span
    role="button"
    tabIndex={keyboard.cursor ? -1 : 0}
    aria-label={label}
    onFocus={keyboard.start}
    className="fixed top-0 left-0 size-px opacity-0"
  />
);

/** Says how the keys work, while one of the words has the focus. The text before it has to be a `peer`. */
export const WordKeysHint = ({ children }: { children: string }) => (
  <p
    role="status"
    className="panel fixed inset-x-0 bottom-0 z-20 hidden bg-ink px-gutter pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] text-center text-label text-white peer-has-[[data-cursor]:focus]:block"
  >
    {children}
  </p>
);
