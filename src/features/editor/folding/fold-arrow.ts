import { EditorView } from "@codemirror/view";
import { noteSize } from "../editor-theme";

/**
 * An arrow that folds what it stands by: down while that is open, to the
 * right while it is folded. `onPress` on press, not on click, so the
 * cursor does not go there first.
 */
export function foldArrow(folded: boolean, onPress: () => void): HTMLElement {
  const arrow = document.createElement("span");
  arrow.className = folded ? "cm-fold-arrow cm-fold-folded" : "cm-fold-arrow";
  arrow.innerHTML =
    '<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" ' +
    'stroke="currentColor" stroke-width="1.5" stroke-linecap="round" ' +
    'stroke-linejoin="round"><path d="M4 6l4 4 4-4"/></svg>';
  arrow.addEventListener("mousedown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    onPress();
  });
  return arrow;
}

export const foldArrowTheme = EditorView.baseTheme({
  ".cm-fold-arrow": {
    display: "inline-flex",
    alignItems: "center",
    color: "var(--cb-faint)",
    cursor: "pointer",
    userSelect: "none",
  },
  ".cm-fold-arrow:hover": { color: "var(--cb-fg)" },
  ".cm-fold-arrow svg": {
    display: "block",
    flexShrink: "0",
    // The same beside a heading as beside a line of text.
    width: noteSize(14),
    height: noteSize(14),
  },
  ".cm-fold-folded svg": { transform: "rotate(-90deg)" },
});
