import { syntaxTree } from "@codemirror/language";
import {
  Prec,
  type ChangeDesc,
  type EditorState,
  type Range,
} from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  type DecorationSet,
  type ViewUpdate,
  keymap,
} from "@codemirror/view";
import { holdingChanged, keepsFocus } from "../held-selection";
import { parseImageAlt, type ImageLayout } from "./image-layout";
import {
  isWebImage,
  onWebImagesChange,
  webImageAddress,
  webImageAllowed,
} from "./web-images";
import { revealImage, revealed, revealedImage } from "./image-reveal";
import {
  MISSING_IMAGE,
  SeenImage,
  imageNodes,
  imageSizes,
  imagesChanged,
  isLocal,
  measureImages,
  rememberImage,
  seenImage,
} from "./image-sizes";
import { imageHost } from "./image-host";
import { ImageWidget, WebImageWidget } from "./image-widgets";

/**
 * Images in the editor: `![alt](file.png)` that points at a file of the
 * vault is shown as the image. Its Markdown shows when its button asks
 * for it (`revealedImage`), over the image blurred in its place.
 *
 * Images from the web are loaded only when the settings say so, or once
 * the user clicks "Show" on the line that stands in for one: opening a
 * note tells nobody that it was opened (`web-images.ts`).
 */
