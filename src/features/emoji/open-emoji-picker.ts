import type { EditorView } from "@codemirror/view";

/*
 * Opens the emoji picker from elsewhere, as from the context menu of a
 * note. Apart from `EmojiPicker`, which only exports components.
 */

let opener: ((view: EditorView) => void) | null = null;

/** Set by the mounted picker; `null` once it is gone. */
export function setEmojiPickerOpener(
  open: ((view: EditorView) => void) | null,
): void {
  opener = open;
}

/** Opens the emoji picker at the cursor of an editor. */
export function openEmojiPicker(view: EditorView): void {
  if (!view.state.readOnly) opener?.(view);
}
