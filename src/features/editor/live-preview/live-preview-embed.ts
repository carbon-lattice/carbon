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
  ViewPlugin,
  WidgetType,
  keymap,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import { t } from "../../i18n/i18n";
import { holdingChanged, keepsFocus } from "../held-selection";
import { linkHost, type LinkHost } from "../links/link-completion";
import type { LinkPreview, PreviewedLink } from "../links/link-preview";
import { noteSize } from "../editor-theme";
import { imageHost } from "../images/live-preview-image";
import { readingView, setReadingText } from "../links/reading-view";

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
function aloneOnLine(state: EditorState, from: number, to: number): boolean {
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
  if (!main.empty) return false;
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

function embedLines() {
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
const BAR_SIZE = noteSize(14);
const BAR_LINE = `calc(${BAR_SIZE} * 1.5)`;

/**
 * Embeds: `![[Note]]` shows that note in place, `![[Note#Heading]]` the
 * section of that heading, drawn as reading mode draws it, under a bar
 * with the name of the note and of the heading: a click on the name opens
 * the note, one on the heading opens it at that heading. The note is
 * looked up again when the index changes, so an edit of the embedded note
 * shows. An embedded note shows its own embeds as text.
 *
 * An embed alone on its line is a block of its own (`embedLines`): the
 * line is the bar of the box, and while the cursor is on it, its Markdown
 * is edited right there, in the bar, the note below. Blocks that replace
 * a whole line only come from a state field, which cannot see whether the
 * editor has the focus, as for tables: the Markdown shows while the
 * cursor is on the line. An embed with text beside it on its line is
 * drawn in the line, and shows its Markdown above the box while edited.
 */
export const embedPreview = [
  embedLines(),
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
          syntaxTree(update.startState) !== syntaxTree(update.state);
        if (changed) this.decorations = decorate(update.view);
      }
    },
    { decorations: (plugin) => plugin.decorations },
  ),
  EditorView.baseTheme({
    // The line of an embed alone on it, being edited: the bar of its box,
    // its Markdown in it, the note below (`.cm-embed-under`).
    ".cm-line.cm-embed-bar": {
      marginTop: "4px",
      padding: "5px 12px",
      // As the bar it takes the place of (`.cm-embed-title`): the same
      // size and height, so the box does not jump as the cursor comes in.
      fontSize: BAR_SIZE,
      lineHeight: BAR_LINE,
      border: "1px solid var(--cb-line-strong)",
      borderBottomColor: "var(--cb-line)",
      borderRadius: "6px 6px 0 0",
    },
    ".cm-embed.cm-embed-under": {
      marginTop: "0",
      borderTop: "none",
      borderRadius: "0 0 6px 6px",
    },
    ".cm-embed-heading:hover": { color: "var(--cb-fg)" },
    ".cm-embed": {
      display: "block",
      margin: "4px 0",
      border: "1px solid var(--cb-line-strong)",
      borderRadius: "6px",
      overflow: "hidden",
      cursor: "default",
      // The note text around it is wrapped as a line of the editor.
      whiteSpace: "normal",
    },
    ".cm-embed-title": {
      display: "flex",
      gap: "6px",
      padding: "5px 12px",
      borderBottom: "1px solid var(--cb-line)",
      color: "var(--cb-muted)",
      fontFamily: "var(--cb-ui-font)",
      fontSize: BAR_SIZE,
      fontWeight: "600",
      lineHeight: BAR_LINE,
    },
    ".cm-embed-name": {
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
      cursor: "pointer",
    },
    ".cm-embed-name:hover": { color: "var(--cb-fg)" },
    ".cm-embed-heading": {
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
      color: "var(--cb-faint)",
      fontWeight: "400",
      cursor: "pointer",
    },
    ".cm-embed-body": { padding: "8px 12px" },
    ".cm-embed-empty": { color: "var(--cb-faint)" },
    ".cm-embed-missing": {
      display: "inline-block",
      padding: "1px 6px",
      border: "1px dashed var(--cb-line-strong)",
      borderRadius: "4px",
      fontSize: "13px",
      color: "var(--cb-faint)",
    },
  }),
];