export const imagePreview = [
  revealedImage,
  // The arrow keys open a drawn image they come to, to edit its Markdown.
  Prec.high(
    keymap.of([
      { key: "ArrowDown", run: (view) => enterImage(view, true, true) },
      { key: "ArrowUp", run: (view) => enterImage(view, false, true) },
      { key: "ArrowRight", run: (view) => enterImage(view, true, false) },
      { key: "ArrowLeft", run: (view) => enterImage(view, false, false) },
    ]),
  ),
  // A click beside a drawn image puts the cursor on the line above or
  // below it, the nearer one, not beside the image.
  EditorView.domEventHandlers({
    mousedown(event, view) {
      // In reading mode a click selects text as usual.
      if (view.state.readOnly) return false;
      if (event.button !== 0 || event.detail !== 1) return false;
      if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) {
        return false;
      }
      if ((event.target as Element).closest?.(".cm-image") != null) {
        return false;
      }
      const pos = view.posAtCoords({ x: event.clientX, y: event.clientY });
      if (pos === null) return false;
      const { doc } = view.state;
      const line = doc.lineAt(pos);
      if (!drawnImageLine(view.state, line.from, line.to)) return false;
      // Beside one the text goes round, the click goes to its line.
      if (floatedImageLine(line.text)) return false;
      const block = view.lineBlockAt(line.from);
      const middle = view.documentTop + block.top + block.height / 2;
      const above = event.clientY < middle;
      let anchor: number;
      if (above && line.number > 1) anchor = doc.line(line.number - 1).to;
      else if (!above && line.number < doc.lines) {
        anchor = doc.line(line.number + 1).from;
      } else if (line.number > 1) anchor = doc.line(line.number - 1).to;
      else if (line.number < doc.lines) anchor = doc.line(line.number + 1).from;
      else return false;
      event.preventDefault();
      view.dispatch({ selection: { anchor }, scrollIntoView: true });
      view.focus();
      return true;
    },
  }),
  ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      private readonly stop: () => void;
      private readonly edit: ImageEdit;

      constructor(view: EditorView) {
        this.edit = new ImageEdit(view);
        this.decorations = decorate(view, this.edit);
        measureImages(view);
        this.stop = onWebImagesChange(() =>
          view.dispatch({ effects: imagesChanged.of(null) }),
        );
      }

      destroy() {
        this.stop();
        this.edit.destroy();
      }

      update(update: ViewUpdate) {
        if (update.docChanged) this.edit.map(update.changes);
        const changed =
          update.transactions.some((tr) =>
            tr.effects.some((effect) => effect.is(imagesChanged)),
          ) ||
          update.docChanged ||
          update.viewportChanged ||
          // The width images are drawn at, for the height of those out of
          // sight: unknown until the editor is in the page.
          update.geometryChanged ||
          update.selectionSet ||
          update.focusChanged ||
          holdingChanged(update) ||
          syntaxTree(update.startState) !== syntaxTree(update.state);
        if (changed) {
          this.decorations = decorate(update.view, this.edit);
          measureImages(update.view);
        }
      }
    },
    { decorations: (plugin) => plugin.decorations },
  ),
  EditorView.baseTheme({
    ".cm-image": {
      display: "inline-block",
      maxWidth: "100%",
      verticalAlign: "top",
      cursor: "default",
    },
    ".cm-image:has(img)": { cursor: "pointer", position: "relative" },
    // A width written after the alt text (`ImageLayout`): the most it
    // takes, never wider than the note.
    ".cm-image[style*='--cm-image-most']": {
      maxWidth: "min(100%, var(--cm-image-most))",
    },
    // On one side, the text of the note going round it: half the note
    // at most, unless a width is written.
    ".cm-image[data-float]": { maxWidth: "50%" },
    ".cm-image[data-float][style*='--cm-image-most']": {
      maxWidth: "min(100%, var(--cm-image-most))",
    },
    ".cm-image[data-float='left']": {
      float: "left",
      margin: "4px 20px 8px 0",
    },
    ".cm-image[data-float='right']": {
      float: "right",
      margin: "4px 0 8px 20px",
    },
    // A missing image keeps its place, beside the text as well.
    ".cm-image.cm-image-missing[data-float]": { width: "50%" },
    // The image floats out of it, beside the text below. A line that
    // clears the images keeps its height: its `::after` makes the room.
    ".cm-line.cm-image-float-line:not(.cm-image-clear)": {
      height: "0",
      paddingTop: "0",
      paddingBottom: "0",
    },
    // Not on the lines that have an `::after` of their own: a line of a
    // diff, an image being edited.
    ".cm-line.cm-image-clear-before::before": {
      content: '""',
      display: "block",
      clear: "both",
    },
    ".cm-line.cm-image-clear:not(.cm-code-diff, .cm-image-edited, .cm-image-clear-before)::after":
      {
        content: '""',
        display: "block",
        clear: "both",
      },
    ".cm-image-tools": {
      position: "absolute",
      top: "8px",
      right: "8px",
      display: "flex",
      gap: "2px",
      padding: "2px",
      borderRadius: "6px",
      backgroundColor: "rgb(20 20 20 / 0.6)",
      backdropFilter: "blur(6px)",
      opacity: "0",
      transition: "opacity 120ms ease-out",
      pointerEvents: "none",
    },
    ".cm-image:hover .cm-image-tools": { opacity: "1", pointerEvents: "auto" },
    ".cm-image-tool": {
      position: "relative",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      width: "26px",
      height: "24px",
      borderRadius: "4px",
      color: "rgb(255 255 255 / 0.85)",
      cursor: "pointer",
    },
    // The tooltip of the app (`Tooltip`), drawn in CSS: the editor's own
    // DOM has no React in it. Under the button, held to the right edge.
    ".cm-image-tool::after": {
      content: "attr(data-tooltip)",
      position: "absolute",
      top: "calc(100% + 6px)",
      right: "-2px",
      padding: "4px 8px",
      border: "1px solid var(--cb-line)",
      borderRadius: "6px",
      backgroundColor: "var(--cb-panel)",
      color: "var(--cb-fg)",
      boxShadow: "var(--cb-shadow-dialog)",
      fontFamily: "var(--cb-ui-font)",
      fontSize: "12px",
      lineHeight: "1.4",
      whiteSpace: "nowrap",
      textShadow: "none",
      pointerEvents: "none",
      opacity: "0",
      transform: "scale(0.95)",
      transformOrigin: "top right",
      transition: "opacity 100ms ease-out, transform 100ms ease-out",
    },
    ".cm-image-tool:hover::after": {
      opacity: "1",
      transform: "none",
      transitionDelay: "400ms",
    },
    ".cm-image-tool:hover": {
      color: "#fff",
      backgroundColor: "rgb(255 255 255 / 0.15)",
    },
    // In reading mode there is no Markdown to edit.
    ".cm-content[contenteditable=false] .cm-image-tool-source": {
      display: "none",
    },
    ".cm-image img": {
      display: "block",
      maxWidth: "100%",
      borderRadius: "6px",
      transition: "opacity 200ms ease-out",
    },
    // Loading at a size known from before (`LOADING`): the image comes in
    // once it is loaded, over the place that shimmers meanwhile.
    ".cm-image.cm-image-loading img": { opacity: "0" },
    // An image being edited: its line keeps its size, the image blurred
    // behind the Markdown.
    ".cm-line.cm-image-edited": {
      position: "relative",
      isolation: "isolate",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      boxSizing: "border-box",
      width: "min(100%, var(--cm-image-width))",
      aspectRatio: "var(--cm-image-ratio)",
      padding: "8px 24px",
      overflow: "hidden",
      borderRadius: "6px",
      textAlign: "center",
      color: "#fff",
      textShadow: "0 1px 3px rgb(0 0 0 / 0.6)",
    },
    ".cm-line.cm-image-edited::before": {
      content: '""',
      position: "absolute",
      inset: "0",
      zIndex: "-1",
      backgroundImage: "var(--cm-image)",
      backgroundSize: "100% 100%",
      // Past the edges: a blur fades them out otherwise.
      transform: "scale(1.15)",
      filter: "blur(14px) brightness(0.5)",
    },
    // A dark glow under the Markdown, over the blurred image: the text
    // reads on an image of any colors, its edges still show.
    ".cm-line.cm-image-edited::after": {
      content: '""',
      position: "absolute",
      inset: "0",
      zIndex: "-1",
      background:
        "radial-gradient(ellipse 70% 45% at center, rgb(0 0 0 / 0.55), rgb(0 0 0 / 0.15) 100%)",
    },
    // The address being typed shows no image: the size stays, the image
    // goes, as a missing image is drawn.
    ".cm-line.cm-image-edited-missing": {
      outline: "1px dashed var(--cb-line-strong)",
      outlineOffset: "-1px",
    },
    ".cm-line.cm-image-edited-missing::before, .cm-line.cm-image-edited-missing::after":
      { display: "none" },
    ".cm-line.cm-image-edited.cm-image-edited-missing *": {
      color: "var(--cb-faint) !important",
      textShadow: "none",
    },
    ".cm-line.cm-image-edited > *": { minWidth: "0" },
    // White on the darkened image in either theme: the highlighting gives
    // the marks and the address the colors of the theme, dark when light.
    ".cm-line.cm-image-edited *": { color: "#fff !important" },
    // The address of an image is one long word. Without this the line
    // would break before it, at the "(", and leave "![]" alone on a line.
    ".cm-image-source": { wordBreak: "break-all" },
    ".cm-image-web": {
      display: "inline-flex",
      gap: "6px",
      padding: "1px 6px",
      border: "1px dashed var(--cb-line-strong)",
      borderRadius: "4px",
      fontSize: "13px",
      color: "var(--cb-faint)",
    },
    ".cm-image-web-show": {
      color: "var(--cb-link)",
      cursor: "pointer",
    },
    ".cm-image-web-show:hover": { textDecoration: "underline" },
    // An image that is not there takes a size of its own, as one that is
    // would: the note keeps its shape while an address is fixed.
    // What an image box says is a picture, not text of the note: a
    // selection across it does not take it.
    ".cm-image, .cm-image-web": { userSelect: "none" },
    ".cm-image.cm-image-missing": {
      display: "inline-flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: "8px",
      boxSizing: "border-box",
      position: "relative",
      width: "100%",
      aspectRatio: `${MISSING_IMAGE.width} / ${MISSING_IMAGE.height}`,
      padding: "16px 24px",
      border: "1px dashed var(--cb-line-strong)",
      borderRadius: "6px",
      fontFamily: "var(--cb-ui-font)",
      fontSize: "13px",
      lineHeight: "1.4",
      textAlign: "center",
      overflowWrap: "anywhere",
      color: "var(--cb-faint)",
      cursor: "text",
    },
  }),
];

