import { syntaxTree } from "@codemirror/language";
import { type Range } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";
import { holdingChanged, keepsFocus } from "../held-selection";
import { linkHost } from "../links/link-completion";
import { BAR_LINE, BAR_SIZE, aloneOnLine, embedLines } from "./embed-lines";
import { EmbedWidget, linkOf } from "./embed-widget";

/**
 * Embeds: `![[Note]]` shows that note in place, `![[Note#Heading]]` the
 * section of that heading, drawn as reading mode draws it, under a bar
 * with the name of the note and of the heading: a click on the name opens
 * the note, one on the heading opens it at that heading. The note is
 * looked up again when the index changes, so an edit of the embedded note
 * shows. An embedded note shows its own embeds as text.
 *
 * An embed alone on its line is a block of its own (`embedLines`): the
 * line is the bar of the box, and while the cursor is on it, its Markdown
 * is edited right there, in the bar, the note below. Blocks that replace
 * a whole line only come from a state field, which cannot see whether the
 * editor has the focus, as for tables: the Markdown shows while the
 * cursor is on the line. An embed with text beside it on its line is
 * drawn in the line, and shows its Markdown above the box while edited.
 */
export const embedPreview = [
  embedLines(),
  ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;

      constructor(view: EditorView) {
        this.decorations = decorate(view);
      }

      update(update: ViewUpdate) {
        const changed =
          update.docChanged ||
          update.viewportChanged ||
          update.selectionSet ||
          update.focusChanged ||
          holdingChanged(update) ||
          syntaxTree(update.startState) !== syntaxTree(update.state);
        if (changed) this.decorations = decorate(update.view);
      }
    },
    { decorations: (plugin) => plugin.decorations },
  ),
  EditorView.baseTheme({
    // The line of an embed alone on it, being edited: the bar of its box,
    // its Markdown in it, the note below (`.cm-embed-under`).
    ".cm-line.cm-embed-bar": {
      marginTop: "4px",
      padding: "5px 12px",
      // As the bar it takes the place of (`.cm-embed-title`): the same
      // size and height, so the box does not jump as the cursor comes in.
      fontSize: BAR_SIZE,
      lineHeight: BAR_LINE,
      border: "1px solid var(--cb-line-strong)",
      borderBottomColor: "var(--cb-line)",
      borderRadius: "6px 6px 0 0",
    },
    ".cm-embed.cm-embed-under": {
      marginTop: "0",
      borderTop: "none",
      borderRadius: "0 0 6px 6px",
    },
    ".cm-embed-heading:hover": { color: "var(--cb-fg)" },
    ".cm-embed": {
      display: "block",
      margin: "4px 0",
      border: "1px solid var(--cb-line-strong)",
      borderRadius: "6px",
      overflow: "hidden",
      cursor: "default",
      // The note text around it is wrapped as a line of the editor.
      whiteSpace: "normal",
    },
    ".cm-embed-title": {
      display: "flex",
      gap: "6px",
      padding: "5px 12px",
      borderBottom: "1px solid var(--cb-line)",
      color: "var(--cb-muted)",
      fontFamily: "var(--cb-ui-font)",
      fontSize: BAR_SIZE,
      fontWeight: "600",
      lineHeight: BAR_LINE,
    },
    ".cm-embed-name": {
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
      cursor: "pointer",
    },
    ".cm-embed-name:hover": { color: "var(--cb-fg)" },
    ".cm-embed-heading": {
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
      color: "var(--cb-faint)",
      fontWeight: "400",
      cursor: "pointer",
    },
    ".cm-embed-body": { padding: "8px 12px" },
    ".cm-embed-empty": { color: "var(--cb-faint)" },
    ".cm-embed-page": {
      marginLeft: "auto",
      flexShrink: "0",
      color: "var(--cb-faint)",
      fontWeight: "400",
      fontVariantNumeric: "tabular-nums",
    },
    // An image is shown bare, as one written in Markdown.
    ".cm-embed.cm-embed-bare": { border: "none", borderRadius: "0" },
    ".cm-embed-image img, .cm-embed-video video": {
      display: "block",
      maxWidth: "100%",
    },
    ".cm-embed-video": { backgroundColor: "#000" },
    ".cm-embed-video video": { margin: "0 auto", maxHeight: "70vh" },
    ".cm-embed-audio": { padding: "8px 12px" },
    ".cm-embed-audio audio": { display: "block", width: "100%" },
    ".cm-embed-pdf": { height: "min(560px, 75vh)" },
    ".cm-embed-missing": {
      display: "inline-block",
      padding: "1px 6px",
      border: "1px dashed var(--cb-line-strong)",
      borderRadius: "4px",
      fontSize: "13px",
      color: "var(--cb-faint)",
    },
  }),
];

function decorate(view: EditorView): DecorationSet {
  const { state } = view;
  if (state.facet(linkHost) === null) return Decoration.none;
  const ranges: Range<Decoration>[] = [];
  const editing = (from: number, to: number) =>
    keepsFocus(view) &&
    state.selection.ranges.some(
      (range) => range.from <= to && range.to >= from,
    );

  for (const { from, to } of view.visibleRanges) {
    syntaxTree(state).iterate({
      from,
      to,
      enter({ name, node }) {
        if (name === "Table") return false;
        if (name !== "WikiLink") return;
        if (node.from === 0 || state.sliceDoc(node.from - 1, node.from) !== "!")
          return;
        // Alone on its line: a block of its own (`embedLines`).
        if (aloneOnLine(state, node.from - 1, node.to)) return;
        const link = linkOf(node, (a, b) => state.sliceDoc(a, b));
        if (link.target === "") return;
        const widget = new EmbedWidget(link, "whole");
        const start = node.from - 1;
        if (editing(start, node.to)) {
          // Being edited: the Markdown stays, the note follows it.
          ranges.push(Decoration.widget({ widget, side: 1 }).range(node.to));
        } else {
          ranges.push(Decoration.replace({ widget }).range(start, node.to));
        }
      },
    });
  }
  return Decoration.set(ranges, true);
}
