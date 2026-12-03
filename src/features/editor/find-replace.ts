import { openSearchPanel, search, searchKeymap } from "@codemirror/search";
import { EditorView, keymap } from "@codemirror/view";
import { FindPanel, panels } from "./find-panel";

/**
 * Find and replace in the note, with CodeMirror's search and a panel of
 * our own: a box in the top right corner of the note, as in VS Code, that
 * stays there while the note scrolls. The arrow at its left shows and
 * hides the replace row.
 *
 * - Ctrl+F: find; Ctrl+H: replace. On a Mac, Cmd takes the place of Ctrl.
 * - Enter / Shift+Enter, F3 / Shift+F3, Ctrl+G / Ctrl+Shift+G: the next /
 *   previous match. Typing in the find field goes to the first match from
 *   the selection on.
 * - In the replace field, Enter replaces the match and goes to the next,
 *   Ctrl+Enter replaces all.
 * - Escape closes the panel and puts the focus back in the text.
 *
 * Matches are highlighted in the text, and the panel counts them.
 */
export const findReplace = [
  search({ top: true, createPanel: (view) => new FindPanel(view) }),
  keymap.of([
    ...searchKeymap,
    { key: "Mod-h", run: openReplace, preventDefault: true },
  ]),
  EditorView.theme({
    // CodeMirror keeps its panels in a bar above the text. The box is
    // fixed to the corner of the note instead, so the bar stays empty.
    ".cm-panels, .cm-panels.cm-panels-top": {
      backgroundColor: "transparent",
      border: "none",
    },
    ".cb-find": {
      position: "fixed",
      zIndex: "20",
      boxSizing: "border-box",
      display: "grid",
      gridTemplateColumns: "auto minmax(0, 1fr) auto",
      gap: "4px",
      width: "min(440px, var(--cb-find-room, 440px))",
      padding: "4px 6px 4px 2px",
      border: "1px solid var(--cb-line)",
      borderRadius: "8px",
      backgroundColor: "var(--cb-panel)",
      boxShadow: "0 4px 16px rgb(0 0 0 / 0.12)",
      color: "var(--cb-fg)",
      fontFamily: "var(--font-sans)",
      fontSize: "13px",
      alignItems: "center",
    },
    // The replace row, while it is hidden.
    ".cb-find:not(.cb-find-expanded) .cb-find-replace-row": {
      display: "none",
    },
    ".cb-find-row": { display: "flex", alignItems: "center", gap: "2px" },
    // The arrow that shows the replace row: as tall as both rows.
    ".cb-find button.cb-find-expand": {
      gridRow: "1 / span 2",
      alignSelf: "stretch",
      height: "auto",
      minWidth: "20px",
      padding: "0",
    },
    ".cb-find:not(.cb-find-expanded) .cb-find-expand": { gridRow: "1" },
    ".cb-find-expand svg": { transition: "transform 100ms" },
    ".cb-find-expanded .cb-find-expand svg": { transform: "rotate(90deg)" },
    // The find field with the toggles inside it, as one field.
    ".cb-find-field": {
      display: "flex",
      alignItems: "center",
      gap: "1px",
      boxSizing: "border-box",
      height: "26px",
      paddingRight: "2px",
      border: "1px solid var(--cb-line)",
      borderRadius: "4px",
      backgroundColor: "var(--cb-bg)",
    },
    // Focused in the color of the focus rings of the app.
    ".cb-find-field:focus-within": { borderColor: "var(--cb-line-strong)" },
    ".cb-find-field[data-invalid=true]": { borderColor: "var(--cb-danger)" },
    ".cb-find input": {
      boxSizing: "border-box",
      width: "100%",
      minWidth: "0",
      height: "26px",
      padding: "0 6px",
      border: "1px solid var(--cb-line)",
      borderRadius: "4px",
      backgroundColor: "var(--cb-bg)",
      color: "var(--cb-fg)",
      font: "inherit",
      outline: "none",
    },
    ".cb-find input:focus": { borderColor: "var(--cb-line-strong)" },
    ".cb-find-field input, .cb-find-field input:focus": {
      flex: "1",
      height: "24px",
      border: "none",
      backgroundColor: "transparent",
    },
    ".cb-find button": {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      height: "24px",
      minWidth: "24px",
      padding: "0 6px",
      border: "none",
      borderRadius: "4px",
      backgroundColor: "transparent",
      color: "var(--cb-muted)",
      font: "inherit",
      whiteSpace: "nowrap",
      cursor: "pointer",
    },
    ".cb-find-field button": {
      height: "20px",
      minWidth: "20px",
      padding: "0 4px",
      fontSize: "12px",
    },
    ".cb-find button svg": { width: "16px", height: "16px" },
    ".cb-find button:hover": {
      backgroundColor: "var(--cb-raise)",
      color: "var(--cb-fg)",
    },
    ".cb-find button[aria-pressed=true]": {
      backgroundColor: "var(--cb-selected)",
      color: "var(--cb-fg)",
    },
    ".cb-find button:disabled": {
      color: "var(--cb-faint)",
      backgroundColor: "transparent",
      cursor: "default",
    },
    ".cb-find-count": {
      minWidth: "64px",
      padding: "0 6px",
      color: "var(--cb-faint)",
      whiteSpace: "nowrap",
    },
    ".cm-searchMatch": {
      backgroundColor: "var(--cb-highlight)",
      borderRadius: "2px",
    },
    ".cm-searchMatch-selected": {
      outline: "1px solid var(--cb-fg)",
    },
  }),
];

/** Opens the panel with the replace row shown and the focus in it. */
export function openReplace(view: EditorView): boolean {
  openSearchPanel(view);
  // The panel is made by the dispatch above, so it is there now.
  panels.get(view)?.expand(true, true);
  return true;
}
