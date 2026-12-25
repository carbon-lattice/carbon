/*
 * An embed alone on its line, edited in a bar of its own above the note
 * it draws, its Markdown kept apart from the text around it.
 */
import { syntaxTree } from "@codemirror/language";
import {
  Prec,
  StateField,
  type EditorState,
  type Range,
} from "@codemirror/state";
import {
  Decoration,
  EditorView,
  keymap,
  type DecorationSet,
} from "@codemirror/view";
import { linkHost } from "../links/link-completion";
import type { PreviewedLink } from "../links/link-preview";
import { noteSize } from "../editor-theme";
import { EmbedWidget, linkOf } from "./embed-widget";

/** An embed alone on its line, as the field keeps it. */
interface LineEmbed {
  /** The line, from its start to its end. */
  from: number;
  to: number;
  link: PreviewedLink;
}

interface EmbedLines {
  embeds: readonly LineEmbed[];
  decorations: DecorationSet;
}

/**
 * Whether the embed from `from` (its `!`) to `to` is all there is on its
 * line, but for spaces.
 */
export function aloneOnLine(
  state: EditorState,
  from: number,
  to: number,
): boolean {
  const line = state.doc.lineAt(from);
  return (
    to <= line.to &&
    state.sliceDoc(line.from, from).trim() === "" &&
    state.sliceDoc(to, line.to).trim() === ""
  );
}

/** The embeds alone on their lines, from the syntax tree. */
function findLineEmbeds(state: EditorState): LineEmbed[] {
  if (state.facet(linkHost) === null) return [];
  const found: LineEmbed[] = [];
  syntaxTree(state).iterate({
    enter({ name, node }) {
      if (name === "Table") return false;
      if (name !== "WikiLink") return;
      const start = node.from - 1;
      if (start < 0 || state.sliceDoc(start, node.from) !== "!") return;
      if (!aloneOnLine(state, start, node.to)) return;
      const link = linkOf(node, (a, b) => state.sliceDoc(a, b));
      if (link.target === "") return;
      const line = state.doc.lineAt(start);
      found.push({ from: line.from, to: line.to, link });
    },
  });
  return found;
}

/**
 * Each embed alone on its line drawn as a block: the whole box in place of
 * the line, or, while the cursor is on the line, the line as the bar of
 * the box and the note below it. In reading mode always the whole box.
 */
function drawLineEmbeds(
  state: EditorState,
  embeds: readonly LineEmbed[],
): DecorationSet {
  const ranges: Range<Decoration>[] = [];
  const editing = (embed: LineEmbed) =>
    !state.readOnly &&
    state.selection.ranges.some(
      (range) => range.from <= embed.to && range.to >= embed.from,
    );
  for (const embed of embeds) {
    if (editing(embed)) {
      ranges.push(
        Decoration.line({ class: "cm-embed-bar" }).range(embed.from),
        Decoration.widget({
          widget: new EmbedWidget(embed.link, "under"),
          block: true,
          side: 1,
        }).range(embed.to),
      );
    } else {
      ranges.push(
        Decoration.replace({
          widget: new EmbedWidget(embed.link, "whole"),
          block: true,
        }).range(embed.from, embed.to),
      );
    }
  }
  return Decoration.set(ranges, true);
}

const lineEmbeds = StateField.define<EmbedLines>({
  create(state) {
    const embeds = findLineEmbeds(state);
    return { embeds, decorations: drawLineEmbeds(state, embeds) };
  },
  update(value, transaction) {
    const found =
      transaction.docChanged ||
      transaction.reconfigured ||
      // Parsing a long note finishes in the background.
      syntaxTree(transaction.startState) !== syntaxTree(transaction.state);
    const embeds = found ? findLineEmbeds(transaction.state) : value.embeds;
    if (!found && transaction.selection === undefined) return value;
    return { embeds, decorations: drawLineEmbeds(transaction.state, embeds) };
  },
  provide: (field) =>
    EditorView.decorations.from(field, (value) => value.decorations),
});

/**
 * Up and down would step over an embed drawn as a block, as over one tall
 * line: these go onto its line instead, which shows its Markdown in the
 * bar, so an embed can be reached and edited without the mouse.
 */
function enterEmbed(view: EditorView, direction: 1 | -1): boolean {
  const { state } = view;
  const { main } = state.selection;
  // Of several cursors, none is taken away.
  if (!main.empty || state.selection.ranges.length > 1) return false;
  const line = state.doc.lineAt(main.head);
  const target = direction === 1 ? line.to + 1 : line.from - 1;
  if (target < 0 || target > state.doc.length) return false;
  const embed = state
    .field(lineEmbeds, false)
    ?.embeds.find((e) => e.from <= target && target <= e.to);
  if (embed === undefined) return false;
  view.dispatch({ selection: { anchor: embed.to }, scrollIntoView: true });
  return true;
}

export function embedLines() {
  return [
    lineEmbeds,
    Prec.high(
      keymap.of([
        { key: "ArrowDown", run: (view) => enterEmbed(view, 1) },
        { key: "ArrowUp", run: (view) => enterEmbed(view, -1) },
      ]),
    ),
  ];
}

/**
 * The text of the bar of an embed, its name or its Markdown being edited:
 * between the text of the interface and that of the note, following the
 * text size of the note. Its line is as high in either, whatever the font.
 */
export const BAR_SIZE = noteSize(14);

export const BAR_LINE = `calc(${BAR_SIZE} * 1.5)`;
