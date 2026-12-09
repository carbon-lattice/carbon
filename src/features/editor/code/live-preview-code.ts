import type { EditorState, Line, Range } from "@codemirror/state";
import { Decoration, EditorView, WidgetType } from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import { noteSize } from "../editor-theme";
import {
  codeBadge,
  parseCodeInfo,
  readCodeLine,
  summarizeCode,
  type CodeInfo,
  type CodeSummary,
  type LineMark,
} from "./code-block";

/**
 * Code blocks in live preview (ARCHITECTURE.md, section 8): the opening
 * fence gives way to the file and, at the right, the language; the lines
 * get their marks (highlighted, added, removed); the closing fence shows
 * as an empty line that closes the box. What the fence can say is in
 * `code-block.ts`.
 *
 * While the cursor is in the block, its fences, diff marks and
 * `[!code ...]` notes show as written; the colors of the lines stay, so
 * the block does not jump.
 */

/** Shown in place of the opening fence: the language and the file. */
class CodeHeaderWidget extends WidgetType {
  constructor(
    private readonly badge: string,
    private readonly file: string,
  ) {
    super();
  }

  eq(other: CodeHeaderWidget): boolean {
    return other.badge === this.badge && other.file === this.file;
  }

  toDOM(): HTMLElement {
    const header = document.createElement("span");
    header.className = "cm-code-header";

    const file = document.createElement("span");
    file.className = "cm-code-file";
    if (this.file !== "") {
      file.title = this.file;
      const slash = this.file.lastIndexOf("/");
      const folder = document.createElement("span");
      folder.className = "cm-code-folder";
      folder.textContent = this.file.slice(0, slash + 1);
      const name = document.createElement("span");
      name.className = "cm-code-name";
      name.textContent = this.file.slice(slash + 1);
      file.append(folder, name);
    }
    const badge = document.createElement("span");
    badge.className = "cm-code-badge";
    badge.textContent = this.badge;
    header.append(file, badge);

    return header;
  }
}

const hide = Decoration.replace({});

const MARK_CLASS: Record<Exclude<LineMark, null>, string> = {
  added: " cm-code-added",
  removed: " cm-code-removed",
  highlight: " cm-code-highlight",
  meta: " cm-code-meta",
};
const MARK_SIGN: Record<Exclude<LineMark, null>, string> = {
  added: "+",
  removed: "−",
  highlight: "",
  meta: "",
};

/**
 * Decorates a `FencedCode` node, its lines in view only: `eachLineInView`
 * visits them, `editing` tells whether the cursor is in a range.
 */
export function decorateCodeBlock(
  state: EditorState,
  block: SyntaxNode,
  ranges: Range<Decoration>[],
  editing: (from: number, to: number) => boolean,
  eachLineInView: (visit: (line: Line) => void) => void,
): void {
  const marks = block.getChildren("CodeMark");
  const opening = marks[0];
  const first = state.doc.lineAt(block.from);
  const end = state.doc.lineAt(block.to);
  // A block that is still being typed has no closing fence yet.
  const closing = marks.length > 1 ? marks[marks.length - 1] : undefined;
  const closed = closing !== undefined && closing.to === block.to;
  const infoNode = block.getChild("CodeInfo");
  const info: CodeInfo = parseCodeInfo(
    infoNode === null ? "" : state.sliceDoc(infoNode.from, infoNode.to),
  );
  const raw = editing(block.from, block.to);
  // The fence can be indented, inside a list: so are its lines.
  const indent = opening === undefined ? 0 : opening.from - first.from;
  const lastCode = closed ? end.number - 1 : end.number;
  const textOf = (line: Line) => {
    const lead = /^ */.exec(line.text)?.[0].length ?? 0;
    return line.text.slice(Math.min(lead, indent));
  };
  let summary: CodeSummary | undefined;
  const summarize = () => {
    if (summary !== undefined) return summary;
    const lines: string[] = [];
    for (let n = first.number + 1; n <= lastCode; n++) {
      lines.push(textOf(state.doc.line(n)));
    }
    return (summary = summarizeCode(lines, info));
  };
  const isDiff = () => {
    const { added, removed } = summarize();
    return info.diff || added + removed > 0;
  };

  eachLineInView((line) => {
    if (line.number === first.number) {
      const edge = line.number === end.number ? " cm-code-last" : "";
      if (raw || opening === undefined) {
        ranges.push(
          Decoration.line({ class: `cm-code cm-code-first${edge}` }).range(
            line.from,
          ),
        );
        return;
      }
      ranges.push(
        Decoration.line({
          class: `cm-code cm-code-first cm-code-head${edge}`,
        }).range(line.from),
        Decoration.replace({
          widget: new CodeHeaderWidget(codeBadge(info), info.file),
        }).range(opening.from, line.to),
      );
      return;
    }
    if (closed && line.number === end.number) {
      if (raw) {
        ranges.push(
          Decoration.line({ class: "cm-code cm-code-last" }).range(line.from),
        );
        return;
      }
      ranges.push(
        Decoration.line({ class: "cm-code cm-code-last cm-code-foot" }).range(
          line.from,
        ),
        hide.range(closing.from, closing.to),
      );
      return;
    }
    const number = line.number - first.number;
    const text = textOf(line);
    const start = line.from + (line.text.length - text.length);
    const read = readCodeLine(text, number, info);
    const diff = isDiff();
    const edge = line.number === end.number ? " cm-code-last" : "";
    ranges.push(
      Decoration.line({
        class:
          "cm-code cm-code-line" +
          (diff ? " cm-code-diff" : "") +
          (read.mark === null ? "" : MARK_CLASS[read.mark]) +
          edge,
        attributes: {
          "data-mark": read.mark === null ? "" : MARK_SIGN[read.mark],
        },
      }).range(line.from),
    );
    if (raw) return;
    if (read.prefix > 0) {
      ranges.push(hide.range(start, start + read.prefix));
    }
    if (read.noteFrom !== null && start + read.noteFrom < line.to) {
      ranges.push(hide.range(start + read.noteFrom, line.to));
    }
  });
}

