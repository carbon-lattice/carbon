import { syntaxTree } from "@codemirror/language";
import {
  StateField,
  type EditorState,
  type Range,
  type Text,
} from "@codemirror/state";
import {
  Decoration,
  EditorView,
  WidgetType,
  type DecorationSet,
} from "@codemirror/view";
import { t } from "../i18n/i18n";
import { frontmatterEnd } from "./frontmatter-range";

/**
 * Live preview of comments, `%%…%%` (`noteComment` in the core): folded
 * into a small mark while the cursor is away, unfolded, its text quiet,
 * while the cursor is in it or at its edge, and hidden in reading mode,
 * where the note reads as if they were not there. A click on the mark
 * unfolds it. Source mode shows them as written, quiet.
 *
 * A block comment folds several lines at once, which CodeMirror only
 * allows from a state field, not from a view plugin. A field cannot see
 * whether the editor has the focus, so a comment stays unfolded while the
 * cursor is in it even when the focus is not, as a table stays raw.
 */
export const commentPreview = [
  StateField.define<Comments>({
    create: (state) => decorate(state),
    update(value, transaction) {
      const { state } = transaction;
      if (
        transaction.docChanged ||
        // Reading mode turned on or off.
        transaction.reconfigured ||
        // Parsing a long note finishes in the background.
        syntaxTree(transaction.startState) !== syntaxTree(state)
      ) {
        return decorate(state);
      }
      // The cursor moved: only a note with comments changes.
      return transaction.selection !== undefined && value.any
        ? decorate(state)
        : value;
    },
    provide: (field) =>
      EditorView.decorations.from(field, (value) => value.decorations),
  }),
  EditorView.baseTheme({
    ".cm-comment, .cm-comment *, .cm-comment-line, .cm-comment-line *": {
      color: "var(--cb-faint)",
    },
    ".cm-comment-fold": {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      verticalAlign: "middle",
      height: "1.15em",
      padding: "0 0.3em",
      margin: "0 0.1em",
      border: "1px solid var(--cb-line-strong)",
      borderRadius: "4px",
      color: "var(--cb-faint)",
      cursor: "pointer",
    },
    ".cm-comment-fold:hover": {
      color: "var(--cb-fg)",
      backgroundColor: "var(--cb-raise)",
    },
    ".cm-comment-fold svg": { width: "0.9em", height: "0.9em" },
    ".cm-comment-block": { padding: "2px 0" },
  }),
];

interface Comments {
  decorations: DecorationSet;
  /** Whether the note has comments: moving the cursor matters then. */
  any: boolean;
}

/** The mark a folded comment shows: a speech bubble. A click unfolds it. */
class FoldWidget extends WidgetType {
  constructor(private readonly block: boolean) {
    super();
  }

  eq(other: FoldWidget): boolean {
    return other.block === this.block;
  }

  toDOM(view: EditorView): HTMLElement {
    const fold = document.createElement("span");
    fold.className = "cm-comment-fold";
    fold.setAttribute("role", "button");
    fold.setAttribute("aria-label", t("editor.comment"));
    fold.title = t("editor.comment");
    fold.innerHTML =
      '<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round">' +
      '<path d="M2.5 3.5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v6.5a1 1 0 0 1-1 1H7L4 13.5V11h-.5a1 1 0 0 1-1-1z"/>' +
      "</svg>";
    // On press, not on click: the cursor goes into the comment, after its
    // opening mark, which unfolds it.
    fold.addEventListener("mousedown", (event) => {
      event.preventDefault();
      const at = view.posAtDOM(fold);
      const line = view.state.doc.lineAt(at);
      const open = view.state.sliceDoc(at, line.to).indexOf("%%");
      if (open === -1) return;
      view.dispatch({ selection: { anchor: at + open + 2 } });
      view.focus();
    });
    if (!this.block) return fold;
    const box = document.createElement("div");
    box.className = "cm-comment-block";
    box.append(fold);
    return box;
  }
}

const foldInline = Decoration.replace({ widget: new FoldWidget(false) });
const foldBlock = Decoration.replace({
  widget: new FoldWidget(true),
  block: true,
});
const hideInline = Decoration.replace({});
const hideBlock = Decoration.replace({ block: true });
const quiet = Decoration.mark({ class: "cm-comment" });
const quietLine = Decoration.line({ class: "cm-comment-line" });

/** Whether `doc` has "%%" anywhere: without it there is nothing to walk. */
function hasMark(doc: Text): boolean {
  let last = "";
  for (const iter = doc.iter(); !iter.next().done;) {
    const chunk = iter.value;
    if (chunk.includes("%%") || (last === "%" && chunk.startsWith("%"))) {
      return true;
    }
    last = chunk.slice(-1);
  }
  return false;
}

/** Blocks with no comments inside: the walk does not go into them. */
const NO_COMMENTS = new Set([
  "FencedCode",
  "CodeBlock",
  "HTMLBlock",
  "CommentBlock",
  // A drawn table shows its cells itself (`tablePreview`).
  "Table",
]);

function decorate(state: EditorState): Comments {
  if (!hasMark(state.doc)) return { decorations: Decoration.none, any: false };
  const ranges: Range<Decoration>[] = [];
  const reading = state.readOnly;
  // As for a table: the cursor in the comment, or at its edge, unfolds it.
  const editing = (from: number, to: number) =>
    !reading &&
    state.selection.ranges.some(
      (range) => range.from <= to && range.to >= from,
    );
  const frontmatter = frontmatterEnd(state) ?? -1;
  let any = false;

  syntaxTree(state).iterate({
    enter({ name, from, to }) {
      if (to <= frontmatter || NO_COMMENTS.has(name)) return false;
      if (name === "NoteComment") {
        any = true;
        if (editing(from, to)) ranges.push(quiet.range(from, to));
        else if (!reading) ranges.push(foldInline.range(from, to));
        else {
          // Hidden with a space beside it: "a %%x%% b" reads "a b".
          const spaced =
            state.sliceDoc(from - 1, from) === " " &&
            state.sliceDoc(to, to + 1) === " ";
          ranges.push(hideInline.range(spaced ? from - 1 : from, to));
        }
        return false;
      }
      if (name === "NoteCommentBlock") {
        any = true;
        const start = state.doc.lineAt(from).from;
        if (editing(start, to)) {
          for (let pos = start; pos <= to;) {
            const line = state.doc.lineAt(pos);
            ranges.push(quietLine.range(line.from));
            pos = line.to + 1;
          }
        } else {
          ranges.push((reading ? hideBlock : foldBlock).range(start, to));
        }
        return false;
      }
    },
  });
  return { decorations: Decoration.set(ranges, true), any };
}
