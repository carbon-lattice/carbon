import { forceParsing, syntaxTree } from "@codemirror/language";
import { EditorView } from "@codemirror/view";
import { listGuidesPreference } from "../../settings/note-style";
import { calloutsOpen } from "../folding/callout-folds";
import type { ImageHost } from "../images/image-host";
import { linkHost, type LinkHost } from "../links/link-completion";
import { readingView } from "../links/reading-view";
import { listGuides } from "../live-preview/list-guides";
import { onPaper } from "./on-paper";
import { embedPreview } from "../live-preview/live-preview-embed";

/*
 * A note on paper: drawn whole as in reading mode, in the light theme, and
 * given to the print dialog of the system, which saves it as PDF too. The
 * styles of the paper are in `index.css` (`.cb-paper`).
 */

export interface PaperNote {
  /** The name of the note: the PDF is named by it. */
  name: string;
  /** Whether the name stands above the text. */
  showName: boolean;
  /** The text without its properties. */
  text: string;
  images: ImageHost;
  links: LinkHost;
}

/** On <html> while there is a paper: only that is printed then. */
const PRINTING = "data-printing";

/** What of an editor is not for paper. */
const LEFT_OUT = ".cm-layer, .cm-announced, .cm-image-tools";

/** The paper is kept until the next one: see `printNote`. */
let last: HTMLElement | null = null;

/** Draws the note and opens the print dialog with it. */
export async function printNote(note: PaperNote): Promise<void> {
  last?.remove();
  const paper = document.createElement("div");
  last = paper;
  paper.className = "cb-paper";
  // The accent the user picked: the light theme on the paper sets its own.
  const { style } = document.documentElement;
  for (const name of ["--cb-accent", "--cb-on-accent"]) {
    const value = style.getPropertyValue(name);
    if (value !== "") paper.style.setProperty(name, value);
  }
  document.body.append(paper);

  const view = readingView(paper, note.text, note.images, [
    embedPreview,
    linkHost.of(note.links),
    calloutsOpen.of(true),
    onPaper.of(true),
    listGuidesPreference.get() ? listGuides : [],
  ]);
  try {
    await drawn(view, paper);
    // A copy that no longer changes: an editor draws only what is in sight.
    paper.replaceChildren(copyOf(view));
    if (note.showName) paper.prepend(nameOf(note.name));
  } catch (reason) {
    paper.remove();
    throw reason;
  } finally {
    view.destroy();
  }
  await Promise.all(
    [...paper.querySelectorAll("img")].map((image) =>
      image.decode().catch(() => {}),
    ),
  );

  const { title } = document;
  document.title = note.name;
  document.documentElement.setAttribute(PRINTING, "");
  // The window hears of the new title a moment later.
  await pause(100);
  // WebKitGTK may draw the pages after this returns, without telling when
  // it is done: so the paper is not taken away here.
  window.print();
  document.title = title;
}

function nameOf(name: string): HTMLElement {
  const element = document.createElement("div");
  element.className = "cb-paper-name";
  element.textContent = name;
  return element;
}

/** Between two looks at whether the note is drawn, in ms. */
const LOOK = 50;
/** Nothing changed for this long: the note is drawn. */
const QUIET = 300;
/** An image from a slow site, or anything else, is not waited for longer. */
const LONGEST = 10_000;

/** Waits until all of the note is drawn, with what loads as it is drawn. */
async function drawn(view: EditorView, paper: HTMLElement): Promise<void> {
  forceParsing(view, view.state.doc.length, 5000);
  const start = performance.now();
  let changed = start;
  const observer = new MutationObserver(() => (changed = performance.now()));
  observer.observe(paper, { childList: true, subtree: true });
  try {
    for (;;) {
      drawWhole(paper);
      await pause(LOOK);
      const now = performance.now();
      if (now - start > LONGEST) return;
      if (!loading(paper) && now - changed > QUIET) return;
    }
  } finally {
    observer.disconnect();
  }
}

function loading(paper: HTMLElement): boolean {
  return (
    // A formula or a diagram, an embed, an image without its address yet.
    paper.querySelector("[data-drawing], .cm-embed:empty, .cm-image:empty") !==
      null ||
    [...paper.querySelectorAll("img")].some((image) => !image.complete)
  );
}

/** What CodeMirror sets while the browser prints, not in its types. */
interface PrintingView {
  viewState: { printing: boolean };
  measure(): void;
}

/** Draws every line of the editors on the paper, not only those in sight. */
function drawWhole(paper: HTMLElement): void {
  for (const element of paper.querySelectorAll<HTMLElement>(".cm-editor")) {
    const view = EditorView.findFromDOM(element);
    if (view === null) continue;
    const printing = view as unknown as PrintingView;
    printing.viewState.printing = true;
    printing.measure();
  }
}

function copyOf(view: EditorView): HTMLElement {
  const copy = view.dom.cloneNode(true) as HTMLElement;
  for (const element of copy.querySelectorAll(LEFT_OUT)) element.remove();
  const content = copy.querySelector(".cm-content");
  if (content === null) return copy;
  const lines = [...content.children];
  const places = new Map(
    [...view.contentDOM.children].map((line, index) => [line, index]),
  );
  for (const from of headingsOf(view)) {
    const { node } = view.domAtPos(from);
    let line = node instanceof Element ? node : node.parentElement;
    while (line !== null && line.parentElement !== view.contentDOM) {
      line = line.parentElement;
    }
    const at = line === null ? undefined : places.get(line);
    if (at !== undefined) keepWithNext(lines, at);
  }
  lines.forEach((line, at) => {
    const opens = line.classList.contains("cm-callout-first");
    if (opens && at < lines.length - 1) keepWithNext(lines, at);
  });
  return copy;
}

function headingsOf(view: EditorView): number[] {
  const found: number[] = [];
  const { topNode } = syntaxTree(view.state);
  for (let node = topNode.firstChild; node; node = node.nextSibling) {
    if (/Heading[1-6]$/.test(node.name)) found.push(node.from);
  }
  return found;
}

/** A heading or the title of a callout does not end a page: see `cb-paper-keep`. */
function keepWithNext(lines: readonly Element[], at: number): void {
  let end = at + 1;
  while (end < lines.length - 1 && lines[end]!.textContent === "") end++;
  const heading = lines[at]!;
  // Right under another heading, it is kept with that one already.
  const kept = heading.parentElement?.classList.contains("cb-paper-keep");
  const box = kept ? heading.parentElement! : document.createElement("div");
  if (!kept) {
    box.className = "cb-paper-keep";
    heading.replaceWith(box);
  }
  box.append(...lines.slice(at, end + 1));
}

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