/** The look of code blocks; the box itself is drawn in `live-preview.ts`. */
export const codeBlockTheme = EditorView.baseTheme({
  // The first and the last line, in place of the fences: as high as a
  // line of code, so the block keeps its height when the cursor enters it
  // and shows the Markdown.
  ".cm-line.cm-code.cm-code-head, .cm-line.cm-code.cm-code-foot": {
    boxSizing: "border-box",
    height: `calc(${noteSize(13)} * 1.6)`,
    lineHeight: "0",
  },
  ".cm-line.cm-code.cm-code-head": { position: "relative" },
  ".cm-code-header": {
    display: "inline-flex",
    alignItems: "center",
    gap: "10px",
    width: "100%",
    height: "100%",
    verticalAlign: "top",
    fontFamily: "var(--font-sans)",
    fontSize: noteSize(11),
    lineHeight: "1.4",
    color: "var(--cb-faint)",
    userSelect: "none",
  },
  // In the corner of the box, as far from its top as from its side. It
  // reaches a little into the first line of code: over it, not under its
  // background.
  ".cm-code-badge": {
    position: "absolute",
    zIndex: "1",
    top: "6px",
    right: "6px",
    lineHeight: "1.4",
    padding: "0 5px",
    border: "1px solid var(--cb-line-strong)",
    borderRadius: "4px",
    backgroundColor: "var(--cb-raise)",
    color: "var(--cb-muted)",
    fontFamily: "var(--cb-mono-font)",
    fontSize: noteSize(11),
    fontWeight: "600",
  },
  ".cm-code-file": {
    display: "flex",
    flex: "1",
    minWidth: "0",
    overflow: "hidden",
    whiteSpace: "nowrap",
    fontFamily: "var(--cb-mono-font)",
  },
  // A long path gives way first: the name of the file stays readable.
  ".cm-code-folder": {
    flex: "0 1 auto",
    minWidth: "0",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  ".cm-code-name": {
    flex: "none",
    maxWidth: "100%",
    overflow: "hidden",
    textOverflow: "ellipsis",
    color: "var(--cb-fg)",
    fontWeight: "600",
  },
  // The sign of an added or a removed line, drawn, so it is never copied.
  ".cm-line.cm-code.cm-code-line": { position: "relative" },
  ".cm-line.cm-code.cm-code-line.cm-code-diff": {
    paddingLeft: "calc(16px + 2ch)",
  },
  ".cm-line.cm-code-diff::after": {
    content: "attr(data-mark)",
    position: "absolute",
    top: "0",
    left: "12px",
    width: "2ch",
    textAlign: "center",
    userSelect: "none",
  },
  // Highlighted, added and removed lines: a tint across the box and a
  // bar on its left, so the mark does not rest on color alone.
  ".cm-line.cm-code.cm-code-highlight": {
    backgroundColor: "var(--cb-selected)",
    boxShadow: "inset 2px 0 var(--cb-link)",
  },
  ".cm-line.cm-code.cm-code-added": {
    backgroundColor:
      "color-mix(in srgb, var(--cb-callout-green) var(--cb-callout-tint), var(--cb-code))",
    boxShadow: "inset 2px 0 var(--cb-callout-green)",
  },
  ".cm-line.cm-code.cm-code-removed": {
    backgroundColor:
      "color-mix(in srgb, var(--cb-callout-red) var(--cb-callout-tint), var(--cb-code))",
    boxShadow: "inset 2px 0 var(--cb-callout-red)",
  },
  ".cm-line.cm-code-added::after": { color: "var(--cb-callout-green)" },
  ".cm-line.cm-code-removed::after": { color: "var(--cb-callout-red)" },
  ".cm-line.cm-code-meta": { color: "var(--cb-faint)" },
});
