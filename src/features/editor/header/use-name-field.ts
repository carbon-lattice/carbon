import { useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { isMac } from "../../commands/commands";
import { shortcutLetter } from "../../workspace/shortcut-letter";
import type { NoteTitle } from "./use-note-title";

export interface NameField<
  Element extends HTMLInputElement | HTMLTextAreaElement,
> {
  /** The name as it is being edited. */
  text: string;
  /** Takes an edit of the field, as a step that can be undone. */
  edit(text: string): void;
  onKeyDown(event: KeyboardEvent<Element>): void;
  onBlur(): void;
}

/**
 * A field that renames a note by editing its name: Enter or leaving the
 * field renames, Escape takes the edit back. A blank name, or one that is
 * not taken, shows the name again. The same for the title above the text
 * and the name in the bar above the note. `ref` is the field, to take
 * its focus away.
 *
 * Ctrl+Z undoes an edit and Ctrl+Shift+Z or Ctrl+Y redoes it, kept here:
 * the field's own undo did nothing in the app on Linux (WebKitGTK).
 */
export function useNameField<
  Element extends HTMLInputElement | HTMLTextAreaElement,
>(title: NoteTitle, ref: RefObject<Element | null>): NameField<Element> {
  /** The texts the field has had, and which of them it shows. */
  const [steps, setSteps] = useState({ texts: [title.name], at: 0 });
  const text = steps.texts[steps.at];
  // Renamed, here or in the other field of the name: the steps start anew.
  const [name, setName] = useState(title.name);
  if (name !== title.name) {
    setName(title.name);
    setSteps({ texts: [title.name], at: 0 });
  }
  /** Escape was pressed: the blur that follows renames nothing. */
  const cancelled = useRef(false);

  /** Starts the steps anew from `start`, as after Escape. */
  function reset(start: string) {
    setSteps({ texts: [start], at: 0 });
  }

  function edit(next: string) {
    setSteps(({ texts, at }) => ({
      texts: [...texts.slice(0, at + 1), next],
      at: at + 1,
    }));
  }

  /** Goes `by` steps back (negative) or forward, if there are any. */
  function step(by: number) {
    setSteps((current) => {
      const at = current.at + by;
      return at < 0 || at >= current.texts.length
        ? current
        : { ...current, at };
    });
  }

  async function commit() {
    if (cancelled.current) {
      cancelled.current = false;
      return;
    }
    const renamed = await title.rename(text);
    // Taken: the new name comes with `title`. Not taken: the name as it is.
    if (!renamed) reset(title.name);
  }

  function onKeyDown(event: KeyboardEvent<Element>) {
    const mod = isMac ? event.metaKey : event.ctrlKey;
    const letter = mod && !event.altKey ? shortcutLetter(event) : null;
    if (letter === "z") {
      event.preventDefault();
      step(event.shiftKey ? 1 : -1);
    } else if (letter === "y" && !event.shiftKey) {
      event.preventDefault();
      step(1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      ref.current?.blur();
    } else if (event.key === "Escape") {
      event.preventDefault();
      cancelled.current = true;
      reset(title.name);
      title.dismissError();
      ref.current?.blur();
    }
  }

  return { text, edit, onKeyDown, onBlur: () => void commit() };
}
