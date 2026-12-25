import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";
import { highlightTree, tagHighlighter, tags } from "@lezer/highlight";

/** The code at a place of a note, as "Copy code" puts it on the clipboard. */
export interface CodeAt {
  /** The code alone: no backticks, no fences, no indent of the note. */
  text: string;
  /** A code block, not code inside a line. */
  block: boolean;
  /**
   * The line of a code block at the place, without the spaces around it,
   * which only matter among the other lines. `null` for inline code, on a
   * fence and on a blank line.
   */
  line: string | null;
  /**
   * The lines of a code block the selection takes whole, one or more, less
   * the indent they all share, so they read as they would on their own.
   * `null` for inline code, without a selection, for one of a part of a
   * line, and for one of only blank lines.
   */
  lines: SelectedLines | null;
  /**
   * The same without the comments of the code's language, as the
   * highlighting finds them: `null` where that leaves it as it is, as in
   * a block of a language not highlighted.
   */
  bare: BareCode | null;
}

/**
 * Code without its comments: a comment at the end of a line goes, a line
 * of only a comment goes whole. Each `null` where nothing would change.
 */
export interface BareCode {
  text: string | null;
  line: string | null;
  lines: { text: string; count: number } | null;
}

/** The lines of a code block a selection runs over, as they are copied. */
export interface SelectedLines {
  text: string;
  count: number;
  /** The numbers of the first and the last of them in the note. */
  first: number;
  last: number;
  /**
   * The numbers of the first and the last line of the block the selection
   * is on, the blank ones at either end too, which are not copied: the
   * lines to mark, so the mark runs on as the selection does.
   */
  from: number;
  to: number;
}

/** A selection, as the menu was opened on it. */
interface Selected {
  from: number;
  to: number;
}

/**
 * The code at `pos`: the text of inline code without its backticks, or
 * the lines of a code block without its fences. A block inside a list or
 * a quote loses the indent and the ">" marks those add to its lines, so
 * it reads as it would on its own; so does the line at `pos`, and so do
 * the lines `selected` runs over in the block. `null` outside code.
 */
export function codeAt(
  state: EditorState,
  pos: number,
  selected: Selected | null = null,
): CodeAt | null {
  const tree = ensureSyntaxTree(state, pos, 50) ?? syntaxTree(state);
  for (const side of [1, -1] as const) {
    for (
      let node: SyntaxNode | null = tree.resolveInner(pos, side);
      node !== null;
      node = node.parent
    ) {
      if (node.name === "InlineCode") {
        return {
          text: inlineCode(state, node),
          block: false,
          line: null,
          lines: null,
          bare: null,
        };
      }
      if (node.name === "FencedCode" || node.name === "CodeBlock") {
        const code =
          node.name === "FencedCode"
            ? fencedCode(state, node)
            : indentedCode(state, node);
        const index = state.doc.lineAt(pos).number - code.first;
        const line = trimmedLine(code.lines[index]);
        const text = code.lines.join("\n");
        const lines = selectedLines(state, code, selected);
        return {
          text,
          block: true,
          line,
          lines,
          bare: bareCode(code, index, { text, line, lines }),
        };
      }
    }
  }
  return null;
}

/**
 * The numbers of the first and the last line of the code of the block at
 * `pos`, without its fences. `null` outside a code block, and for a block
 * without a line of code.
 */
export function codeBlockLines(
  state: EditorState,
  pos: number,
): { first: number; last: number } | null {
  const tree = ensureSyntaxTree(state, pos, 50) ?? syntaxTree(state);
  for (const side of [1, -1] as const) {
    for (
      let node: SyntaxNode | null = tree.resolveInner(pos, side);
      node !== null;
      node = node.parent
    ) {
      if (node.name === "FencedCode" || node.name === "CodeBlock") {
        const code =
          node.name === "FencedCode"
            ? fencedCode(state, node)
            : indentedCode(state, node);
        if (code.lines.length === 0) return null;
        return { first: code.first, last: code.first + code.lines.length - 1 };
      }
    }
  }
  return null;
}

/**
 * The lines of `code` that `selected` runs over, one or more, if it takes
 * them whole: from the start of a line to the end of one, or to the start
 * of the next, as Ctrl and the mouse select them (`codeLineDrag`). A
 * selection of a part of a line is the user's own, and not taken. A
 * selection
 * that ends at the very start of a line of code leaves that line out, the
 * fences and the blank lines at either end do not count, and the indent
 * all of them share goes. The lines to mark are the same, the blank ones
 * at either end too.
 */
