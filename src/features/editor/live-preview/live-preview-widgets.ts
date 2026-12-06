/*
 * The widgets and marks live preview draws in place of Markdown: bullets,
 * task boxes, rules, hidden marks, links and the like.
 */
import { Decoration, EditorView, WidgetType } from "@codemirror/view";
import { t } from "../../i18n/i18n";

/** The dot shown in place of the "-", "*" or "+" of a list item. */
class BulletWidget extends WidgetType {
  constructor(private readonly mark: string) {
    super();
  }

  eq(other: BulletWidget): boolean {
    return other.mark === this.mark;
  }

  /**
   * The mark itself, unseen, with the dot over it: as wide as the mark, so
   * the text does not move when the cursor comes in and shows the mark.
   */
  toDOM(): HTMLElement {
    const bullet = document.createElement("span");
    bullet.className = "cm-bullet";
    bullet.textContent = this.mark;
    return bullet;
  }
}

/** The checkbox shown in place of the "[ ]" of a task. A click ticks it. */
class TaskWidget extends WidgetType {
  constructor(private readonly checked: boolean) {
    super();
  }

  eq(other: TaskWidget): boolean {
    return other.checked === this.checked;
  }

  toDOM(view: EditorView): HTMLElement {
    const box = document.createElement("span");
    box.className = this.checked ? "cm-task cm-task-checked" : "cm-task";
    box.setAttribute("role", "checkbox");
    box.setAttribute("aria-checked", String(this.checked));
    box.setAttribute("aria-label", t("editor.taskDone"));
    // A 16 by 16 square; the tick is drawn around its middle, (8, 8).
    box.innerHTML =
      '<svg viewBox="0 0 16 16" aria-hidden="true">' +
      '<rect x="1" y="1" width="14" height="14" rx="3.5"/>' +
      (this.checked ? '<path d="M4.6 8.3l2.3 2.3 4.5-4.9"/>' : "") +
      "</svg>";
    // On press, not on click: the press would otherwise move the cursor
    // next to the box first, which turns it back into "[ ]". It works in
    // reading mode too: ticking a task is the one edit made while reading.
    box.addEventListener("mousedown", (event) => {
      event.preventDefault();
      const from = view.posAtDOM(box);
      const marker = view.state.sliceDoc(from, from + 3);
      if (!/^\[[ xX]\]$/.test(marker)) return;
      view.dispatch({
        changes: {
          from,
          to: from + 3,
          insert: marker === "[ ]" ? "[x]" : "[ ]",
        },
      });
    });
    return box;
  }
}

/** The " > " shown in place of the "#" between a note and its heading. */
class SeparatorWidget extends WidgetType {
  toDOM(): HTMLElement {
    const separator = document.createElement("span");
    separator.className = "cm-wiki-link-separator";
    separator.textContent = " > ";
    return separator;
  }
}

/** The line shown in place of "---". */
class RuleWidget extends WidgetType {
  toDOM(): HTMLElement {
    const rule = document.createElement("span");
    rule.className = "cm-rule";
    return rule;
  }
}

export const hide = Decoration.replace({});

/**
 * Inline code by its length, backticks counted: a short one and one of
 * middle length may move down whole at the end of a line, as the setting
 * says (`inlineCodeWrapPreference`), a long one breaks where it must.
 */
export function inlineCode(length: number): Decoration {
  return length <= SHORT_CODE
    ? shortCode
    : length <= MIDDLE_CODE
      ? middleCode
      : longCode;
}

const SHORT_CODE = 25;
const MIDDLE_CODE = 60;
const shortCode = Decoration.mark({ class: "cm-inline-code cm-code-short" });
const middleCode = Decoration.mark({ class: "cm-inline-code cm-code-middle" });
const longCode = Decoration.mark({ class: "cm-inline-code" });

export const unseen = Decoration.mark({ class: "cm-unseen" });

export const wikiLinkText = Decoration.mark({ class: "cm-wiki-link" });

export const missingLinkText = Decoration.mark({
  class: "cm-wiki-link cm-wiki-link-missing",
});

export const headingSeparator = Decoration.replace({
  widget: new SeparatorWidget(),
});

const bullets = new Map<string, Decoration>();

/** The dot in place of `mark`, one decoration for each kind of mark. */
export function bullet(mark: string): Decoration {
  let decoration = bullets.get(mark);
  if (decoration === undefined) {
    decoration = Decoration.replace({ widget: new BulletWidget(mark) });
    bullets.set(mark, decoration);
  }
  return decoration;
}

export const rule = Decoration.replace({ widget: new RuleWidget() });

export const taskDone = Decoration.mark({ class: "cm-task-done" });

export const quoteLine = Decoration.line({ class: "cm-quote" });

export const calloutTitle = Decoration.mark({ class: "cm-callout-title" });

export const task = (checked: boolean) =>
  Decoration.replace({ widget: new TaskWidget(checked) });

/** The opening tags of small text, their closing tag and how it is drawn. */
export const SMALL_TEXT: Record<string, { close: string; mark: Decoration }> = {
  "<sub>": { close: "</sub>", mark: Decoration.mark({ class: "cm-sub" }) },
  "<sup>": { close: "</sup>", mark: Decoration.mark({ class: "cm-sup" }) },
};

/** Inline elements and the name of the marks around their text. */
export const INLINE_MARKS: Record<string, string> = {
  Emphasis: "EmphasisMark",
  StrongEmphasis: "EmphasisMark",
  Strikethrough: "StrikethroughMark",
  Highlight: "HighlightMark",
  InlineCode: "CodeMark",
};
