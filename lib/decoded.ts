/** Turns "a%20b" into "a b". What isn't a proper code, as in "50%.png", stays as it is instead of failing. */
export const decoded = (text: string) =>
  text.replace(/(?:%[\da-f]{2})+/gi, (codes) => {
    try {
      return decodeURIComponent(codes);
    } catch {
      return codes;
    }
  });
