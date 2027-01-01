import { syntaxTree } from "@codemirror/language";
import type { EditorState, Line, Range } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import { isMissing, missingChanged } from "../links/missing-links";
import { frontmatterEnd } from "./frontmatter-range";
import {
  CalloutHeaderWidget,
  type CalloutHeader,
  calloutColor,
  defaultCalloutTitle,
  parseCalloutHeader,
} from "./live-preview-callout";
import { codeBlockTheme, decorateCodeBlock } from "../code/live-preview-code";
import { holdingChanged, keepsFocus } from "../held-selection";
import { calloutFolds } from "../folding/callout-folds";
import { diagramOf } from "../diagrams/diagram-source";
import { diagramPreview } from "../diagrams/live-preview-diagram";
import { mathPreview } from "../math/live-preview-math";
import { blockEdited } from "./drawn-blocks";
import { footnotePreview } from "./live-preview-footnote";
import { livePreviewTheme } from "./live-preview-theme";
import {
  INLINE_MARKS,
  SMALL_TEXT,
  bullet,
  calloutTitle,
  headingSeparator,
  hide,
  inlineCode,
  missingLinkText,
  quoteLine,
  rawTask,
  rawTaskStart,
  rule,
  task,
  taskDone,
  unseen,
  wikiLinkText,
} from "./live-preview-widgets";

export const livePreview = [
  ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;

      constructor(view: EditorView) {
        this.decorations = decorate(view);
      }

      update(update: ViewUpdate) {
        const changed =
          update.docChanged ||
          update.viewportChanged ||
          update.selectionSet ||
          update.focusChanged ||
          holdingChanged(update) ||
          missingChanged(update) ||
          // Parsing a long note finishes in the background.
          syntaxTree(update.startState) !== syntaxTree(update.state);
        if (changed) this.decorations = decorate(update.view);
      }
    },
    { decorations: (plugin) => plugin.decorations },
  ),
  livePreviewTheme,
  codeBlockTheme,
  footnotePreview,
  mathPreview,
  diagramPreview,
  calloutFolds,
];

