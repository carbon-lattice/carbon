import { syntaxTree } from "@codemirror/language";
import { StateEffect, type Range } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";
import { isMisspelled, onSpellingChange } from "./spell-checker";
import { wordsIn, type SpellWord } from "./spell-words";

/*
 * Words the dictionaries do not know, underlined with a wave, in live
 * preview and in source mode. Not in reading mode, where nothing can be
 * put right, nor the word being typed, until the cursor leaves it.
 */

const recheck = StateEffect.define<null>();

const misspelled = Decoration.mark({ class: "cm-misspelled" });

function decorate(view: EditorView, typing: boolean): DecorationSet {
  const { state } = view;
  if (state.readOnly) return Decoration.none;
  const { head } = state.selection.main;
  const ranges: Range<Decoration>[] = [];
  let done = -1;
  for (const { from, to } of view.visibleRanges) {
    for (const word of wordsIn(state, from, to)) {
      // Two visible parts may be of one line.
      if (word.from < done) continue;
      done = word.to;
      if (typing && word.from <= head && head <= word.to) continue;
      if (!isMisspelled(word.text, word.languages)) continue;
      ranges.push(misspelled.range(word.from, word.to));
    }
  }
  return Decoration.set(ranges);
}

export const spelling = [
  ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      private typing = false;
      private readonly stop: () => void;

      constructor(view: EditorView) {
        this.decorations = decorate(view, false);
        this.stop = onSpellingChange(() =>
          view.dispatch({ effects: recheck.of(null) }),
        );
      }

      update(update: ViewUpdate) {
        const typed = update.transactions.some(
          (transaction) =>
            transaction.docChanged &&
            (transaction.isUserEvent("input.type") ||
              transaction.isUserEvent("delete")),
        );
        const left = this.typing && update.selectionSet && !typed;
        if (typed) this.typing = true;
        else if (left) this.typing = false;
        if (
          left ||
          update.docChanged ||
          update.viewportChanged ||
          update.startState.readOnly !== update.state.readOnly ||
          syntaxTree(update.startState) !== syntaxTree(update.state) ||
          update.transactions.some((transaction) =>
            transaction.effects.some((effect) => effect.is(recheck)),
          )
        ) {
          this.decorations = decorate(update.view, this.typing);
        }
      }

      destroy() {
        this.stop();
      }
    },
    { decorations: (plugin) => plugin.decorations },
  ),
  EditorView.baseTheme({
    ".cm-misspelled": {
      textDecoration: "underline wavy var(--cb-danger) 1px",
      textDecorationSkipInk: "none",
      textUnderlineOffset: "3px",
    },
  }),
];

/** The word at `pos` that is not in the dictionaries, if there is one. */
export function misspelledAt(view: EditorView, pos: number): SpellWord | null {
  return (
    wordsIn(view.state, pos, pos).find(
      ({ from, to, text, languages }) =>
        from <= pos && pos <= to && isMisspelled(text, languages),
    ) ?? null
  );
}
