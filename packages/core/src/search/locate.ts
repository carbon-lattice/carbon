import { withoutFrontmatter } from "../parser/parse-note";
import type { TextRange } from "../types";
import { isLookedUp, isText } from "./filter";
import { parseQuery, wantedLeaves } from "./query";
import { sourceFinder, textFinder } from "./source";

/**
 * Where a note first has what the user searched for (`parseQuery`). What
 * is looked for in a line, a section, a task or by a regular expression
 * goes first; then a word that starts with one of the words, or a phrase,
 * compared as the index compares words (`fold`): case, the diacritics of
 * Latin letters and look-alike letters such as "е" and "ё" do not matter.
 * What is excluded, and filters such as `path:`, are not looked for. The
 * frontmatter is skipped, as the index skips it. `null` if the body has
 * none, such as when only the title matched.
 *
 * Markdown syntax is not skipped: a word inside the address of a link
 * counts, though the index leaves it out.
 */
export function firstMatch(text: string, query: string): number | null {
  const parsed = parseQuery(query);
  if (parsed === null) return null;
  const leaves = wantedLeaves(parsed);
  const found: TextRange[] = [];
  for (const leaf of leaves) {
    if (isText(leaf) || !isLookedUp(leaf) || "property" in leaf) continue;
    const range = sourceFinder(leaf)(text);
    if (range !== null) found.push(range);
  }
  if (found.length > 0) return Math.min(...found.map(({ start }) => start));
  const texts = leaves.filter(isText);
  if (texts.length === 0) return null;
  return textFinder({ any: texts })(withoutFrontmatter(text))?.start ?? null;
}