const imageSource = Decoration.mark({ class: "cm-image-source" });

/**
 * Whether the line from `from` to `to` is an image alone, drawn: one live
 * preview shows as an image, not its Markdown (`revealedImage`).
 */
function drawnImageLine(state: EditorState, from: number, to: number): boolean {
  const text = state.sliceDoc(from, to).trim();
  if (text === "") return false;
  let found = false;
  syntaxTree(state).iterate({
    from,
    to,
    enter({ name, node }) {
      if (found) return false;
      if (name !== "Image") return;
      if (state.sliceDoc(node.from, node.to) !== text) return false;
      const url = node.getChild("URL");
      const target = url === null ? "" : state.sliceDoc(url.from, url.to);
      const drawn =
        url === null
          ? /\]\(\s*\)$/.test(text)
          : isWebImage(target) || isLocal(target);
      found = drawn && !revealed(state, node.from);
      return false;
    },
  });
  return found;
}

/**
 * The image drawn in `target`, as one the right button was pressed on:
 * where its alt text is, to write its layout in (`withImageFloat`).
 */
export function drawnImageAt(
  view: EditorView,
  target: Element,
): { altFrom: number; altTo: number; alt: string } | null {
  const box = target.closest<HTMLElement>(".cm-image");
  if (box === null || !view.contentDOM.contains(box)) return null;
  const pos = view.posAtDOM(box);
  const { state } = view;
  const node = imageNodes(state).find(
    (image) => image.from <= pos && pos <= image.to,
  );
  if (node === undefined) return null;
  const alt = /^!\[(.*?)\]/s.exec(state.sliceDoc(node.from, node.to));
  if (alt === null) return null;
  const altFrom = node.from + 2;
  return { altFrom, altTo: altFrom + alt[1]!.length, alt: alt[1]! };
}

