import type { EditorState } from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";
import { fencedCodeText } from "../code/code-at";
import { parseCodeInfo } from "../code/code-block";

/**
 * The text of a diagram: of a `FencedCode` node whose fence says
 * "mermaid". `null` for other code, and for a block that is empty or has
 * no closing fence yet, which stays a block of code.
 */
export function diagramOf(state: EditorState, node: SyntaxNode): string | null {
  if (node.name !== "FencedCode") return null;
  const info = node.getChild("CodeInfo");
  if (info === null) return null;
  const { language } = parseCodeInfo(state.sliceDoc(info.from, info.to));
  if (language !== "mermaid") return null;
  const marks = node.getChildren("CodeMark");
  if (marks.length < 2 || marks[marks.length - 1]!.to !== node.to) return null;
  const text = fencedCodeText(state, node);
  return text.trim() === "" ? null : text;
}

/**
 * Whether drawing `text` could load something from the web, which tells
 * its server that the note was opened: the picture of a node
 * (`A@{ img: "https://…" }`), or an address in a style. Looked for before
 * Mermaid reads the text, as it loads pictures to measure them; so rather
 * too much than too little, letters written as escapes too.
 */
export function loadsFromWeb(text: string): boolean {
  return (
    /url\s*\(|@import|<img|\\[xu/]|\\[0-9a-f]{2}/i.test(text) ||
    (/img/i.test(text) && text.includes("//"))
  );
}
