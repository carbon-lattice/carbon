import { syntaxTree } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";
import { hoverTooltip } from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import { footnoteText } from "@carbon/core";
import { t } from "../../i18n/i18n";
import { imageHost } from "../images/live-preview-image";
import { footnotesOf } from "./live-preview-footnote";
import { readingView } from "../links/reading-view";

/**
 * Resting the mouse on a footnote reference shows its footnote, drawn as
 * reading mode draws it, in the box of a link preview (`linkPreview`),
 * titled with its number. In source mode too.
 */
export const footnoteHover = hoverTooltip(
  (view, pos, side) => {
    const found = footnoteAt(view.state, pos, side);
    if (found === null) return null;
    const images = view.state.facet(imageHost);
    return {
      pos: found.from,
      end: found.to,
      above: true,
      create: () => {
        const box = document.createElement("div");
        box.className = "cm-link-preview";
        const title = document.createElement("div");
        title.className = "cm-link-preview-title";
        title.textContent = t("editor.footnote", { number: found.number });
        const body = document.createElement("div");
        body.className = "cm-link-preview-body";
        box.append(title, body);
        if (found.text === "") {
          body.classList.add("cm-link-preview-empty");
          body.textContent = t("editor.footnoteEmpty");
          return { dom: box };
        }
        const note = readingView(body, found.text, images);
        return { dom: box, destroy: () => note.destroy() };
      },
    };
  },
  { hoverTime: 300 },
);

interface FoundFootnote {
  /** Where its reference is. */
  from: number;
  to: number;
  number: number;
  /** Its Markdown. */
  text: string;
}

/** The footnote whose reference is at `pos`, or `null`. */
function footnoteAt(
  state: EditorState,
  pos: number,
  side: -1 | 1,
): FoundFootnote | null {
  let node: SyntaxNode | null = syntaxTree(state).resolveInner(pos, side);
  while (
    node !== null &&
    node.name !== "FootnoteReference" &&
    node.name !== "InlineFootnote"
  ) {
    node = node.parent;
  }
  if (node === null) return null;
  const footnotes = footnotesOf(state);
  const read = (from: number, to: number) => state.sliceDoc(from, to);
  if (node.name === "InlineFootnote") {
    const number = footnotes.inline.get(node.from);
    if (number === undefined) return null;
    // Between "^[" and "]".
    const text = read(node.from + 2, node.to - 1).trim();
    return { from: node.from, to: node.to, number, text };
  }
  const part = node.getChild("FootnoteLabel");
  if (part === null) return null;
  const label = read(part.from, part.to);
  const number = footnotes.numbers.get(label);
  const definition = footnotes.definitions.get(label);
  if (number === undefined || definition === undefined) return null;
  const text = footnoteText(definition, read);
  return { from: node.from, to: node.to, number, text };
}
