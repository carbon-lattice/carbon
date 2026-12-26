/*
 * The widget that draws a note or a part of one in place of its
 * `![[link]]`, in a reading view that follows the note as it changes.
 */
import { EditorView, WidgetType } from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import { t } from "../../i18n/i18n";
import { linkHost, type LinkHost } from "../links/link-completion";
import type { LinkPreview, PreviewedLink } from "../links/link-preview";
import { calloutsOpen } from "../folding/callout-folds";
import { imageHost } from "../images/image-host";
import { fileTypeOf } from "../../media/media-file";
import { drawFile } from "./embed-file";
import { readingView, setReadingText } from "../links/reading-view";

/** What each editor last showed for an embed, so a redraw does not blink. */
const shown = new WeakMap<EditorView, Map<string, LinkPreview>>();

/** A link with what is written after "|": the size of an image or a video. */
export type EmbeddedLink = PreviewedLink & { alias: string | null };

/** The target and the heading of a wiki link, as the core reads them. */
export function linkOf(
  node: SyntaxNode,
  slice: (from: number, to: number) => string,
): EmbeddedLink {
  const part = (name: string) => {
    const child = node.getChild(name);
    const value = child === null ? "" : slice(child.from, child.to).trim();
    return value === "" ? null : value;
  };
  return {
    kind: "wiki",
    target: part("WikiLinkTarget") ?? "",
    fragment: part("WikiLinkFragment"),
    alias: part("WikiLinkAlias"),
  };
}

/**
 * What an embed widget draws: the `whole` box, its bar and the note, or
 * only the note `under` its line, which is the bar while it is edited.
 */
export type EmbedPart = "whole" | "under";

export class EmbedWidget extends WidgetType {
  constructor(
    private readonly link: EmbeddedLink,
    private readonly part: EmbedPart,
  ) {
    super();
  }

  private get key(): string {
    return `${this.link.target}#${this.link.fragment ?? ""}|${this.link.alias ?? ""}`;
  }

  eq(other: EmbedWidget): boolean {
    return other.key === this.key && other.part === this.part;
  }

  toDOM(view: EditorView): HTMLElement {
    const box = document.createElement("div");
    box.className = "cm-embed";
    const host = view.state.facet(linkHost);
    if (host === null) return box;

    const file = fileTypeOf(this.link.target);
    if (file !== null) {
      const { link, part, key } = this;
      embeds.set(box, drawFile(view, host, box, { link, part, key, ...file }));
      return box;
    }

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
export const embeds = new WeakMap<HTMLElement, () => void>();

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
      calloutsOpen.of(this.view.state.facet(calloutsOpen)),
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
    editEmbed(this.view, this.box, event);
  }

  destroy(): void {
    this.note?.destroy();
    this.note = null;
  }
}

/** Puts the cursor after the embed drawn in `box`: its Markdown shows. */
export function editEmbed(
  view: EditorView,
  box: HTMLElement,
  event: MouseEvent,
): void {
  if (view.state.readOnly) return;
  event.preventDefault();
  let at: number;
  try {
    at = view.posAtDOM(box);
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
