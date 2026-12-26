/** Between the button and its list, and between the list and the edge of the screen. */
const GAP = 6;
const EDGE = 12;

export type ListPlace = { above: boolean; alignRight: boolean; maxHeight: number };

/** Where a button's list opens: below it if there is room, or else on the side that has more. */
export function listPlace(
  button: { top: number; bottom: number; left: number; right: number },
  screen: { width: number; height: number },
  rows: number,
  rowHeight: number,
): ListPlace {
  const below = screen.height - button.bottom - GAP - EDGE;
  const over = button.top - GAP - EDGE;
  const needed = rows * rowHeight;
  const above = needed > below && over > below;
  const room = above ? over : below;
  return {
    above,
    alignRight: button.left + button.right > screen.width,
    // A list that has to scroll ends in the middle of a row, to show that there is more.
    maxHeight: needed <= room ? needed : (Math.max(1, Math.floor(room / rowHeight - 0.5)) + 0.5) * rowHeight,
  };
}
