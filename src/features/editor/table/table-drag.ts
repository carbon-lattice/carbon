/*
 * Where a row or a column of a drawn table dragged by its handle goes:
 * worked out from where the rows or the columns are drawn, along the one
 * direction they are moved in.
 */

/** Where an item is drawn along the direction it moves in. */
export interface Span {
  start: number;
  end: number;
}

/**
 * Where the item at `from` dragged to `pointer` goes: past the middle of
 * an item, it goes beyond it. `index` is the place it takes once moved,
 * `edge` where the line that shows it is drawn: between two items, or at
 * the outer edge of the first or the last. Null with no items.
 */
export function dropTarget(
  items: readonly Span[],
  pointer: number,
  from: number,
): { index: number; edge: number } | null {
  if (items.length === 0) return null;
  // How many items it goes after.
  let before = 0;
  for (const item of items) {
    if ((item.start + item.end) / 2 < pointer) before++;
  }
  const edge = before === 0 ? items[0]!.start : items[before - 1]!.end;
  // Taken out of its place first: the items after it move up by one.
  const index = before > from ? before - 1 : before;
  return { index, edge };
}

/** The item `pointer` is over, by where the items are drawn; null if none. */
export function itemAt(items: readonly Span[], pointer: number): number | null {
  const index = items.findIndex(
    (item) => item.start <= pointer && pointer < item.end,
  );
  return index === -1 ? null : index;
}
