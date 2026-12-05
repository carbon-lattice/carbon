import { Tag, tags } from "@lezer/highlight";
import type { InlineContext, MarkdownConfig } from "@lezer/markdown";

/**
 * The style of highlighted text, for the editor to draw it marked: no tag
 * of `@lezer/highlight` means that.
 */
export const highlightTag = Tag.define();

/** Punctuation, as `@lezer/markdown` tells it for its delimiters. */
const PUNCTUATION = /[\p{S}\p{P}]/u;

const EQUALS = 61; // =

const DELIMITER = { resolve: "Highlight", mark: "HighlightMark" };

/**
 * Highlighted text in Lezer Markdown, as in Obsidian: `==text==`, read as
 * strikethrough is, with the same rules for where the marks may open and
 * close; only exactly two "=" are marks. The editor and the indexer both use it (ADR-012).
 *
 * ```
 * Highlight          "==text=="
 *   HighlightMark    "=="
 *   HighlightMark    "=="
 * ```
 */
export const highlightMark: MarkdownConfig = {
  defineNodes: [
    { name: "Highlight", style: { "Highlight/...": highlightTag } },
    { name: "HighlightMark", style: tags.processingInstruction },
  ],
  parseInline: [
    {
      name: "Highlight",
      parse(cx: InlineContext, next: number, pos: number): number {
        // Exactly two: "===" is text, as a rule drawn with it.
        if (
          next !== EQUALS ||
          cx.char(pos + 1) !== EQUALS ||
          cx.char(pos + 2) === EQUALS ||
          cx.char(pos - 1) === EQUALS
        ) {
          return -1;
        }
        const before = cx.slice(pos - 1, pos);
        const after = cx.slice(pos + 2, pos + 3);
        const spaceBefore = /\s|^$/.test(before);
        const spaceAfter = /\s|^$/.test(after);
        const markBefore = PUNCTUATION.test(before);
        const markAfter = PUNCTUATION.test(after);
        return cx.addDelimiter(
          DELIMITER,
          pos,
          pos + 2,
          !spaceAfter && (!markAfter || spaceBefore || markBefore),
          !spaceBefore && (!markBefore || spaceAfter || markAfter),
        );
      },
      after: "Emphasis",
    },
  ],
};