function selectedLines(
  state: EditorState,
  code: BlockLines,
  selected: Selected | null,
): SelectedLines | null {
  if (selected === null || selected.from === selected.to) return null;
  const start = state.doc.lineAt(selected.from);
  let end = state.doc.lineAt(selected.to);
  if (
    selected.from !== start.from ||
    (selected.to !== end.to && selected.to !== end.from)
  ) {
    return null;
  }
  // A selection of whole lines by the mouse ends at the start of the next
  // one: a line of code there is not taken. A blank line is: it has no
  // other place to end in, and is marked, though not copied.
  const ended = code.lines[end.number - code.first];
  if (
    selected.to === end.from &&
    end.number > start.number &&
    ended !== undefined &&
    ended.trim() !== ""
  ) {
    end = state.doc.line(end.number - 1);
  }
  const from = Math.max(0, start.number - code.first);
  const to = Math.min(code.lines.length - 1, end.number - code.first);
  let first = from;
  let last = to;
  const blank = (index: number) => code.lines[index]!.trim() === "";
  while (first <= last && blank(first)) first++;
  while (last >= first && blank(last)) last--;
  if (last < first) return null;
  const picked = code.lines.slice(first, last + 1).map((l) => l.trimEnd());
  const indent = Math.min(
    ...picked.filter((l) => l !== "").map((l) => /^[ \t]*/.exec(l)![0].length),
  );
  return {
    text: picked.map((l) => l.slice(indent)).join("\n"),
    count: picked.length,
    first: code.first + first,
    last: code.first + last,
    from: code.first + from,
    to: code.first + to,
  };
}

/** A line of code without the spaces around it; `null` for a blank one. */
function trimmedLine(line: string | null | undefined): string | null {
  return line === undefined || line === null || line.trim() === ""
    ? null
    : line.trim();
}

/**
 * `code` without its comments, as the whole of it, the line at `index`
 * and the lines selected, where each is not as `plain` has it.
 */
function bareCode(
  code: BlockLines,
  index: number,
  plain: { text: string; line: string | null; lines: SelectedLines | null },
): BareCode | null {
  const { bare } = code;
  if (bare === null) return null;
  const kept = bare.filter((line) => line !== null);
  const text = kept.join("\n");
  const line = trimmedLine(bare[index]);
  // The lines selected, as `selectedLines` takes them, from the bare ones.
  let lines: BareCode["lines"] = null;
  if (plain.lines !== null) {
    const picked = bare
      .slice(plain.lines.first - code.first, plain.lines.last - code.first + 1)
      .filter((l) => l !== null);
    const indent = Math.min(
      ...picked
        .filter((l) => l !== "")
        .map((l) => /^[ \t]*/.exec(l)![0].length),
    );
    const joined = picked.map((l) => l.slice(indent)).join("\n");
    if (picked.length > 0 && joined !== plain.lines.text) {
      lines = { text: joined, count: picked.length };
    }
  }
  const result: BareCode = {
    text: text !== plain.text ? text : null,
    // A line of only a comment has nothing left to copy.
    line: line !== null && line !== plain.line ? line : null,
    lines,
  };
  return result.text === null && result.line === null && result.lines === null
    ? null
    : result;
}

/** The comments of the code's language, as the highlighting finds them. */
const commentHighlighter = tagHighlighter([
  { tag: tags.comment, class: "comment" },
]);

/**
 * The text of the note from `from` to `to` without the comments of the
 * code in it, their line breaks kept, so it has as many lines; `null` if
 * it has none.
 */
function withoutComments(
  state: EditorState,
  from: number,
  to: number,
): string | null {
  const comments: { from: number; to: number }[] = [];
  highlightTree(
    syntaxTree(state),
    commentHighlighter,
    (start, end) => comments.push({ from: start, to: end }),
    from,
    to,
  );
  if (comments.length === 0) return null;
  let text = "";
  let at = from;
  for (const comment of comments) {
    const start = Math.max(comment.from, at);
    const end = Math.min(comment.to, to);
    if (end <= start) continue;
    text += state.sliceDoc(at, start);
    text += state.sliceDoc(start, end).replace(/[^\n]/g, "");
    at = end;
  }
  return text + state.sliceDoc(at, to);
}

