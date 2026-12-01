import { EditorView } from "@codemirror/view";

/** Where the emoji goes: the editor of a note or a cell, or a text field. */
export type Target =
  | { kind: "editor"; view: EditorView }
  | {
      kind: "field";
      element: HTMLInputElement | HTMLTextAreaElement;
      start: number;
      end: number;
    };

const TEXT_INPUTS = new Set(["text", "search", "url", "email", ""]);

/** What has the focus, if an emoji can be typed into it. */
export function findTarget(): Target | null {
  const element = document.activeElement;
  if (
    (element instanceof HTMLInputElement &&
      TEXT_INPUTS.has(element.type) &&
      !element.readOnly &&
      !element.disabled) ||
    (element instanceof HTMLTextAreaElement &&
      !element.readOnly &&
      !element.disabled)
  ) {
    return {
      kind: "field",
      element,
      start: element.selectionStart ?? element.value.length,
      end: element.selectionEnd ?? element.value.length,
    };
  }
  const editor = element?.closest<HTMLElement>(".cm-editor");
  const view = editor ? EditorView.findFromDOM(editor) : null;
  if (view === null || !view.hasFocus || view.state.readOnly) return null;
  return { kind: "editor", view };
}

/** Where the panel opens from: the cursor, or the field. */
export function anchorOf(target: Target): DOMRect {
  if (target.kind === "field") return target.element.getBoundingClientRect();
  const { view } = target;
  const caret = view.coordsAtPos(view.state.selection.main.head);
  if (caret === null) return view.contentDOM.getBoundingClientRect();
  return new DOMRect(caret.left, caret.top, 1, caret.bottom - caret.top);
}

/**
 * Types `text` where the cursor of `target` was, as if typed there, and
 * gives the focus back to it, unless the panel stays open (`stay`). Gives
 * the target with its cursor after the text.
 */
export function insert(target: Target, text: string, stay: boolean): Target {
  if (target.kind === "editor") {
    const { view } = target;
    if (!stay) view.focus();
    view.dispatch({
      ...view.state.replaceSelection(text),
      scrollIntoView: true,
      userEvent: "input.type",
    });
    return target;
  }
  const { element, start, end } = target;
  const after = {
    ...target,
    start: start + text.length,
    end: start + text.length,
  };
  if (!stay) {
    element.focus();
    element.setSelectionRange(start, end);
    // As typed: the field's own undo has it, and React hears of it.
    if (document.execCommand("insertText", false, text)) return after;
  }
  // Without the focus: React hears of it as of typing all the same.
  element.setRangeText(text, start, end, "end");
  element.dispatchEvent(new Event("input", { bubbles: true }));
  return after;
}

/** Gives the focus back where it was, the selection of a field too. */
export function refocus(target: Target): void {
  if (target.kind === "editor") target.view.focus();
  else {
    target.element.focus();
    target.element.setSelectionRange(target.start, target.end);
  }
}

/**
 * The area the panel keeps to: the note it types into, in the part of it
 * in view, so it does not cover the panels beside it. A cell of a table
 * is an editor in the one of the note: the outermost is taken.
 */
export function boundaryOf(target: Target): Element | undefined {
  if (target.kind === "field") return undefined;
  let editor: Element = target.view.dom;
  for (
    let outer = editor.parentElement?.closest(".cm-editor");
    outer;
    outer = outer.parentElement?.closest(".cm-editor")
  ) {
    editor = outer;
  }
  return editor.querySelector(":scope > .cm-scroller") ?? editor;
}
