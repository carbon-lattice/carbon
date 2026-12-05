import type { TextRange } from "@carbon-lattice/core";

/**
 * Offsets of letters, as fuzzysort gives the ones that matched, as
 * ranges: letters side by side in one.
 */
export function rangesOf(indexes: readonly number[]): TextRange[] {
  const ranges: TextRange[] = [];
  for (const index of [...indexes].sort((a, b) => a - b)) {
    const last = ranges[ranges.length - 1];
    if (last?.end === index) last.end = index + 1;
    else ranges.push({ start: index, end: index + 1 });
  }
  return ranges;
}
