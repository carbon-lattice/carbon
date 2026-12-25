import { EditorView, WidgetType } from "@codemirror/view";
import { t } from "../../i18n/i18n";
import { webImagesPreference } from "../../settings/note-style";
import { onWebImagesChange } from "../images/web-images";
import { drawnBlocks } from "../live-preview/drawn-blocks";
import { drawDiagram, drawnDiagram, onLookChange } from "./diagram-render";
import { diagramOf, loadsFromWeb } from "./diagram-source";

/**
 * Live preview of diagrams, as in Obsidian: a code block of `mermaid` is
 * drawn in its place. While the cursor is in it, the block shows its text,
 * with the diagram as it is so far under it.
 */
class DiagramWidget extends WidgetType {
  constructor(
    private readonly text: string,
    private readonly under: boolean,
  ) {
    super();
  }

  eq(other: DiagramWidget): boolean {
    return other.text === this.text && other.under === this.under;
  }

  toDOM(view: EditorView): HTMLElement {
    const element = document.createElement("span");
    element.className = "cm-diagram";
    if (this.under) element.classList.add("cm-diagram-under");
    diagrams.set(element, new Diagram(view, element, this.text));
    return element;
  }

  /** While its text is typed, the last drawing stays until the next. */
  updateDOM(element: HTMLElement): boolean {
    const diagram = diagrams.get(element);
    const under = element.classList.contains("cm-diagram-under");
    if (diagram === undefined || under !== this.under) return false;
    diagram.setText(this.text);
    return true;
  }

  destroy(element: HTMLElement): void {
    diagrams.get(element)?.destroy();
    diagrams.delete(element);
  }

  /** A click goes to the editor: it puts the cursor in, to edit the text. */
  ignoreEvent(): boolean {
    return false;
  }
}

const diagrams = new WeakMap<HTMLElement, Diagram>();

/** Typing waits this long before the diagram is drawn anew, in ms. */
const DRAW_DELAY = 250;

/** The drawing in one widget, drawn again as its text or the look changes. */
class Diagram {
  private readonly stops: (() => void)[];
  private timer: ReturnType<typeof setTimeout> | undefined;
  private gone = false;

  constructor(
    private readonly view: EditorView,
    private readonly element: HTMLElement,
    private text: string,
  ) {
    const redraw = () => this.draw();
    this.stops = [onLookChange(redraw), onWebImagesChange(redraw)];
    // Until it is drawn, its text stands in its place.
    this.say(text);
    this.draw();
  }

  setText(text: string): void {
    this.text = text;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.draw(), DRAW_DELAY);
  }

  destroy(): void {
    this.gone = true;
    clearTimeout(this.timer);
    for (const stop of this.stops) stop();
  }

  private draw(): void {
    const { text } = this;
    if (!webImagesPreference.get() && loadsFromWeb(text)) {
      this.say(t("diagram.web"));
      this.view.requestMeasure();
      return;
    }
    const before = drawnDiagram(text, this.view.dom);
    if (before !== null) {
      this.element.innerHTML = before;
      return;
    }
    const show = (put: () => void) => {
      // Gone, or its text changed meanwhile: a newer drawing comes.
      if (this.gone || this.text !== text) return;
      delete this.element.dataset.drawing;
      put();
      this.view.requestMeasure();
    };
    // Told to who waits for the whole note, to print it.
    this.element.dataset.drawing = "";
    drawDiagram(text, this.view.dom).then(
      // Cleaned by Mermaid (`securityLevel`).
      (svg) => show(() => (this.element.innerHTML = svg)),
      (reason: unknown) =>
        show(() => {
          const why = reason instanceof Error ? reason.message : String(reason);
          this.say(`${t("diagram.failed")}\n${why}`, true);
        }),
    );
  }

  /** Words in place of the drawing. */
  private say(words: string, failed = false): void {
    const note = document.createElement("span");
    note.className = failed
      ? "cm-diagram-note cm-diagram-failed"
      : "cm-diagram-note";
    note.textContent = words;
    this.element.replaceChildren(note);
  }
}

export const diagramPreview = [
  drawnBlocks((state, node) => {
    const text = diagramOf(state, node);
    return text === null ? null : (under) => new DiagramWidget(text, under);
  }),
  EditorView.baseTheme({
    ".cm-diagram": {
      display: "block",
      padding: "0.5em 0",
      whiteSpace: "normal",
      cursor: "default",
    },
    ".cm-diagram svg": {
      display: "block",
      maxWidth: "100%",
      height: "auto",
      margin: "0 auto",
    },
    ".cm-diagram-under": {
      marginTop: "0.5em",
      borderTop: "1px dashed var(--cb-line-strong)",
    },
    ".cm-diagram-note": {
      display: "block",
      whiteSpace: "pre-wrap",
      fontFamily: "var(--cb-mono-font)",
      fontSize: "0.85em",
      color: "var(--cb-faint)",
    },
    ".cm-diagram-failed": { color: "var(--cb-danger)" },
  }),
];
