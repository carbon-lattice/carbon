import {
  codeFolding,
  foldEffect,
  foldedRanges,
  foldState,
  syntaxTree,
  unfoldEffect,
} from "@codemirror/language";
import {
  Prec,
  type EditorState,
  type Extension,
  type Range,
  type StateEffect,
} from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  WidgetType,
  keymap,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";
import { preference } from "../../settings/preference";
import { noteSize } from "../editor-theme";
import { parseKeyLists } from "../table/wide-tables";
import { foldArrow, foldArrowTheme } from "./fold-arrow";
import {
  foldableAt,
  foldables,
  keyedFoldables,
  type Foldable,
} from "./foldable";

/**
 * Folding headings and items of lists, as in Obsidian: an arrow left of
 * the line, seen under the pointer and while folded, folds what is below
 * it into a "…", which unfolds it too. In every mode. The cursor going
 * into a folded part, as from the search or the outline, unfolds it.
 *
 * What is folded is kept on this device by note (`foldsPreference`), not
 * in its Markdown.
 */

/** The folded parts of notes, by path: their keys (`keyedFoldables`). */
export const foldsPreference = preference<
  Readonly<Record<string, readonly string[]>>
>("carbon.note.folds", {}, parseKeyLists, (value) => JSON.stringify(value));

/** The range folded under the line that ends at `from`, if it is. */
function foldAt(
  state: EditorState,
  from: number,
): { from: number; to: number } | null {
  let found: { from: number; to: number } | null = null;
  foldedRanges(state).between(from, from, (start, end) => {
    if (start === from) found = { from: start, to: end };
  });
  return found;
}

/** Folds or unfolds one part; the cursor in it goes to its first line. */
function toggle(view: EditorView, part: Foldable): void {
  const { state } = view;
  const folded = foldAt(state, part.from);
  if (folded !== null) {
    view.dispatch({ effects: unfoldEffect.of(folded) });
    return;
  }
  const { from, to } = part;
  const inside = state.selection.ranges.some(
    (range) => range.to > from && range.from <= to,
  );
  view.dispatch({
    effects: foldEffect.of({ from, to }),
    selection: inside ? { anchor: from } : undefined,
  });
}

/** Folds or unfolds the innermost part the cursor is in. */
export function toggleFoldAtCursor(view: EditorView): void {
  const part = foldableAt(view.state, view.state.selection.main.head);
  if (part !== null) toggle(view, part);
}

/** Folds every heading and list of the note. */
export function foldEverything(view: EditorView): void {
  const { state } = view;
  const parts = [...keyedFoldables(state).values()];
  const { head } = state.selection.main;
  // The cursor would be out of sight: it goes to the line that stays.
  const outer = parts.find((part) => part.from < head && head <= part.to);
  view.dispatch({
    effects: parts
      .filter((part) => foldAt(state, part.from) === null)
      .map(({ from, to }) => foldEffect.of({ from, to })),
    selection: outer === undefined ? undefined : { anchor: outer.from },
  });
}

export function unfoldEverything(view: EditorView): void {
  const effects: StateEffect<unknown>[] = [];
  foldedRanges(view.state).between(0, view.state.doc.length, (from, to) => {
    effects.push(unfoldEffect.of({ from, to }));
  });
  if (effects.length > 0) view.dispatch({ effects });
}

/** Folds what was folded in the note at `path` when it was last open. */
export function restoreFolds(view: EditorView, path: string | undefined): void {
  const keys = path === undefined ? undefined : foldsPreference.get()[path];
  if (keys === undefined) return;
  const parts = keyedFoldables(view.state);
  const effects = keys
    .flatMap((key) => parts.get(key) ?? [])
    .sort((a, b) => a.from - b.from)
    .map(({ from, to }) => foldEffect.of({ from, to }));
  if (effects.length > 0) view.dispatch({ effects });
}

/** Remembers what is folded in the note at `path` now. */
export function rememberFolds(state: EditorState, path: string): void {
  const keys = [...keyedFoldables(state)]
    .filter(([, part]) => foldAt(state, part.from) !== null)
    .map(([key]) => key);
  const { [path]: before, ...others } = foldsPreference.get();
  if (keys.length > 0) foldsPreference.set({ ...others, [path]: keys });
  else if (before !== undefined) foldsPreference.set(others);
}

class ArrowWidget extends WidgetType {
  constructor(
    private readonly level: number,
    private readonly folded: boolean,
  ) {
    super();
  }

