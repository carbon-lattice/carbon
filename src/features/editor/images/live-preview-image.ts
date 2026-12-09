import { syntaxTree } from "@codemirror/language";
import { Prec, type EditorState, type Range } from "@codemirror/state";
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
import { isWebImage, onWebImagesChange, webImageAllowed } from "./web-images";
import { revealImage, revealed, revealedImage } from "./image-reveal";
import {
  MISSING_IMAGE,
  imageNodes,
  imageSizes,
  imagesChanged,
  isLocal,
  measureImages,
} from "./image-sizes";
import { imageHost } from "./image-host";
import { ImageWidget, WebImageWidget } from "./image-widgets";

/**
 * Images in the editor: `![alt](file.png)` that points at a file of the
 * vault is shown as the image. Its Markdown shows when its button asks
 * for it (`revealedImage`): on its line, the image below it, as in
 * Obsidian.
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

      constructor(view: EditorView) {
        this.decorations = decorate(view);
        measureImages(view);
        this.stop = onWebImagesChange(() =>
          view.dispatch({ effects: imagesChanged.of(null) }),
        );
      }

      destroy() {
        this.stop();
      }

      update(update: ViewUpdate) {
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
          this.decorations = decorate(update.view);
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
    // Its Markdown shown: the image goes below it, in the same line, as
    // in Obsidian.
    ".cm-image-revealed .cm-image": {
      display: "block",
      width: "fit-content",
      marginTop: "4px",
    },
    ".cm-image-revealed .cm-image.cm-image-missing": { display: "flex" },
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

/**
 * A line whose image shows its Markdown: the image is drawn below the
 * Markdown, on the same line (`.cm-image-revealed`).
 */
const revealedLine = Decoration.line({ class: "cm-image-revealed" });

function decorate(view: EditorView): DecorationSet {
  const { state } = view;
  if (state.facet(imageHost) === null) return Decoration.none;
  const ranges: Range<Decoration>[] = [];
  const editing = (from: number, to: number) =>
    keepsFocus(view) &&
    state.selection.ranges.some(
      (range) => range.from <= to && range.to >= from,
    );
  const sizes = imageSizes(view);
  // How wide an image can be drawn: the editor guesses the height of the
  // lines of images out of sight from it.
  const room = view.contentDOM.clientWidth;
  const estimate = (target: string, layout: ImageLayout) => {
    const size = sizes?.get(target);
    if (size === undefined || room === 0) return -1;
    const { width, height } = size ?? MISSING_IMAGE;
    // A missing image is as wide as the note.
    const most = Math.min(room, layout.width ?? room);
    const drawn = size === null ? most : Math.min(width, most);
    return Math.round((drawn * height) / width);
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
    const widget = web
      ? new WebImageWidget(
          target,
          layout,
          webImageAllowed(target),
          estimate(target, layout),
        )
      : new ImageWidget(target, layout, estimate(target, layout));
    if (editing(node.from, node.to) && revealed(state, node.from)) {
      // Being edited: the Markdown on its line, the image below it.
      ranges.push(
        revealedLine.range(state.doc.lineAt(node.from).from),
        imageSource.range(node.from, node.to),
        Decoration.widget({ widget, side: 1 }).range(node.to),
      );
    } else {
      ranges.push(Decoration.replace({ widget }).range(node.from, node.to));
    }
  }
  return Decoration.set(ranges, true);
}
