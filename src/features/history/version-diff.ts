import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { syntaxHighlighting } from "@codemirror/language";
import { unifiedMergeView } from "@codemirror/merge";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import {
  blockId,
  footnote,
  hashtag,
  noteComment,
  wikiLink,
} from "@carbon/core";
import { codeLanguage } from "../editor/code/code-languages";
import { editorTheme, markdownHighlight } from "../editor/editor-theme";

/**
 * A read-only editor that shows `text` as Markdown source, with what it
 * changed from `original`: added lines tinted green, the removed ones
 * drawn above them in red, long stretches left as they were folded away.
 */
export function versionDiffView(
  parent: HTMLElement,
  text: string,
  original: string,
  /** The text of a folded stretch, with `$` for how many lines it holds. */
  unchanged: string,
): EditorView {
  return new EditorView({
    parent,
    state: EditorState.create({
      doc: text,
      extensions: [
        EditorView.lineWrapping,
        markdown({
          base: markdownLanguage,
          codeLanguages: codeLanguage,
          extensions: [wikiLink, hashtag, blockId, noteComment, footnote],
        }),
        syntaxHighlighting(markdownHighlight),
        unifiedMergeView({
          original,
          mergeControls: false,
          gutter: false,
          collapseUnchanged: { margin: 3, minSize: 6 },
        }),
        editorTheme,
        diffTheme,
        EditorState.phrases.of({ "$ unchanged lines": unchanged }),
        EditorView.editable.of(false),
        EditorState.readOnly.of(true),
      ],
    }),
  });
}

const green = "var(--cb-callout-green)";
const red = "var(--cb-callout-red)";
const tint = (color: string, amount = "var(--cb-callout-tint)") =>
  `color-mix(in srgb, ${color} ${amount}, transparent)`;

/**
 * Changes as the code blocks of a note show theirs: a tint across the
 * line and a bar at its left, so the mark does not rest on color alone.
 * The column of the note is kept, so the text stands where it does in
 * the note.
 */
const diffTheme = EditorView.theme({
  ".cm-changedLine, .cm-insertedLine": {
    backgroundColor: `${tint(green)} !important`,
    boxShadow: `-6px 0 0 ${tint(green)}, -8px 0 0 ${green}`,
  },
  ".cm-deletedChunk": {
    backgroundColor: `${tint(red)} !important`,
    boxShadow: `-6px 0 0 ${tint(red)}, -8px 0 0 ${red}`,
    paddingLeft: "0 !important",
  },
  ".cm-deletedChunk .cm-deletedLine": {
    backgroundColor: "transparent !important",
  },
  ".cm-changedText, .cm-insertedLine .cm-changedText": {
    background: `${tint(green, "28%")} !important`,
  },
  ".cm-deletedChunk .cm-deletedText, .cm-deletedChunk del": {
    background: `${tint(red, "28%")} !important`,
    textDecoration: "line-through",
    textDecorationColor: tint(red, "60%"),
  },
  ".cm-collapsedLines": {
    margin: "4px 0",
    padding: "2px 8px",
    borderRadius: "6px",
    color: "var(--cb-muted)",
    background: "var(--cb-raise) !important",
    fontSize: "0.85em",
    cursor: "default",
  },
  ".cm-collapsedLines:hover": {
    background: "var(--cb-selected) !important",
  },
  ".cm-collapsedLines::before, .cm-collapsedLines::after": {
    display: "none",
  },
});
