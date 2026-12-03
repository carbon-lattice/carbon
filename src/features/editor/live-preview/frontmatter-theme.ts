/* The look of the properties block and of its YAML in source mode. */
import { EditorView } from "@codemirror/view";
import { noteSize } from "../editor-theme";

export const frontmatterTheme = EditorView.baseTheme({
  ".cm-frontmatter": {
    display: "grid",
    gridTemplateColumns: "minmax(5.5em, max-content) 1fr auto",
    columnGap: "16px",
    rowGap: "2px",
    // A part of the note of its own, as the inline title above it: the
    // line below runs across the whole column, past the padding of the
    // text, and the space around it is the title's.
    margin: "0 calc(-1 * var(--cb-note-pad)) 24px",
    padding: "0 var(--cb-note-pad) 24px",
    borderBottom: "1px solid var(--cb-line)",
    fontFamily: "var(--font-sans)",
    fontSize: noteSize(13),
    lineHeight: "1.5",
    cursor: "text",
  },
  ".cm-frontmatter-row": { display: "contents" },
  ".cm-frontmatter-key, .cm-frontmatter-value": {
    minWidth: "0",
    padding: "2px 4px",
    margin: "0 -4px",
    borderRadius: "4px",
    overflowWrap: "anywhere",
  },
  ".cm-frontmatter-key": { color: "var(--cb-faint)" },
  ".cm-frontmatter-value": {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "4px 6px",
    color: "var(--cb-muted)",
  },
  ".cm-frontmatter-editable": { cursor: "pointer" },
  ".cm-frontmatter-editable:hover": {
    backgroundColor: "var(--cb-raise)",
  },
  ".cm-frontmatter-empty": { color: "var(--cb-faint)" },
  ".cm-frontmatter-chip": {
    padding: "0 7px",
    border: "1px solid var(--cb-line-strong)",
    borderRadius: "999px",
    fontSize: noteSize(12),
  },
  ".cm-frontmatter-tag": { color: "var(--cb-link)" },
  ".cm-frontmatter-input": {
    width: "100%",
    minWidth: "0",
    padding: "0 4px",
    margin: "0 -4px",
    border: "1px solid var(--cb-line-strong)",
    borderRadius: "4px",
    backgroundColor: "var(--cb-bg)",
    color: "var(--cb-fg)",
    font: "inherit",
    outline: "none",
  },
  ".cm-frontmatter-check": {
    margin: "0",
    accentColor: "var(--cb-accent)",
    cursor: "pointer",
  },
  ".cm-frontmatter-remove": {
    alignSelf: "center",
    width: "20px",
    height: "20px",
    padding: "0",
    border: "none",
    borderRadius: "4px",
    background: "none",
    color: "var(--cb-faint)",
    cursor: "pointer",
    opacity: "0",
  },
  ".cm-frontmatter-row:hover .cm-frontmatter-remove, .cm-frontmatter-remove:focus-visible":
    { opacity: "1" },
  ".cm-frontmatter-remove:hover": {
    backgroundColor: "var(--cb-raise)",
    color: "var(--cb-fg)",
  },
  ".cm-frontmatter-actions": {
    gridColumn: "1 / -1",
    display: "flex",
    gap: "8px",
    paddingTop: "12px",
  },
  // Quiet buttons with an icon, framed so they read as buttons.
  ".cm-frontmatter-action": {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    height: "26px",
    padding: "0 10px 0 8px",
    border: "1px solid var(--cb-line)",
    borderRadius: "6px",
    background: "none",
    color: "var(--cb-muted)",
    font: "inherit",
    cursor: "pointer",
    transition: "background-color 100ms, color 100ms, border-color 100ms",
  },
  ".cm-frontmatter-action:hover": {
    backgroundColor: "var(--cb-raise)",
    borderColor: "var(--cb-line-strong)",
    color: "var(--cb-fg)",
  },
  ".cm-frontmatter-action svg": {
    width: "14px",
    height: "14px",
    flexShrink: "0",
  },
  // The YAML while it is edited: none of the Markdown styles the editor
  // gives it, such as a heading for a line above "---".
  ".cm-line.cm-frontmatter-source": {
    fontFamily: "var(--cb-mono-font)",
    fontSize: noteSize(13),
    color: "var(--cb-muted)",
  },
  ".cm-line.cm-frontmatter-source *": {
    font: "inherit",
    color: "inherit",
    textDecoration: "none",
  },
  // Colored as a code block is: greys and the link color. Keys stand out,
  // the marks between them are quiet, values are in the link color.
  ".cm-line.cm-frontmatter-source .cm-yaml-key": { color: "var(--cb-fg)" },
  ".cm-line.cm-frontmatter-source .cm-yaml-fence, .cm-line.cm-frontmatter-source .cm-yaml-punct, .cm-line.cm-frontmatter-source .cm-yaml-comment":
    { color: "var(--cb-faint)" },
  ".cm-line.cm-frontmatter-source .cm-yaml-string, .cm-line.cm-frontmatter-source .cm-yaml-atom, .cm-line.cm-frontmatter-source .cm-yaml-link":
    { color: "var(--cb-link)" },
  ".cm-line.cm-frontmatter-source .cm-yaml-link": {
    textDecoration: "underline",
    textDecorationColor: "color-mix(in srgb, var(--cb-link) 40%, transparent)",
    textUnderlineOffset: "2px",
  },
  // The closing "---", and the line below it as below the block.
  ".cm-line.cm-frontmatter-end": {
    margin: "0 calc(-1 * var(--cb-note-pad))",
    padding: "0 var(--cb-note-pad) 24px",
    borderBottom: "1px solid var(--cb-line)",
  },
  ".cm-line.cm-frontmatter-after": { paddingTop: "24px" },
  ".cm-line.cm-frontmatter-gap": { height: "0", overflow: "hidden" },
});