/** Whether a line holds an image the text goes round (`ImageLayout`). */
function floatedImageLine(text: string): boolean {
  const alt = /^\s*!\[(.*?)\]/s.exec(text);
  return alt !== null && parseImageAlt(alt[1]!).float !== null;
}

/**
 * Moves the cursor as the arrow key would; if it comes to the line of a
 * drawn image, that image shows its Markdown (`revealedImage`), with the
 * cursor at its start coming from the left, at its end coming from above,
 * below or the right. So the keys go through an image as through text,
 * and Enter at its end puts a line under it. `false`, for the usual
 * move, when no image is in the way.
 */
function enterImage(
  view: EditorView,
  forward: boolean,
  vertical: boolean,
): boolean {
  const { state } = view;
  if (state.readOnly) return false;
  const { selection, doc } = state;
  if (selection.ranges.length !== 1 || !selection.main.empty) return false;
  const moved = vertical
    ? view.moveVertically(selection.main, forward)
    : view.moveByChar(selection.main, forward);
  const line = doc.lineAt(moved.head);
  // Already on that line: the usual move, within it.
  if (doc.lineAt(selection.main.head).number === line.number) return false;
  if (!drawnImageLine(state, line.from, line.to)) return false;
  const start = line.from + (line.text.length - line.text.trimStart().length);
  const end = line.from + line.text.trimEnd().length;
  view.dispatch({
    // Up or down, the cursor goes to the end of the address, where it is
    // edited, as with the Markdown button. Right comes in at the start,
    // as along any text, and left at the end.
    selection: { anchor: forward && !vertical ? start : end },
    effects: revealImage.of(start),
    scrollIntoView: true,
    userEvent: "select",
  });
  return true;
}

/** How long typing in an image address must stop before it is looked up. */
const LOOKUP_DELAY_MS = 300;

/**
 * The image line being edited, so it keeps its size while its address is
 * typed: the last image it showed, where that line is now, and what the
 * addresses typed since turned out to be. A new address is looked up a
 * moment after typing stops; once found, the line takes its size.
 */
class ImageEdit {
  /** The start of the line, and the image it showed last. */
  line: { from: number; image: SeenImage } | null = null;
  /** Addresses looked up that show no image. */
  private readonly missing = new Set<string>();
  private wanted: string | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private destroyed = false;

  constructor(private readonly view: EditorView) {}

  map(changes: ChangeDesc): void {
    if (this.line !== null) {
      this.line = { ...this.line, from: changes.mapPos(this.line.from) };
    }
  }

  isMissing(target: string): boolean {
    return this.missing.has(target);
  }

  /** Looks `target` up a moment from now, unless another comes first. */
  lookUp(target: string): void {
    if (this.wanted === target) return;
    this.wanted = target;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.load(target), LOOKUP_DELAY_MS);
  }

  private async load(target: string): Promise<void> {
    const view = this.view;
    const host = view.state.facet(imageHost);
    let url: string | null = null;
    if (isWebImage(target)) {
      // A web image is fetched only when the user allows it.
      if (webImageAllowed(target)) url = webImageAddress(target);
    } else if (host !== null) {
      url = await host.load(target).catch(() => null);
    }
    const found =
      url === null
        ? null
        : await new Promise<HTMLImageElement | null>((resolve) => {
            const image = new Image();
            image.referrerPolicy = "no-referrer";
            image.onload = () => resolve(image);
            image.onerror = () => resolve(null);
            image.src = url;
          });
    if (this.destroyed || this.wanted !== target) return;
    this.wanted = null;
    if (found === null) this.missing.add(target);
    else rememberImage(view, target, found);
    view.dispatch({ effects: imagesChanged.of(null) });
  }

  destroy(): void {
    this.destroyed = true;
    clearTimeout(this.timer);
  }
}

