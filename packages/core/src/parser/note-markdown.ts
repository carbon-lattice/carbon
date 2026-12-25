import type { MarkdownConfig } from "@lezer/markdown";
import { blockId } from "./block-id";
import { footnote } from "./footnote";
import { hashtag } from "./hashtag";
import { highlightMark } from "./highlight-mark";
import { math } from "./math";
import { noteComment } from "./note-comment";
import { wikiLink } from "./wiki-link";

/**
 * What Carbon adds to GitHub Flavored Markdown, in one list: the parser of
 * the index and every editor of the app take it, so they cannot read a
 * note differently (ADR-012).
 */
export const noteMarkdown: MarkdownConfig[] = [
  highlightMark,
  wikiLink,
  hashtag,
  blockId,
  noteComment,
  footnote,
  math,
];