/** What each editor last showed for an embed, so a redraw does not blink. */
const shown = new WeakMap<EditorView, Map<string, LinkPreview>>();

function decorate(view: EditorView): DecorationSet {
  const { state } = view;
  if (state.facet(linkHost) === null) return Decoration.none;
  const ranges: Range<Decoration>[] = [];
  const editing = (from: number, to: number) =>
    keepsFocus(view) &&
    state.selection.ranges.some(
      (range) => range.from <= to && range.to >= from,
    );

  for (const { from, to } of view.visibleRanges) {
    syntaxTree(state).iterate({
      from,
      to,
      enter({ name, node }) {
        if (name === "Table") return false;
        if (name !== "WikiLink") return;
        if (node.from === 0 || state.sliceDoc(node.from - 1, node.from) !== "!")
          return;
        // Alone on its line: a block of its own (`embedLines`).
        if (aloneOnLine(state, node.from - 1, node.to)) return;
        const link = linkOf(node, (a, b) => state.sliceDoc(a, b));
        if (link.target === "") return;
        const widget = new EmbedWidget(link, "whole");
        const start = node.from - 1;
        if (editing(start, node.to)) {
          // Being edited: the Markdown stays, the note follows it.
          ranges.push(Decoration.widget({ widget, side: 1 }).range(node.to));
        } else {
          ranges.push(Decoration.replace({ widget }).range(start, node.to));
        }
      },
    });
  }
  return Decoration.set(ranges, true);
}

/** The target and the heading of a wiki link, as the core reads them. */
function linkOf(
  node: SyntaxNode,
  slice: (from: number, to: number) => string,
): PreviewedLink {
  const part = (name: string) => {
    const child = node.getChild(name);
    const value = child === null ? "" : slice(child.from, child.to).trim();
    return value === "" ? null : value;
  };
  return {
    kind: "wiki",
    target: part("WikiLinkTarget") ?? "",
    fragment: part("WikiLinkFragment"),
  };
}

/**
 * What an embed widget draws: the `whole` box, its bar and the note, or
 * only the note `under` its line, which is the bar while it is edited.
 */
type EmbedPart = "whole" | "under";

class EmbedWidget extends WidgetType {
  constructor(
    private readonly link: PreviewedLink,
    private readonly part: EmbedPart,
  ) {
    super();
  }

  private get key(): string {
    return `${this.link.target}#${this.link.fragment ?? ""}`;
  }

  eq(other: EmbedWidget): boolean {
    return other.key === this.key && other.part === this.part;
  }

  toDOM(view: EditorView): HTMLElement {
    const box = document.createElement("div");
    box.className = "cm-embed";
    const host = view.state.facet(linkHost);
    if (host === null) return box;

    const cache = shown.get(view) ?? new Map<string, LinkPreview>();
    shown.set(view, cache);
    const embed = new Embed(view, host, this.link, box, this.part);
    const last = cache.get(this.key);
    if (last !== undefined) embed.show(last);
    const load = () => {
      host.preview(this.link).then(
        (preview) => {
          cache.set(this.key, preview);
          embed.show(preview);
        },
        () => embed.show({ path: null, canCreate: true }),
      );
    };
    load();
    const stop = host.onIndexChange(load);
    // The height changes when the note loads and when its images do.
    const resize = new ResizeObserver(() => view.requestMeasure());
    resize.observe(box);
    embeds.set(box, () => {
      stop();
      resize.disconnect();
      embed.destroy();
    });
    return box;
  }

  destroy(dom: HTMLElement): void {
    embeds.get(dom)?.();
    embeds.delete(dom);
  }

  ignoreEvent(): boolean {
    return true;
  }
}

/** How to take down what an embed set up, by its box. */
const embeds = new WeakMap<HTMLElement, () => void>();