/**
 * The lines of a block without its comments, as `all` has them with:
 * each without the spaces left at its end, `null` for one that was only
 * a comment. `null` if the block has none.
 */
function bareLines(
  all: readonly string[],
  text: string | null,
  depth: number,
  indent: number,
): (string | null)[] | null {
  if (text === null) return null;
  const bare = lines(text, depth, indent).slice(0, all.length);
  return bare.map((line, i) =>
    line.trim() === "" && all[i]!.trim() !== "" ? null : line.trimEnd(),
  );
}

/** "`` `a` ``" reads as "`a`": the marks and one space inside each. */
function inlineCode(state: EditorState, node: SyntaxNode): string {
  const marks = node.getChildren("CodeMark");
  const from = marks[0]?.to ?? node.from;
  const to = marks.length > 1 ? marks[marks.length - 1]!.from : node.to;
  const text = state.sliceDoc(from, to);
  // As CommonMark: one space on both sides is taken off, unless the code
  // is nothing but spaces.
  return /^ .* $/s.test(text) && text.trim() !== "" ? text.slice(1, -1) : text;
}

/** The lines of a block, and the number of the first in the note. */
interface BlockLines {
  lines: string[];
  first: number;
  /** The same without comments (`bareLines`). */
  bare: (string | null)[] | null;
}

/** The code of a `FencedCode` node, without its fences and its indent. */
export function fencedCodeText(state: EditorState, node: SyntaxNode): string {
  return fencedCode(state, node).lines.join("\n");
}

function fencedCode(state: EditorState, node: SyntaxNode): BlockLines {
  // In a list or a quote the code is one piece per line, between the
  // marks and the indent those add.
  const pieces = node.getChildren("CodeText");
  if (pieces.length === 0) return { lines: [], first: 0, bare: null };
  const code = { from: pieces[0]!.from, to: pieces[pieces.length - 1]!.to };
  // The column of the opening fence: what a list adds before every line.
  const fenceLine = state.doc.lineAt(node.from);
  const indent = node.from - fenceLine.from - quoteWidth(fenceLine.text);
  // The first line of the code starts at its text, the others at the
  // start of their line.
  const first = state.doc.lineAt(code.from);
  const text = state.sliceDoc(first.from, code.to);
  const depth = quoteDepth(node);
  const all = lines(text, depth, indent);
  const bare = withoutComments(state, first.from, code.to);
  return {
    lines: all,
    first: first.number,
    bare: bareLines(all, bare, depth, indent),
  };
}

function indentedCode(state: EditorState, node: SyntaxNode): BlockLines {
  const first = state.doc.lineAt(node.from);
  const text = state.sliceDoc(first.from, node.to);
  const column = node.from - first.from - quoteWidth(first.text);
  // The block starts after its four spaces of indent; the blank lines
  // that end it are not code.
  const depth = quoteDepth(node);
  const all = lines(text, depth, Math.max(0, column));
  while (all.length > 0 && all[all.length - 1]!.trim() === "") all.pop();
  const bare = withoutComments(state, first.from, node.to);
  return {
    lines: all,
    first: first.number,
    bare: bareLines(all, bare, depth, Math.max(0, column)),
  };
}

/** Lines of `text` without `depth` quote marks and `indent` spaces each. */
function lines(text: string, depth: number, indent: number): string[] {
  return text.split("\n").map((line) => {
    let rest = line;
    for (let i = 0; i < depth; i++) {
      const mark = /^ {0,3}> ?/.exec(rest);
      if (mark === null) break;
      rest = rest.slice(mark[0].length);
    }
    let spaces = 0;
    while (spaces < indent && rest[spaces] === " ") spaces++;
    return rest.slice(spaces);
  });
}

/** How many quotes the node is in. */
function quoteDepth(node: SyntaxNode): number {
  let depth = 0;
  for (let at = node.parent; at !== null; at = at.parent) {
    if (at.name === "Blockquote") depth++;
  }
  return depth;
}

/** How wide the quote marks at the start of a line are, with their spaces. */
function quoteWidth(line: string): number {
  return /^(?: {0,3}> ?)*/.exec(line)?.[0].length ?? 0;
}
