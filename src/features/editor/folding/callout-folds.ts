import { syntaxTree } from "@codemirror/language";
import {
  Facet,
  StateEffect,
  StateField,
  type EditorState,
  type Range,
} from "@codemirror/state";
import {
  Decoration,
  EditorView,
  WidgetType,
  type DecorationSet,
} from "@codemirror/view";
import { parseCalloutHeader } from "../live-preview/live-preview-callout";
import { frontmatterEnd } from "../live-preview/frontmatter-range";
import { foldArrow, foldArrowTheme } from "./fold-arrow";

/**
 * Callouts that fold, as in Obsidian: `> [!note]-` starts folded, only its
 * title in sight, `> [!note]+` starts open; an arrow after the title folds
 * and opens either. That does not change the note: it holds while the note
 * is open. The body shows while the cursor is in it.
 */

/** Folds or opens the callout that starts at `at`. */
export const foldCallout = StateEffect.define<{ at: number; fold: boolean }>({
  map: (value, changes) => ({ ...value, at: changes.mapPos(value.at, 1) }),
});

/** Every callout is open, with no arrow: on paper nothing unfolds it. */
export const calloutsOpen = Facet.define<boolean, boolean>({
  combine: (values) => values.includes(true),
});

interface CalloutFolds {
  /** The callouts folded or opened by hand, by where they start. */
  chosen: ReadonlyMap<number, boolean>;
  /** Whether any callout of the note folds: moving the cursor matters. */
  any: boolean;
  decorations: DecorationSet;
}

export const calloutFolds = [
  StateField.define<CalloutFolds>({
    create: (state) => decorate(state, new Map()),
    update(value, transaction) {
      const { state } = transaction;
      let { chosen } = value;
      if (transaction.docChanged && chosen.size > 0) {
        chosen = new Map(
          [...chosen].map(([at, fold]) => [
            transaction.changes.mapPos(at, 1),
            fold,
          ]),
        );
      }
      for (const effect of transaction.effects) {
        if (!effect.is(foldCallout)) continue;
        chosen = new Map(chosen).set(effect.value.at, effect.value.fold);
      }
      const changed =
        transaction.docChanged ||
        transaction.reconfigured ||
        chosen !== value.chosen ||
        // Parsing a long note finishes in the background.
        syntaxTree(transaction.startState) !== syntaxTree(state) ||
        (transaction.selection !== undefined && value.any);
      return changed ? decorate(state, chosen) : value;
    },
    provide: (field) =>
      EditorView.decorations.from(field, (value) => value.decorations),
  }),
  foldArrowTheme,
  EditorView.baseTheme({
    ".cm-fold-callout": {
      height: "calc(var(--cb-note-line-height) * 1em)",
      marginLeft: "0.35em",
      verticalAlign: "top",
      color: "var(--cb-callout)",
    },
  }),
];

const boxEnd = Decoration.line({ class: "cm-callout-last" });

/** Blocks with no callout in them. */
const CLOSED = /^(Paragraph|Table|.*Block|FencedCode|.*Heading\d)$/;

function decorate(
  state: EditorState,
  chosen: ReadonlyMap<number, boolean>,
): CalloutFolds {
  const ranges: Range<Decoration>[] = [];
  const frontmatter = frontmatterEnd(state) ?? -1;
  let any = false;
  if (state.facet(calloutsOpen)) {
    return { chosen, any, decorations: Decoration.none };
  }
  syntaxTree(state).iterate({
    enter({ name, from, to }) {
      if (name === "Document") return;
      if (to <= frontmatter || CLOSED.test(name)) return false;
      if (name !== "Blockquote") return;
      const title = state.doc.lineAt(from);
      const header = parseCalloutHeader(state.sliceDoc(from, title.to));
      // A callout in a callout is a part of its box, as it is drawn.
      if (header === null || header.fold === null || to <= title.to) {
        return false;
      }
      any = true;
      const end = state.doc.lineAt(to).to;
      const inside =
        !state.readOnly &&
        state.selection.ranges.some(
          (range) => range.to > title.to && range.from <= end,
        );
      const folded = !inside && (chosen.get(from) ?? header.fold === "-");
      ranges.push(
        Decoration.widget({ widget: new CalloutArrow(folded), side: 1 }).range(
          title.to,
        ),
      );
      if (folded) {
        ranges.push(
          boxEnd.range(title.from),
          Decoration.replace({}).range(title.to, end),
        );
      }
      return false;
    },
  });
  return { chosen, any, decorations: Decoration.set(ranges, true) };
}

class CalloutArrow extends WidgetType {
  constructor(private readonly folded: boolean) {
    super();
  }

  eq(other: CalloutArrow): boolean {
    return other.folded === this.folded;
  }

  toDOM(view: EditorView): HTMLElement {
    const arrow = foldArrow(this.folded, () => {
      const { state } = view;
      const title = state.doc.lineAt(view.posAtDOM(arrow));
      const at = calloutAt(state, title.from, title.to);
      if (at === null) return;
      // The cursor in the body would keep it open: it goes to the title.
      const below =
        !this.folded &&
        state.selection.ranges.some((range) => range.to > title.to);
      view.dispatch({
        effects: foldCallout.of({ at, fold: !this.folded }),
        selection: below ? { anchor: title.to } : undefined,
      });
    });
    arrow.classList.add("cm-fold-callout");
    return arrow;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

/** Where the callout whose title is this line starts. */
function calloutAt(
  state: EditorState,
  from: number,
  to: number,
): number | null {
  let at: number | null = null;
  syntaxTree(state).iterate({
    from,
    to,
    enter(node) {
      if (at !== null) return false;
      if (node.name === "Blockquote" && node.from >= from) at = node.from;
    },
  });
  return at;
}
