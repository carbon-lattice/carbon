import { EditorView } from "@codemirror/view";
import { noteSize } from "../editor-theme";
import { CALLOUT_COLORS } from "./live-preview-callout";
import { TASK_BOX, TASK_GAP } from "./task-size";

/**
 * Live preview (ARCHITECTURE.md, section 8): the marks of Markdown are
 * hidden and only the formatting shows, except in the element the cursor is
 * in, which shows its raw Markdown so it can be edited.
 *
 * Covers headings, bold, italic, strikethrough, inline code, small text
 * below and above the line (`<sub>`, `<sup>`), wiki links,
 * lists, task checkboxes, quotes, callouts, horizontal rules, code
 * blocks (`live-preview-code.ts`) and footnotes (`live-preview-footnote.ts`). Hiding is decoration only: the text of the note changes only
 * when the user types or ticks a task.
 */
/** The look of what live preview draws: marks, lists, tasks, quotes. */
export const livePreviewTheme = EditorView.baseTheme({
  ".cm-inline-code": {
    padding: "1px 2px",
    border: "1px solid var(--cb-line)",
    borderRadius: "4px",
    backgroundColor: "var(--cb-code)",
    fontSize: noteSize(13),
    // Broken over two lines, each part is a box of its own.
    WebkitBoxDecorationBreak: "clone",
    boxDecorationBreak: "clone",
  },
  // "pre" or "pre-wrap", as the setting says (`useNoteStyle`): "pre", not
  // "nowrap", keeps the spaces of the code.
  ".cm-code-short": { whiteSpace: "var(--cb-short-code-wrap, pre)" },
  ".cm-code-middle": { whiteSpace: "var(--cb-middle-code-wrap, pre-wrap)" },
  ".cm-unseen, .cm-unseen *": { color: "transparent" },
  // Small text below and above the line (`toggleSubscript`).
  ".cm-sub": { verticalAlign: "sub", fontSize: "0.75em" },
  ".cm-sup": { verticalAlign: "super", fontSize: "0.75em" },
  // A code block is drawn line by line: every line carries the sides of
  // the box, the first and the last one close it.
  ".cm-line.cm-code": {
    padding: "0 16px",
    borderLeft: "1px solid var(--cb-line)",
    borderRight: "1px solid var(--cb-line)",
    backgroundColor: "var(--cb-code)",
    fontFamily: "var(--cb-mono-font)",
    fontVariantLigatures: "var(--cb-mono-ligatures)",
    fontSize: noteSize(13),
    lineHeight: "1.6",
  },
  ".cm-line.cm-code-first": {
    borderTop: "1px solid var(--cb-line)",
    borderRadius: "6px 6px 0 0",
  },
  ".cm-line.cm-code-last": {
    borderBottom: "1px solid var(--cb-line)",
    borderRadius: "0 0 6px 6px",
  },
  ".cm-line.cm-code-first.cm-code-last": { borderRadius: "6px" },
  ".cm-bullet": { position: "relative", color: "transparent" },
  ".cm-bullet::after": {
    content: '"•"',
    position: "absolute",
    left: "50%",
    transform: "translateX(-50%)",
    color: "var(--cb-faint)",
  },
  // A quiet line below the link,
  // dashed for a note that does not exist yet, so not by color alone.
  ".cm-wiki-link": {
    color: "var(--cb-link)",
    borderBottom: "1px solid var(--cb-line-strong)",
  },
  ".cm-wiki-link.cm-wiki-link-missing": { borderBottomStyle: "dashed" },
  // Under the pointer the line takes the link color, the text keeps it.
  ".cm-wiki-link:hover": { borderBottomColor: "var(--cb-link)" },
  // A note that does not exist yet: the link color, muted, full again
  // under the pointer. The colors reach the text inside too: the
  // highlighting draws a link in a span of its own, in the link color,
  // inside or around this one.
  ".cm-wiki-link-missing, .cm-wiki-link-missing *": {
    color: "color-mix(in srgb, var(--cb-link) 55%, transparent)",
  },
  ".cm-wiki-link-missing:hover, .cm-wiki-link-missing:hover *": {
    color: "var(--cb-link)",
  },
  ".cm-wiki-link-separator": { color: "var(--cb-faint)" },
  // Drawn, not the box of the system: that one sits low and draws its
  // own coarse tick. Its edge is a border, which is kept to whole pixels:
  // a thin line, as sharp on every line. The tick is a drawing that fills
  // the box, so it is in the middle at any zoom.
  ".cm-task": {
    display: "inline-block",
    boxSizing: "border-box",
    width: `${TASK_BOX}em`,
    height: `${TASK_BOX}em`,
    marginRight: `${TASK_GAP}em`,
    border: "1px solid var(--cb-faint)",
    borderRadius: "0.28em",
    lineHeight: "0",
    // Its middle on the middle of the lower-case letters.
    verticalAlign: "-0.225em",
    cursor: "pointer",
  },
  ".cm-task svg": { display: "block", width: "100%", height: "100%" },
  ".cm-task:hover": { borderColor: "var(--cb-muted)" },
  ".cm-task-checked, .cm-task-checked:hover": {
    backgroundColor: "var(--cb-accent)",
    borderColor: "var(--cb-accent)",
  },
  ".cm-task path": {
    fill: "none",
    stroke: "var(--cb-on-accent)",
    strokeWidth: "1.9",
    strokeLinecap: "round",
    strokeLinejoin: "round",
  },
  // The "- [ ]" of a task while it is edited: always in the font its
  // letters were measured in (`rawTaskShift`), which is not to make the
  // line taller beside another one.
  ".cm-task-raw": { fontFamily: "var(--font-sans)", lineHeight: "1" },
  ".cm-task-done": {
    color: "var(--cb-faint)",
    textDecoration: "line-through",
  },
  ".cm-line.cm-quote": {
    paddingLeft: "16px",
    borderLeft: "2px solid var(--cb-line-strong)",
    color: "var(--cb-muted)",
  },
  // A callout is drawn line by line too, as a rounded box tinted with
  // its color; the color comes from the class of its type.
  ".cm-line.cm-callout": {
    padding: "0 16px",
    backgroundColor:
      "color-mix(in srgb, var(--cb-callout) var(--cb-callout-tint), transparent)",
  },
  // Less room above than below: the space of the line above the capitals
  // of the title reads as room already, while the last line ends on its
  // baseline. So the two look even.
  ".cm-line.cm-callout-first": {
    paddingTop: "7px",
    borderRadius: "8px 8px 0 0",
  },
  ".cm-line.cm-callout-last": {
    paddingBottom: "10px",
    borderRadius: "0 0 8px 8px",
  },
  ".cm-line.cm-callout-first.cm-callout-last": { borderRadius: "8px" },
  // Some room between the title and the body.
  ".cm-line.cm-callout-first:not(.cm-callout-last)": {
    paddingBottom: "6px",
  },
  ".cm-callout-title": { color: "var(--cb-callout)", fontWeight: "600" },
  // The icon of the type, centered on the line: its box is as tall as
  // the line and sits at its top, the drawing is in the middle of it.
  ".cm-callout-icon": {
    display: "inline-flex",
    alignItems: "center",
    height: "calc(var(--cb-note-line-height) * 1em)",
    verticalAlign: "top",
    marginRight: "0.45em",
    color: "var(--cb-callout)",
  },
  ".cm-callout-icon svg": {
    display: "block",
    width: "1.1em",
    height: "1.1em",
  },
  ...Object.fromEntries(
    CALLOUT_COLORS.map((color) => [
      `.cm-callout-${color}`,
      { "--cb-callout": `var(--cb-callout-${color})` },
    ]),
  ),
  ".cm-rule": {
    display: "inline-block",
    width: "100%",
    borderTop: "1px solid var(--cb-line-strong)",
    verticalAlign: "middle",
  },
});