function decorate(view: EditorView, edit: ImageEdit): DecorationSet {
  const { state } = view;
  if (state.facet(imageHost) === null) return Decoration.none;
  const ranges: Range<Decoration>[] = [];
  const editing = (from: number, to: number) =>
    keepsFocus(view) &&
    state.selection.ranges.some(
      (range) => range.from <= to && range.to >= from,
    );
  let editedLine = false;
  const sizes = imageSizes(view);
  // How wide an image can be drawn: the editor guesses the height of the
  // lines of images out of sight from it.
  const room = view.contentDOM.clientWidth;
  const estimate = (target: string, layout: ImageLayout) => {
    // Beside the text, its line is a line of text high.
    if (layout.float !== null) return -1;
    const size = sizes?.get(target);
    if (size === undefined || room === 0) return -1;
    const { width, height } = size ?? MISSING_IMAGE;
    // A missing image is as wide as the note.
    const most = Math.min(room, layout.width ?? room);
    const drawn = size === null ? most : Math.min(width, most);
    return Math.round((drawn * height) / width);
  };
  /** Where the first image the text goes round is, if one is. */
  let firstFloat: number | null = null;
  /**
   * The line of an image the text goes round, alone on it, and the empty
   * line under it take no room (`floatLine`): the text beside starts at
   * the top of the image, not two empty lines down. Not a line the
   * cursor is on, which shows as a line to edit.
   */
  const foldFloatLines = (from: number, to: number) => {
    const line = state.doc.lineAt(from);
    if (to > line.to) return;
    if (state.sliceDoc(line.from, line.to).trim() !== state.sliceDoc(from, to))
      return;
    if (editing(line.from, line.to)) return;
    ranges.push(floatLine.range(line.from));
    if (line.number === state.doc.lines) return;
    const below = state.doc.line(line.number + 1);
    if (below.text.trim() === "" && !editing(below.from, below.to)) {
      ranges.push(floatLine.range(below.from));
    }
  };

  // Every image of the note, not only those in sight: the editor knows
  // the heights of those it has not drawn, so the scroll bar does not
  // grow as they come into sight.
  for (const node of imageNodes(state)) {
    const url = node.url;
    const target = url === null ? "" : state.sliceDoc(url.from, url.to);
    const web = isWebImage(target);
    if (!web && !isLocal(target)) continue;
    // What stands between "![" and "]", with the layout after "|".
    const alt = /^!\[(.*?)\]/s.exec(state.sliceDoc(node.from, node.to));
    const layout = parseImageAlt(alt?.[1] ?? "");
    if (layout.float !== null) firstFloat ??= node.from;
    const widget = web
      ? new WebImageWidget(
          target,
          layout,
          webImageAllowed(target),
          estimate(target, layout),
        )
      : new ImageWidget(target, layout, estimate(target, layout));
    if (editing(node.from, node.to) && revealed(state, node.from)) {
      const line = state.doc.lineAt(node.from);
      // One the text goes round keeps beside it, its Markdown on its
      // line: in place of the image, the line would push the text down.
      const alone =
        layout.float === null &&
        node.to <= line.to &&
        state.sliceDoc(line.from, line.to).trim() ===
          state.sliceDoc(node.from, node.to);
      const seen = alone ? seenImage(view, target) : undefined;
      // Being edited, alone on its line: the line takes the place and
      // the size of the image, blurred behind the Markdown, so nothing
      // below moves. While another address is typed, it keeps the
      // last image it showed, or its size with no image once the
      // address shows none.
      const last = edit.line?.from === line.from ? edit.line.image : null;
      // A web image not allowed yet stays a line with "Show": it has
      // no size to keep.
      const hidden = web && !webImageAllowed(target);
      if (alone && (seen !== undefined || last !== null || !hidden)) {
        editedLine = true;
        if (seen !== undefined) {
          edit.line = { from: line.from, image: seen };
        } else if (target !== "" && !edit.isMissing(target)) {
          edit.lookUp(target);
        }
        // Not found, or not looked up yet with no image before it: the
        // size of the last image, or of a missing one, with no image.
        const missing =
          seen === undefined &&
          (last === null || target === "" || edit.isMissing(target));
        ranges.push(
          editedImageLine(seen ?? last ?? MISSING_IMAGE, missing).range(
            line.from,
          ),
          imageSource.range(node.from, node.to),
        );
        continue;
      }
      // Being edited: the Markdown stays, the image follows it.
      ranges.push(
        imageSource.range(node.from, node.to),
        Decoration.widget({ widget, side: 1 }).range(node.to),
      );
    } else {
      ranges.push(Decoration.replace({ widget }).range(node.from, node.to));
      if (layout.float !== null) foldFloatLines(node.from, node.to);
    }
  }
  // No image line is edited any more: the next one starts afresh.
  if (!editedLine) edit.line = null;
  if (firstFloat !== null) clearFloats(state, firstFloat, ranges);
  return Decoration.set(ranges, true);
}

