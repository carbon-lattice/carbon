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
import { t } from "../../i18n/i18n";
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
    // A comment in a line: a soft chip with its first words.
    ".cm-comment-chip": {
      display: "inline-flex",
      alignItems: "center",
      gap: "0.3em",
      maxWidth: "16em",
      verticalAlign: "baseline",
      padding: "0 0.45em",
      margin: "0 0.1em",
      border: "1px solid var(--cb-line)",
      borderRadius: "6px",
      backgroundColor: "var(--cb-raise)",
      color: "var(--cb-faint)",
      fontSize: "0.85em",
      lineHeight: "1.5",
      cursor: "pointer",
    },
    ".cm-comment-chip:hover, .cm-comment-fold:hover .cm-comment-label": {
      color: "var(--cb-fg)",
      borderColor: "var(--cb-line-strong)",
    },
    ".cm-comment-chip-text": {
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
      fontStyle: "italic",
    },
    ".cm-comment-chip svg, .cm-comment-label svg": {
      flexShrink: "0",
      width: "1em",
      height: "1em",
    },
    // A block comment: a dashed line across the note, what it holds in
    // the middle, as a fold in a code editor.
    ".cm-comment-fold": {
      display: "flex",
      alignItems: "center",
      gap: "0.6em",
      padding: "0.35em 0",
      color: "var(--cb-faint)",
      fontSize: "0.85em",
      cursor: "pointer",
    },
    ".cm-comment-rule": {
      flex: "1",
      borderTop: "1px dashed var(--cb-line-strong)",
    },
    ".cm-comment-label": {
      display: "inline-flex",
      alignItems: "center",
      gap: "0.35em",
      whiteSpace: "nowrap",
    },
  }),
];

interface Comments {
  decorations: DecorationSet;
  /** Whether the note has comments: moving the cursor matters then. */
  any: boolean;
}

/** A speech bubble, the mark of a comment. */
const BUBBLE =
  '<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round">' +
  '<path d="M2.5 3.5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v6.5a1 1 0 0 1-1 1H7L4 13.5V11h-.5a1 1 0 0 1-1-1z"/>' +
  "</svg>";

/** How long the first words of a comment in a line may run. */
const PREVIEW_LENGTH = 28;

/** The text of a comment without its marks, its white space as single spaces. */
function commentText(written: string): string {
  return written
    .replace(/^%%|%%$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** The first words of `text`, cut at a word with "…" when there are more. */
function firstWords(text: string): string {
  if (text.length <= PREVIEW_LENGTH) return text;
  const cut = text.slice(0, PREVIEW_LENGTH);
  const space = cut.lastIndexOf(" ");
  return `${(space > PREVIEW_LENGTH / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/**
 * A folded comment: in a line, a chip with its first words; a block, a
 * dashed line across the note with how many lines it holds. A press
 * unfolds it: the cursor goes in, after the
 * opening mark.
 */
class FoldWidget extends WidgetType {
  constructor(
    /** The text of the comment, without its marks. */
    private readonly text: string,
    /** For a block, how many lines it holds; `null` in a line. */
    private readonly lines: number | null,
  ) {
    super();
  }

  eq(other: FoldWidget): boolean {
    return other.text === this.text && other.lines === this.lines;
  }

  toDOM(view: EditorView): HTMLElement {
    const fold = this.lines === null ? this.chip() : this.rule(this.lines);
    fold.setAttribute("role", "button");
    fold.setAttribute("aria-label", t("editor.comment"));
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
    return fold;
  }

  private chip(): HTMLElement {
    const chip = document.createElement("span");
    chip.className = "cm-comment-chip";
    chip.innerHTML = BUBBLE;
    if (this.text !== "") {
      const words = document.createElement("span");
      words.className = "cm-comment-chip-text";
      words.textContent = firstWords(this.text);
      chip.append(words);
    }
    return chip;
  }

  private rule(lines: number): HTMLElement {
    const fold = document.createElement("div");
    fold.className = "cm-comment-fold";
    const label = document.createElement("span");
    label.className = "cm-comment-label";
    label.innerHTML = BUBBLE;
    label.append(t("editor.commentLines", { count: lines }));
    const left = document.createElement("span");
    left.className = "cm-comment-rule";
    const right = document.createElement("span");
    right.className = "cm-comment-rule";
    fold.append(left, label, right);
    return fold;
  }
}

/** The lines a block comment holds, its marks' own lines left out. */
function blockLines(written: string): number {
  const inner = written.replace(/^%%[ \t]*\n?/, "").replace(/\n?[ \t]*%%$/, "");
  return inner === "" ? 0 : inner.split("\n").length;
}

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
  "MathBlock",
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
        else if (!reading) {
          const text = commentText(state.sliceDoc(from, to));
          const fold = new FoldWidget(text, null);
          ranges.push(Decoration.replace({ widget: fold }).range(from, to));
        } else {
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
          const written = state.sliceDoc(from, to);
          const fold = new FoldWidget(
            commentText(written),
            blockLines(written),
          );
          ranges.push(
            (reading
              ? hideBlock
              : Decoration.replace({ widget: fold, block: true })
            ).range(start, to),
          );
        }
        return false;
      }
    },
  });
  return { decorations: Decoration.set(ranges, true), any };
}