function decorate(view: EditorView): DecorationSet {
  const { state } = view;
  const ranges: Range<Decoration>[] = [];
  // Without the focus there is no cursor to edit at: everything is preview.
  const editing = (from: number, to: number) =>
    keepsFocus(view) &&
    state.selection.ranges.some(
      (range) => range.from <= to && range.to >= from,
    );

  /** `at`, or one further if a space follows: the space after a mark. */
  const withSpace = (at: number) =>
    state.sliceDoc(at, at + 1) === " " ? at + 1 : at;

  /** A list item: a dot for "-", a checkbox for "- [ ]". */
  function decorateListMark(mark: SyntaxNode) {
    const item = mark.parent;
    const marker = item?.getChild("Task")?.getChild("TaskMarker");
    const bulleted = item?.parent?.name === "BulletList";
    if (!marker) {
      // The number of an ordered item is kept: it carries meaning.
      if (bulleted && !editing(mark.from, mark.to)) {
        const text = state.sliceDoc(mark.from, mark.to);
        ranges.push(bullet(text).range(mark.from, mark.to));
      }
      return;
    }
    const checked = state.sliceDoc(marker.from, marker.to) !== "[ ]";
    // A task is raw while the cursor or the selection is in its "- [ ]",
    // which then ends where the box does, so the text does not move.
    if (editing(mark.from, marker.to)) {
      const from = bulleted ? mark.from : marker.from;
      const text = state.sliceDoc(from, marker.to);
      ranges.push(
        rawTask.range(from, marker.to),
        rawTaskStart(text).range(from, from + 1),
      );
    } else {
      if (bulleted) ranges.push(hide.range(mark.from, marker.from));
      ranges.push(task(checked).range(marker.from, marker.to));
    }
    const text = item?.getChild("Task");
    if (checked && text && marker.to < text.to) {
      // From the first letter: the space after the box is not struck out.
      const after = state.sliceDoc(marker.to, text.to);
      const from = marker.to + (after.length - after.trimStart().length);
      if (from < text.to) ranges.push(taskDone.range(from, text.to));
    }
  }

  /**
   * Small text below or above the line, `<sub>` or `<sup>` and its closing
   * tag on the same line: drawn small and low or high, the tags hidden
   * unless the cursor is in it. Visited at the opening tag.
   */
  function decorateSmallText(tag: SyntaxNode) {
    const kind = SMALL_TEXT[state.sliceDoc(tag.from, tag.to).toLowerCase()];
    if (kind === undefined) return;
    const line = state.doc.lineAt(tag.from);
    const closeAt = state
      .sliceDoc(tag.to, line.to)
      .toLowerCase()
      .indexOf(kind.close);
    if (closeAt === -1) return;
    const close = tag.to + closeAt;
    if (close > tag.to) ranges.push(kind.mark.range(tag.to, close));
    if (!editing(tag.from, close + kind.close.length)) {
      ranges.push(
        hide.range(tag.from, tag.to),
        hide.range(close, close + kind.close.length),
      );
    }
  }

  /**
   * The first line of a callout: "[!type]" becomes the icon of the type,
   * followed by the title, or by the type if there is no title.
   */
  function decorateCalloutHeader(
    line: Line,
    start: number,
    header: CalloutHeader,
  ) {
    const titleFrom = start + header.titleFrom;
    const titleTo = titleFrom + header.title.length;
    if (header.title !== "") {
      ranges.push(calloutTitle.range(titleFrom, titleTo));
    }
    if (editing(line.from, line.to)) return;
    const markerFrom = start + header.markerFrom;
    const titled = header.title !== "";
    const widget = new CalloutHeaderWidget(
      header.type,
      titled ? null : defaultCalloutTitle(header.type),
    );
    ranges.push(
      Decoration.replace({ widget }).range(
        markerFrom,
        titled ? titleFrom : line.to,
      ),
    );
  }

  // The frontmatter is YAML, not Markdown: `frontmatterPreview` draws it.
  const frontmatter = frontmatterEnd(state) ?? -1;
  // Where the previous visible range ended: an element that reaches into
  // the next one must not be decorated twice.
  let done = 0;
  for (const { from, to } of view.visibleRanges) {
    syntaxTree(state).iterate({
      from,
      to,
      enter({ name, node }) {
        if (node.to <= frontmatter) return false;
        // Quotes and code blocks can be long: they are drawn line by line,
        // and only their lines in view are visited.
        const eachLineInView = (visit: (line: Line) => void) => {
          const last = Math.min(node.to, to);
          let line = state.doc.lineAt(Math.max(node.from, from, done));
          for (;;) {
            visit(line);
            if (line.to >= last) break;
            line = state.doc.line(line.number + 1);
          }
        };
        if (name === "Blockquote") {
          // Every line of the quote gets the bar on its left. A quote
          // inside a quote adds nothing, the outer one covers its lines.
          if (node.parent?.name === "Blockquote") return;
          const first = state.doc.lineAt(node.from);
          const header = parseCalloutHeader(
            state.sliceDoc(node.from, first.to),
          );
          if (header === null) {
            eachLineInView((line) => ranges.push(quoteLine.range(line.from)));
            return;
          }
          const end = state.doc.lineAt(node.to);
          const box = `cm-callout cm-callout-${calloutColor(header.type)}`;
          eachLineInView((line) => {
            const edge =
              (line.number === first.number ? " cm-callout-first" : "") +
              (line.number === end.number ? " cm-callout-last" : "");
            ranges.push(
              Decoration.line({ class: box + edge }).range(line.from),
            );
            if (line.number === first.number) {
              decorateCalloutHeader(line, node.from, header);
            }
          });
          return;
        }
        if (name === "Table") {
          // Drawn by `tablePreview`, or shown as its Markdown while the
          // cursor is in it: then as it is, every mark in sight and no box
          // around code, so the columns laid out by the formatter stand in
          // line.
          return false;
        }
        if (name === "FencedCode") {
          // Drawn by `diagramPreview`: no box of code around it.
          if (!blockEdited(state, node) && diagramOf(state, node) !== null) {
            return false;
          }
          decorateCodeBlock(state, node, ranges, editing, eachLineInView);
          // Go on into the block: its code is highlighted by its language.
          return;
        }
        if (node.from < done) return;
        const onLine = () => {
          const line = state.doc.lineAt(node.from);
          return editing(line.from, line.to);
        };
        if (name === "QuoteMark") {
          if (!onLine()) ranges.push(hide.range(node.from, withSpace(node.to)));
        } else if (name === "HorizontalRule") {
          if (!onLine()) ranges.push(rule.range(node.from, node.to));
        } else if (name === "ListMark") {
          decorateListMark(node);
        }
        if (name === "InlineCode") {
          ranges.push(
            inlineCode(node.to - node.from).range(node.from, node.to),
          );
        }
        if (/^ATXHeading[1-6]$/.test(name)) {
          // A heading is edited anywhere on its line, also before the "#".
          const line = state.doc.lineAt(node.from);
          if (!editing(line.from, line.to))
            hideHeadingMarks(state, node, ranges);
        } else if (name === "BlockId") {
          // "^id" names the block for links to it; it is shown only to edit.
          const line = state.doc.lineAt(node.from);
          if (!editing(line.from, line.to)) {
            const before = state.sliceDoc(line.from, node.from);
            const from = node.from - (before.length - before.trimEnd().length);
            ranges.push(hide.range(from, node.to));
          }
        } else if (name === "WikiLink") {
          if (!editing(node.from, node.to)) {
            decorateWikiLink(state, node, ranges);
          }
          return false;
        } else if (name === "Link") {
          // "[text](address)" reads as its text: "[" and "](address)"
          // are shown only to edit. A reference link, "[text][ref]",
          // stays as written.
          const marks = node.getChildren("LinkMark");
          const inline = marks.length >= 4 && node.getChild("URL") !== null;
          if (inline && !editing(node.from, node.to)) {
            ranges.push(hide.range(marks[0].from, marks[0].to));
            ranges.push(hide.range(marks[1].from, node.to));
          }
        } else if (name === "Escape") {
          // "\-" reads as "-": the backslash is shown only to edit.
          if (!editing(node.from, node.to)) {
            ranges.push(hide.range(node.from, node.from + 1));
          }
        } else if (name === "HTMLTag") {
          decorateSmallText(node);
        } else if (name in INLINE_MARKS && !editing(node.from, node.to)) {
          // The backticks of inline code stay in place, only unseen: the
          // box keeps its width when the cursor comes in and shows them.
          const mark = name === "InlineCode" ? unseen : hide;
          for (const child of node.getChildren(INLINE_MARKS[name])) {
            ranges.push(mark.range(child.from, child.to));
          }
        }
      },
    });
    done = to;
  }
  return Decoration.set(ranges, true);
}

