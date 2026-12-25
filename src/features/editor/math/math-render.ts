/*
 * Formulas drawn with KaTeX, which is loaded with its styles when a note
 * first shows one: a note without formulas pays nothing for them.
 */
import type { EditorState } from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";
import { log } from "../../log/log";

type Katex = typeof import("katex").default;

let katex: Katex | null = null;
let loading: Promise<Katex> | null = null;

function loadKatex(): Promise<Katex> {
  loading ??= Promise.all([
    import("katex"),
    import("katex/dist/katex.min.css"),
  ]).then(([module]) => (katex = module.default));
  return loading;
}

/** A formula as written: its TeX, and whether it is one between `$$`. */
export interface Formula {
  tex: string;
  display: boolean;
}

/**
 * The formula of an `InlineMath` or `MathBlock` node, without its marks,
 * and without the ">" of the quote it is in.
 */
export function mathOf(state: EditorState, node: SyntaxNode): Formula {
  const marks = node.getChildren("MathMark");
  const open = marks[0]!;
  const close = marks[marks.length - 1]!;
  let tex = "";
  let at = open.to;
  for (const quote of node.getChildren("QuoteMark")) {
    tex += state.sliceDoc(at, quote.from);
    at = quote.to;
  }
  tex += state.sliceDoc(at, close.from);
  return { tex: tex.trim(), display: open.to - open.from === 2 };
}

/**
 * An element that shows a formula. TeX that KaTeX cannot read shows as
 * written, in red, with what is wrong in its tooltip. `onDraw` is called
 * when the formula comes in later than this returns, with the first one
 * of the app: until then its TeX stands in its place.
 */
export function mathElement(
  tex: string,
  display: boolean,
  onDraw?: () => void,
): HTMLElement {
  const element = document.createElement("span");
  element.className = display ? "cm-math cm-math-display" : "cm-math";
  if (katex !== null) {
    draw(katex, element, tex, display);
    return element;
  }
  element.textContent = tex;
  // Told to who waits for the whole note, to print it.
  element.dataset.drawing = "";
  loadKatex().then(
    (loaded) => {
      delete element.dataset.drawing;
      draw(loaded, element, tex, display);
      onDraw?.();
    },
    (reason: unknown) => {
      delete element.dataset.drawing;
      log.error("KaTeX could not be loaded", reason);
    },
  );
  return element;
}

function draw(
  katex: Katex,
  element: HTMLElement,
  tex: string,
  display: boolean,
): void {
  katex.render(tex, element, {
    displayMode: display,
    throwOnError: false,
    errorColor: "var(--cb-danger)",
    // Letters of any script are text here, not a mistake to warn of.
    strict: "ignore",
    // A note may come from anyone: no links, no huge sizes.
    trust: false,
    maxSize: 50,
  });
}