/**
 * Blocks that start below an image the text goes round, not beside it:
 * headings, tables, code, quotes and callouts, and lines.
 */
const CLEARING_BLOCK =
  /^(ATXHeading[1-6]|SetextHeading[12]|Table|FencedCode|CodeBlock|Blockquote|HorizontalRule)$/;

/**
 * The line before a block that starts below the images the text goes
 * round (`CLEARING_BLOCK`): an empty block in it clears them. The editor
 * counts the height of each line alone: the room it makes is in this
 * line, not between lines, as with `clear` on the block itself, where
 * the editor would not see it. A drawn table could not take it either:
 * its box keeps clear of an image beside it, not under it. A
 * pseudo-element, not a widget: the editor puts its own elements around
 * a widget, for the cursor, and an empty line would grow a second line.
 *
 * Before its text on a blank line (`clearBefore`): the blank line itself
 * goes below the image, a line of room between them that the cursor can
 * be put on. After it on a line with text, which stays beside the image.
 */
const clearFloat = Decoration.line({ class: "cm-image-clear" });
const clearBefore = Decoration.line({
  class: "cm-image-clear cm-image-clear-before",
});

/** A line that takes no room beside an image the text goes round. */
const floatLine = Decoration.line({ class: "cm-image-float-line" });

/**
 * Clears the images the text goes round after `from`: before every
 * clearing block, and at the second of two blank lines or more, which
 * say that the text goes on below the image (`formatNote` keeps them).
 * Also with no block below them yet, at the end of the note: two
 * presses of Enter beside an image put the cursor below it.
 */
function clearFloats(
  state: EditorState,
  from: number,
  ranges: Range<Decoration>[],
): void {
  const { doc } = state;
  const first = doc.lineAt(from).number;
  const cleared = new Set<number>();
  const clear = (number: number, before: boolean) => {
    if (cleared.has(number)) return;
    cleared.add(number);
    ranges.push(
      (before ? clearBefore : clearFloat).range(doc.line(number).from),
    );
  };
  /** The blank lines between the lines `above` and `below`. */
  const gap = (above: number, below: number) => {
    if (above >= first && below - above - 1 >= 2) clear(above + 2, true);
  };
  const top = syntaxTree(state).topNode;
  let previous: number | null = null;
  for (let node = top.firstChild; node !== null; node = node.nextSibling) {
    const line = doc.lineAt(node.from).number;
    if (previous !== null) gap(previous, line);
    previous = doc.lineAt(Math.max(node.from, node.to - 1)).number;
    if (node.to <= from || line === 1 || !CLEARING_BLOCK.test(node.name)) {
      continue;
    }
    const blank = doc.line(line - 1).text.trim() === "";
    clear(line - 1, blank);
  }
  if (previous !== null) gap(previous, doc.lines + 1);
}

/**
 * The line of an image being edited: as wide and as high as the image is
 * drawn (never wider than the note, never bigger than it is), the image
 * blurred and darkened behind its Markdown, which is centered on it.
 */
function editedImageLine(image: SeenImage, missing: boolean): Decoration {
  // A URL in CSS: quotes and backslashes would end it.
  const url = image.url.replace(/["\\\n]/g, (c) => encodeURIComponent(c));
  return Decoration.line({
    class: missing
      ? "cm-image-edited cm-image-edited-missing"
      : "cm-image-edited",
    attributes: {
      style:
        `--cm-image: url("${url}"); ` +
        // A missing image is as wide as the note, as it is drawn.
        `--cm-image-width: ${image === MISSING_IMAGE ? "100%" : `${image.width}px`}; ` +
        `--cm-image-ratio: ${image.width} / ${image.height}`,
    },
  });
}