  eq(other: ArrowWidget): boolean {
    return other.level === this.level && other.folded === this.folded;
  }

  toDOM(view: EditorView): HTMLElement {
    const arrow = foldArrow(this.folded, () => {
      // Its place now: the text above may have changed since it was drawn.
      const line = view.state.doc.lineAt(view.posAtDOM(arrow));
      const part = foldables(view.state, line).find(
        ({ mark }) => mark >= line.from && mark <= line.to,
      );
      if (part !== undefined) toggle(view, part);
    });
    arrow.classList.add("cm-fold-side");
    if (this.level > 0) arrow.classList.add(`cm-fold-h${this.level}`);
    return arrow;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

function arrows(view: EditorView): DecorationSet {
  const ranges: Range<Decoration>[] = [];
  const lines = new Set<number>();
  for (const visible of view.visibleRanges) {
    for (const part of foldables(view.state, visible)) {
      // "- - a" is two items on one line: one arrow, of the first.
      const line = view.state.doc.lineAt(part.mark).from;
      if (lines.has(line)) continue;
      lines.add(line);
      const folded = foldAt(view.state, part.from) !== null;
      const widget = new ArrowWidget(part.level, folded);
      ranges.push(Decoration.widget({ widget, side: -1 }).range(part.mark));
    }
  }
  return Decoration.set(ranges, true);
}

const foldArrows = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = arrows(view);
    }

    update(update: ViewUpdate) {
      if (
        update.docChanged ||
        update.viewportChanged ||
        foldsChanged(update) ||
        syntaxTree(update.startState) !== syntaxTree(update.state)
      ) {
        this.decorations = arrows(update.view);
      }
    }
  },
  { decorations: (plugin) => plugin.decorations },
);

function foldsChanged(update: ViewUpdate): boolean {
  return (
    update.startState.field(foldState, false) !==
    update.state.field(foldState, false)
  );
}

/**
 * Enter at the end of a folded line unfolds it first: the new line comes
 * right below, not between the line and its "…".
 */
function unfoldBeforeEnter(view: EditorView): boolean {
  const { state } = view;
  const effects = state.selection.ranges.flatMap((range) => {
    const folded = range.empty ? foldAt(state, range.head) : null;
    return folded === null ? [] : unfoldEffect.of(folded);
  });
  if (effects.length > 0) view.dispatch({ effects });
  return false;
}

/** Folding in the editor of a note, whose path `pathOf` tells. */
export function folding(pathOf: () => string | undefined): Extension {
  return [
    codeFolding({
      placeholderDOM: (_view, onclick) => {
        const more = document.createElement("span");
        more.className = "cm-fold-more";
        more.textContent = "…";
        more.onclick = onclick;
        return more;
      },
    }),
    foldArrows,
    foldArrowTheme,
    Prec.highest(keymap.of([{ key: "Enter", run: unfoldBeforeEnter }])),
    EditorView.updateListener.of((update) => {
      const path = pathOf();
      if (path === undefined || !foldsChanged(update)) return;
      const folded = update.transactions.some((transaction) =>
        transaction.effects.some(
          (effect) => effect.is(foldEffect) || effect.is(unfoldEffect),
        ),
      );
      // Unfolded by the cursor too, but not as the text around it moves.
      if (folded || update.selectionSet) rememberFolds(update.state, path);
    }),
    EditorView.baseTheme({
      // Out of the line, so the text stands as it does without it: only
      // its place in the line is used, and it is drawn left of that.
      ".cm-fold-side": {
        position: "absolute",
        transform: "translateX(-100%)",
        height: "calc(var(--cb-note-line-height) * 1em)",
        paddingRight: "4px",
        opacity: "0",
      },
      // Over the guide of the list it is nested in, not crossed by it.
      ".cm-fold-side svg": {
        borderRadius: "3px",
        backgroundColor: "var(--cb-bg)",
      },
      ".cm-line:hover > .cm-fold-side, .cm-fold-side.cm-fold-folded": {
        opacity: "1",
      },
      ".cm-fold-h1": { fontSize: noteSize(30), height: "1.2em" },
      ".cm-fold-h2": { fontSize: noteSize(20), height: "1.3em" },
      ".cm-fold-more": {
        margin: "0 0.35em",
        padding: "0 0.4em",
        borderRadius: "4px",
        backgroundColor: "var(--cb-raise)",
        color: "var(--cb-faint)",
        cursor: "pointer",
      },
      ".cm-fold-more:hover": { color: "var(--cb-fg)" },
    }),
  ];
}
