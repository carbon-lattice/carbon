import { syntaxTree } from "@codemirror/language";
import { StateEffect } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";
import { isMisspelled, onSpellingChange } from "./spell-checker";
import {
  FADE_MS,
  mapMarks,
  nextMarks,
  settleMarks,
  wavesOf,
  type SpellMark,
} from "./spell-marks";
import { wordsIn, type SpellWord } from "./spell-words";

/*
 * Words the dictionaries do not know, underlined with a wave, in live
 * preview and in source mode. Not in reading mode, where nothing can be
 * put right, nor the word being typed, until the cursor leaves it.
 *
 * The wave is drawn here, not by `text-decoration`, which is gone at once
 * with its mark: it comes in and goes out (`spell-marks.ts`).
 */

const recheck = StateEffect.define<null>();
const settle = StateEffect.define<null>();

/** Shows the waves of an editor, or has them go out (`SPELLING_OUT_MS`). */
export const showSpelling = StateEffect.define<boolean>();

/** How long after `showSpelling` off the waves are gone for sure. */
export const SPELLING_OUT_MS = FADE_MS + 50;

/** Longer, a word may be broken in the middle: no wave of our own there. */
const LONGEST_WAVE = 30;

const waves = {
  in: Decoration.mark({ class: "cm-misspelled cm-misspelled-in" }),
  on: Decoration.mark({ class: "cm-misspelled" }),
  out: Decoration.mark({ class: "cm-misspelled cm-misspelled-out" }),
};
const longWave = Decoration.mark({ class: "cm-misspelled-long" });

/** The words to mark in the lines in view. */
function wrongWords(view: EditorView, typing: boolean): SpellWord[] {
  const { state } = view;
  if (state.readOnly) return [];
  const { head } = state.selection.main;
  const wrong: SpellWord[] = [];
  let done = -1;
  for (const { from, to } of view.visibleRanges) {
    for (const word of wordsIn(state, from, to)) {
      // Two visible parts may be of one line.
      if (word.from < done) continue;
      done = word.to;
      if (typing && word.from <= head && head <= word.to) continue;
      if (isMisspelled(word.text, word.languages)) wrong.push(word);
    }
  }
  return wrong;
}

function draw(view: EditorView, marks: readonly SpellMark[]): DecorationSet {
  return Decoration.set(
    marks.flatMap(({ from, to, state }) => {
      const parts = wavesOf(view.state.sliceDoc(from, to), from);
      return parts.map((part) =>
        (part.to - part.from > LONGEST_WAVE ? longWave : waves[state]).range(
          part.from,
          part.to,
        ),
      );
    }),
  );
}

type Ranges = readonly { from: number; to: number }[];

const within = (ranges: Ranges) => (at: number) =>
  ranges.some(({ from, to }) => from <= at && at <= to);

/** One period of the wave, as high as the line is thick and swings. */
const WAVE = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 4" preserveAspectRatio="none">' +
    '<path d="M0 3.2C2 3.2 2 .8 4 .8S6 3.2 8 3.2" fill="none" stroke="#000" stroke-width="1.1"/></svg>',
)}")`;

export const spelling = [
  ViewPlugin.fromClass(
    class {
      decorations: DecorationSet = Decoration.none;
      private marks: readonly SpellMark[] = [];
      /** What was in view when the words were last looked at. */
      private seen: Ranges;
      private typing = false;
      private shown = true;
      private timer: ReturnType<typeof setTimeout> | undefined;
      private readonly stop: () => void;

      constructor(private readonly view: EditorView) {
        this.seen = view.visibleRanges;
        this.check();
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
        if (update.docChanged) {
          const { changes, state } = update;
          this.marks = mapMarks(this.marks, changes, state.doc);
          this.seen = this.seen.map(({ from, to }) => ({
            from: changes.mapPos(from, -1),
            to: changes.mapPos(to, 1),
          }));
        }
        let asked = false;
        for (const transaction of update.transactions) {
          for (const effect of transaction.effects) {
            if (effect.is(recheck)) asked = true;
            else if (effect.is(showSpelling)) {
              this.shown = effect.value;
              asked = true;
            } else if (effect.is(settle)) {
              this.marks = settleMarks(this.marks, Date.now());
              this.show();
            }
          }
        }
        if (
          asked ||
          left ||
          update.docChanged ||
          update.viewportChanged ||
          update.startState.readOnly !== update.state.readOnly ||
          syntaxTree(update.startState) !== syntaxTree(update.state)
        ) {
          this.check();
        }
      }

      destroy() {
        this.stop();
        clearTimeout(this.timer);
      }

      private check() {
        const { view } = this;
        this.marks = nextMarks(
          this.marks,
          this.shown ? wrongWords(view, this.typing) : [],
          within(this.seen),
          within(view.visibleRanges),
          Date.now(),
        );
        this.seen = view.visibleRanges;
        this.show();
      }

      /** Draws the marks, and comes back once the next one is in or out. */
      private show() {
        this.decorations = draw(this.view, this.marks);
        clearTimeout(this.timer);
        const moving = this.marks.filter(({ state }) => state !== "on");
        if (moving.length === 0) return;
        const next = Math.min(...moving.map(({ until }) => until));
        this.timer = setTimeout(
          () => this.view.dispatch({ effects: settle.of(null) }),
          Math.max(0, next - Date.now()),
        );
      }
    },
    { decorations: (plugin) => plugin.decorations },
  ),
  EditorView.baseTheme({
    ".cm-misspelled": { position: "relative" },
    // As high at any size of the text, 2px below its letters: from the
    // bottom of the box of the word, which is under the line they stand on.
    ".cm-misspelled::after": {
      content: '""',
      position: "absolute",
      left: "0",
      right: "0",
      bottom: "calc(0.24em - 2px - var(--cb-note-size) * 0.25)",
      height: "calc(var(--cb-note-size) * 0.25)",
      backgroundColor: "var(--cb-danger)",
      // A whole number of waves, so it ends as it starts.
      mask: `${WAVE} 0 0 / calc(var(--cb-note-size) * 0.45) 100% round no-repeat`,
      pointerEvents: "none",
    },
    ".cm-misspelled-in::after": {
      animation: `cm-misspelled-in ${FADE_MS}ms ease-out`,
    },
    ".cm-misspelled-out::after": {
      opacity: "0",
      animation: `cm-misspelled-out ${FADE_MS}ms ease-out`,
    },
    "@keyframes cm-misspelled-in": { from: { opacity: "0" } },
    "@keyframes cm-misspelled-out": { from: { opacity: "1" } },
    ".cm-misspelled-long": {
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