/** The content of one embed box, drawn again when the note changes. */
class Embed {
  private note: EditorView | null = null;
  private drawn: LinkPreview | null = null;

  constructor(
    private readonly view: EditorView,
    private readonly host: LinkHost,
    private readonly link: PreviewedLink,
    private readonly box: HTMLElement,
    private readonly part: EmbedPart,
  ) {
    box.addEventListener("mousedown", (event) => this.onMouseDown(event));
  }

  /** The class of the box: under the line that is its bar, or whole. */
  private get boxClass(): string {
    return this.part === "under" ? "cm-embed cm-embed-under" : "cm-embed";
  }

  show(preview: LinkPreview): void {
    // Only the text changed: the editor inside keeps its place.
    if (
      this.note !== null &&
      this.drawn?.path !== null &&
      preview.path !== null &&
      this.drawn?.path === preview.path &&
      preview.markdown.trim() !== ""
    ) {
      setReadingText(this.note, preview.markdown);
      this.drawn = preview;
      return;
    }
    this.destroy();
    this.drawn = preview;
    this.box.replaceChildren();
    this.box.className = this.boxClass;
    const name = this.link.fragment
      ? `${this.link.target}#${this.link.fragment}`
      : this.link.target;

    if (preview.path === null) {
      // A missing note is a line of text, as a missing image is.
      this.box.className = "cm-embed-missing";
      this.box.textContent = preview.canCreate
        ? t("embed.missing", { name })
        : t("embed.notNote", { name });
      return;
    }

    const title = document.createElement("div");
    title.className = "cm-embed-title";
    const open = document.createElement("span");
    open.className = "cm-embed-name";
    open.textContent = preview.title;
    open.title = t("embed.open", { name: preview.path });
    title.append(open);
    if (preview.heading !== null) {
      const heading = document.createElement("span");
      heading.className = "cm-embed-heading";
      heading.textContent = preview.heading;
      title.append(heading);
    }

    const body = document.createElement("div");
    body.className = "cm-embed-body";
    // Under the line being edited, that line is the bar: no second one.
    if (this.part === "under") this.box.append(body);
    else this.box.append(title, body);
    if (preview.markdown.trim() === "") {
      body.classList.add("cm-embed-empty");
      body.textContent = t("linkPreview.empty");
      return;
    }
    this.note = readingView(
      body,
      preview.markdown,
      this.view.state.facet(imageHost),
    );
  }

  /**
   * A click on the name opens the note, one on the heading opens it at
   * that heading: in place, with Ctrl (Cmd on a Mac) in a new tab, with
   * Shift as well in the pane beside. A click elsewhere puts the cursor
   * after the embed, which shows its Markdown to edit. In reading mode
   * nothing can be edited: the text of the note is selected as usual.
   */
  private onMouseDown(event: MouseEvent): void {
    if (event.button !== 0) return;
    const target = event.target;
    const name =
      target instanceof Element && target.closest(".cm-embed-name") !== null;
    const heading =
      target instanceof Element && target.closest(".cm-embed-heading") !== null;
    if (name || heading) {
      event.preventDefault();
      const mod = event.ctrlKey || event.metaKey;
      this.host.follow(heading ? this.link : { ...this.link, fragment: null }, {
        target: mod ? (event.shiftKey ? "beside" : "newTab") : "here",
      });
      return;
    }
    const view = this.view;
    if (view.state.readOnly) return;
    event.preventDefault();
    let at: number;
    try {
      at = view.posAtDOM(this.box);
    } catch {
      return;
    }
    // After the link: from the start of the widget to its end.
    const end = view.state.doc.lineAt(at).to;
    const link = view.state.sliceDoc(at, end).match(/^!?\[\[[^\]]*\]\]/);
    view.dispatch({
      selection: { anchor: link === null ? at : at + link[0].length },
    });
    view.focus();
  }

  destroy(): void {
    this.note?.destroy();
    this.note = null;
  }
}
