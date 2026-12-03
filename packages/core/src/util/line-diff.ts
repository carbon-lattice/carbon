/** How many lines one text adds and removes to become another. */
export interface LineChanges {
  added: number;
  removed: number;
}

/**
 * Past so many edits the texts are counted as wholly different: the
 * count stays cheap for two texts with little in common.
 */
const MAX_EDITS = 4000;

/**
 * The lines `before` loses and `after` gains, as a diff of the two shows
 * them: a changed line is one removed and one added. Myers' algorithm,
 * counting only the length of the shortest edit.
 */
export function lineChanges(before: string, after: string): LineChanges {
  if (before === after) return { added: 0, removed: 0 };
  const [a, b] = numberLines(splitLines(before), splitLines(after));
  // The lines both start and end with take no part.
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) {
    start++;
  }
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const n = endA - start;
  const m = endB - start;
  const edits =
    editCount(a.subarray(start, endA), b.subarray(start, endB)) ?? n + m;
  // An edit is a removal or an addition; their difference is the change
  // in length.
  const added = (edits + m - n) / 2;
  return { added, removed: edits - added };
}

function splitLines(text: string): string[] {
  return text === "" ? [] : text.split(/\r?\n/);
}

/** The lines as numbers, equal lines the same number: faster to compare. */
function numberLines(
  a: readonly string[],
  b: readonly string[],
): [Int32Array, Int32Array] {
  const ids = new Map<string, number>();
  const id = (line: string) => {
    let known = ids.get(line);
    if (known === undefined) {
      known = ids.size;
      ids.set(line, known);
    }
    return known;
  };
  return [Int32Array.from(a, id), Int32Array.from(b, id)];
}

/** The fewest removals and additions that turn `a` into `b`, or `null` past `MAX_EDITS`. */
function editCount(a: Int32Array, b: Int32Array): number | null {
  const n = a.length;
  const m = b.length;
  if (n === 0 || m === 0) return n + m;
  const max = Math.min(n + m, MAX_EDITS);
  // The furthest `x` reached on each diagonal `k = x - y`, at `max + k`.
  const reach = new Int32Array(2 * max + 2);
  for (let d = 0; d <= max; d++) {
    for (let k = -d; k <= d; k += 2) {
      let x =
        k === -d || (k !== d && reach[max + k - 1] < reach[max + k + 1])
          ? reach[max + k + 1]
          : reach[max + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) {
        x++;
        y++;
      }
      reach[max + k] = x;
      if (x >= n && y >= m) return d;
    }
  }
  return null;
}
