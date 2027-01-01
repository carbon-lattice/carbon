/**
 * The suggestions for `word` of several dictionaries in one list. Each
 * list keeps its order, the likeliest first; of the next ones, the closest
 * to what was written goes first, so a slip in a Polish word is not
 * followed by English ones only as that dictionary was asked first.
 */
export function mergeSuggestions(
  word: string,
  lists: readonly (readonly string[])[],
): string[] {
  const written = word.toLowerCase();
  const left = lists.map((list) =>
    list.map((text) => ({
      text,
      distance: editDistance(written, text.toLowerCase()),
    })),
  );
  const merged = new Set<string>();
  for (;;) {
    let closest: (typeof left)[number] | null = null;
    for (const list of left) {
      if (list.length === 0) continue;
      if (closest === null || list[0].distance < closest[0].distance) {
        closest = list;
      }
    }
    const next = closest?.shift();
    if (next === undefined) return [...merged];
    merged.add(next.text);
  }
}

/** How many letters to put in, take out or change to make `a` into `b`. */
function editDistance(a: string, b: string): number {
  let above = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row.push(
        Math.min(
          above[j] + 1,
          row[j - 1] + 1,
          above[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
        ),
      );
    }
    above = row;
  }
  return above[b.length];
}
