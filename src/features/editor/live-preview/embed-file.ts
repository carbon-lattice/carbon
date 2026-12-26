/*
 * A file in place of its `![[file.pdf]]`: an image, a PDF to scroll, a
 * player for audio and video.
 */
import type { EditorView } from "@codemirror/view";
import { errorText } from "../../i18n/error-text";
import { t } from "../../i18n/i18n";
import { log } from "../../log/log";
import { sizeOf, startOf, type FileKind } from "../../media/media-file";
import { openViewer } from "../../media/pdf/open-viewer";
import { createPlayer } from "../../media/player";
import type { LinkedFile, LinkHost } from "../links/link-completion";
import { webLinkOpener } from "../links/web-link";
import { onPaper } from "../export/on-paper";
import { editEmbed, type EmbeddedLink, type EmbedPart } from "./embed-widget";

interface FileEmbed {
  link: EmbeddedLink;
  kind: FileKind;
  part: EmbedPart;
  /** The same for embeds that show the same. */
  key: string;
}

/** What shows a file, and how to let go of it. */
interface Shown {
  element: HTMLElement;
  /** The page of a PDF in sight, for its bar. */
  page: { text: string; tell: ((text: string) => void) | null };
  /** Called once it is in the page again. */
  putBack?(): void;
  destroy(): void;
}

/**
 * What was drawn in an editor and is out of the page: the editor draws an
 * embed anew when it comes back in sight, and as the cursor enters and
 * leaves its line. A PDF keeps its place this way, a video its time.
 */
const parked = new WeakMap<EditorView, Map<string, Shown>>();
/** How long it is kept. */
const PARKED_MS = 60_000;

/** Draws the file in `box`; returns what takes it down. */
export function drawFile(
  view: EditorView,
  host: LinkHost,
  box: HTMLElement,
  embed: FileEmbed,
): () => void {
  const { link, kind, part, key } = embed;
  let gone = false;
  let shown: Shown | null = null;
  const resize = new ResizeObserver(() => view.requestMeasure());
  resize.observe(box);
  box.classList.add("cm-embed-file");
  if (part === "under") box.classList.add("cm-embed-under");

  const page = document.createElement("span");
  page.className = "cm-embed-page";
  const bar = document.createElement("div");
  bar.className = "cm-embed-title";
  const name = document.createElement("span");
  name.className = "cm-embed-name";
  bar.append(name, page);
  const body = document.createElement("div");
  body.className = `cm-embed-${kind}`;

  box.addEventListener("mousedown", (event) => {
    if (event.button !== 0 || !(event.target instanceof Node)) return;
    if (name.contains(event.target)) {
      event.preventDefault();
      const mod = event.ctrlKey || event.metaKey;
      host.follow(link, {
        target: mod ? (event.shiftKey ? "beside" : "newTab") : "here",
      });
      return;
    }
    // The player and the PDF take their clicks themselves.
    if (kind === "image" || !body.contains(event.target)) {
      editEmbed(view, box, event);
    }
  });

  const missing = () => {
    box.className = "cm-embed-missing";
    box.textContent = t("embed.fileMissing", { name: link.target });
  };
  const show = (next: Shown) => {
    shown = next;
    page.textContent = next.page.text;
    next.page.tell = (text) => (page.textContent = text);
    delete body.dataset.drawing;
    body.replaceChildren(next.element);
  };

  const draw = async () => {
    const file = await host.file(link.target);
    if (gone) return;
    if (file === null) {
      missing();
      return;
    }
    name.textContent = file.path.slice(file.path.lastIndexOf("/") + 1);
    name.title = t("embed.open", { name: file.path });
    if (part === "whole") {
      if (kind === "image") box.classList.add("cm-embed-bare");
      else box.append(bar);
    }
    // Of what cannot be printed, only the name.
    if (kind !== "image" && view.state.facet(onPaper)) return;
    // The export to PDF waits for it (`paper.ts`).
    body.dataset.drawing = "";
    box.append(body);
    // Drawn before the box it was in is taken down: a moment later.
    const kept = parked.get(view);
    const last = kept?.get(key);
    if (last !== undefined) {
      kept?.delete(key);
      show(last);
      last.putBack?.();
      return;
    }
    const next = await load(view, file, embed);
    if (gone) next.destroy();
    else show(next);
  };
  const start = () => {
    draw().catch((reason: unknown) => {
      if (gone) return;
      const text = document.createElement("p");
      text.className = "cb-unplayable";
      text.textContent = errorText(reason);
      delete body.dataset.drawing;
      body.replaceChildren(text);
      box.append(body);
    });
  };
  start();
  // It may be added later: it is looked for again while it is missing.
  const stop = host.onIndexChange(() => {
    if (!box.classList.contains("cm-embed-missing")) return;
    box.className = `cm-embed cm-embed-file${part === "under" ? " cm-embed-under" : ""}`;
    box.replaceChildren();
    start();
  });

  return () => {
    gone = true;
    stop();
    resize.disconnect();
    if (shown !== null) park(view, key, shown);
  };
}

function park(view: EditorView, key: string, shown: Shown): void {
  shown.page.tell = null;
  if (shown.element instanceof HTMLMediaElement) shown.element.pause();
  const kept = parked.get(view) ?? new Map<string, Shown>();
  parked.set(view, kept);
  kept.get(key)?.destroy();
  kept.set(key, shown);
  setTimeout(() => {
    if (kept.get(key) !== shown) return;
    kept.delete(key);
    shown.destroy();
  }, PARKED_MS);
}

async function load(
  view: EditorView,
  file: LinkedFile,
  { link, kind }: FileEmbed,
): Promise<Shown> {
  const page: Shown["page"] = { text: "", tell: null };
  const start = startOf(link.fragment);
  if (kind === "pdf") {
    const viewer = await openViewer(await file.bytes(), {
      page: start,
      onPage: (number, count) => {
        page.text = t("media.page", { page: number, count });
        page.tell?.(page.text);
      },
      openLink: (url) => {
        view.state
          .facet(webLinkOpener)?.(url)
          .catch((reason: unknown) =>
            log.error("Could not open a link", reason),
          );
      },
    });
    return {
      element: viewer.element,
      page,
      putBack: () => viewer.putBack(),
      destroy: () => viewer.destroy(),
    };
  }

  const url = await file.url();
  let element: HTMLElement;
  if (kind === "image") {
    const image = document.createElement("img");
    image.alt = link.target;
    image.draggable = false;
    image.src = url;
    element = image;
  } else {
    element = createPlayer(kind, url, start);
  }
  const size = kind === "audio" ? null : sizeOf(link.alias);
  if (size !== null) {
    element.style.width = `${size.width}px`;
    if (size.height !== null) element.style.height = `${size.height}px`;
  }
  return {
    element,
    page,
    destroy: () => {
      // Lets go of the decoder at once.
      if (element instanceof HTMLMediaElement) element.removeAttribute("src");
    },
  };
}