/**
 * A wiki link shows what it reads as, like `wikiLinkLabel`: its alias, or
 * its note and heading as "Note > Heading". The rest of its Markdown is
 * hidden; the text that stays is the text of the note, so the cursor
 * moves through it as through any other word.
 */
function decorateWikiLink(
  state: EditorState,
  link: SyntaxNode,
  ranges: Range<Decoration>[],
): void {
  const target = link.getChild("WikiLinkTarget");
  const missing =
    target !== null &&
    isMissing(state, state.sliceDoc(target.from, target.to).trim());
  const text = missing ? missingLinkText : wikiLinkText;
  const alias = link.getChild("WikiLinkAlias");
  if (alias !== null && state.sliceDoc(alias.from, alias.to).trim() !== "") {
    ranges.push(
      hide.range(link.from, alias.from),
      text.range(alias.from, alias.to),
      hide.range(alias.to, link.to),
    );
    return;
  }
  const fragment = link.getChild("WikiLinkFragment");
  for (const part of [target, fragment]) {
    if (part !== null) ranges.push(text.range(part.from, part.to));
  }
  for (const mark of link.getChildren("WikiLinkMark")) {
    const between =
      target !== null &&
      fragment !== null &&
      mark.from === target.to &&
      mark.to === fragment.from;
    ranges.push((between ? headingSeparator : hide).range(mark.from, mark.to));
  }
  // A blank alias after "|": nothing to show.
  if (alias !== null) ranges.push(hide.range(alias.from, alias.to));
}

/** Hides the "#" marks of a heading with the spaces that go with them. */
function hideHeadingMarks(
  state: EditorState,
  heading: SyntaxNode,
  ranges: Range<Decoration>[],
): void {
  for (const mark of heading.getChildren("HeaderMark")) {
    let { from, to } = mark;
    const isSpace = (at: number) => state.doc.sliceString(at, at + 1) === " ";
    if (from === heading.from) {
      // The opening marks: "## " before the text.
      while (to < heading.to && isSpace(to)) to++;
    } else {
      // Closing marks, as in "## Title ##".
      while (from > heading.from && isSpace(from - 1)) from--;
    }
    ranges.push(hide.range(from, to));
  }
}
