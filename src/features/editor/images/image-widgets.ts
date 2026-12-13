/*
 * The widgets that draw an image in place of its Markdown: one of the
 * vault, one from the web, and the buttons over them.
 */
import { EditorView, WidgetType, type Rect } from "@codemirror/view";
import { t } from "../../i18n/i18n";
import { type ImageLayout } from "./image-layout";
import { allowWebImage, webImageAddress, imageName } from "./web-images";
import { ImageSize, imageHost } from "./image-host";
import { imageSizes, rememberImage, seenImage } from "./image-sizes";
import { cursorBeside, revealSource } from "./image-reveal";

/** Draws `box` as an image that is not there, saying why. */
function drawMissing(view: EditorView, box: HTMLElement, text: string): void {
  // The button for the Markdown, as on a shown image; nothing to open.
  box.className = "cm-image cm-image-missing";
  box.style.cursor = "";
  freeBox(box);
  const icon = document.createElement("span");
  icon.innerHTML = MISSING_ICON;
  const label = document.createElement("span");
  label.textContent = text;
  box.replaceChildren(icon, label, imageTools(view, box, null));
  view.requestMeasure();
}

/** Puts the layout of an image on its box: its side and its width. */
function layOut(box: HTMLElement, layout: ImageLayout): void {
  if (layout.float !== null) box.dataset.float = layout.float;
  if (layout.width !== null) {
    box.style.setProperty("--cm-image-most", `${layout.width}px`);
  }
}

function sameLayout(a: ImageLayout, b: ImageLayout): boolean {
  return a.alt === b.alt && a.float === b.float && a.width === b.width;
}

/**
 * Gives an image that is still loading the size it was shown at before,
 * so its line keeps its height until it is loaded: as wide as it is
 * (never wider than the note, `max-width`), as high as its shape makes it.
 */
function keepSize(image: HTMLImageElement, size: ImageSize): void {
  image.width = size.width;
  image.style.aspectRatio = `${size.width} / ${size.height}`;
}

/**
 * The class of an image box loading at a size known from before: its
 * place shimmers (`index.css`) and the image fades in once loaded.
 */
const LOADING = "cm-image-loading";

/**
 * Holds the place of an image whose address the host has not given yet,
 * at the size it was drawn at before: until `freeBox`.
 */
function holdBox(box: HTMLElement, size: ImageSize): void {
  box.style.width = `${size.width}px`;
  box.style.aspectRatio = `${size.width} / ${size.height}`;
}

function freeBox(box: HTMLElement): void {
  box.style.width = "";
  box.style.aspectRatio = "";
}

export class ImageWidget extends WidgetType {
  constructor(
    private readonly target: string,
    private readonly layout: ImageLayout,
    /** Its height drawn, as last seen, for the editor; `-1` unknown. */
    private readonly height: number,
  ) {
    super();
  }

  get estimatedHeight(): number {
    return this.height;
  }

  private get alt(): string {
    return this.layout.alt;
  }

  eq(other: ImageWidget): boolean {
    return (
      other.target === this.target &&
      sameLayout(other.layout, this.layout) &&
      other.height === this.height
    );
  }

  /** Only the height guessed changed: the image drawn stays. */
  updateDOM(_dom: HTMLElement, _view: EditorView, from: WidgetType): boolean {
    return (
      from instanceof ImageWidget &&
      from.target === this.target &&
      sameLayout(from.layout, this.layout)
    );
  }

  /** Shows the image on its own, where it can be zoomed. */
  show(view: EditorView, image: HTMLImageElement): void {
    view.state
      .facet(imageHost)
      ?.open({ url: image.src, target: this.target, alt: this.alt });
  }

  toDOM(view: EditorView): HTMLElement {
    const box = document.createElement("span");
    box.className = "cm-image";
    layOut(box, this.layout);
    // A click on the image shows it on its own; on a missing one it does
    // nothing, its button shows the Markdown.
    box.addEventListener("mousedown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      const image = box.querySelector("img");
      if (image !== null && view.state.facet(imageHost) !== null) {
        this.show(view, image);
      }
    });

    const drawAsMissing = () =>
      drawMissing(
        view,
        box,
        this.target === ""
          ? t("images.noAddress")
          : t("images.notFound", { name: this.alt || this.target }),
      );
    const missing = () => {
      imageSizes(view)?.set(this.target, null);
      drawAsMissing();
    };
    if (this.target === "") {
      missing();
      return box;
    }
    const host = view.state.facet(imageHost);
    if (host === null) {
      missing();
      return box;
    }
    let image: HTMLImageElement | null = null;
    const draw = (url: string) => {
      if (image !== null) {
        // Drawn already from the image shown before: the host may have
        // a newer address for it.
        if (image.src !== url) image.src = url;
        return;
      }
      const drawn = document.createElement("img");
      image = drawn;
      // Drawn as missing before, and found now: the box is an image again.
      box.classList.remove("cm-image-missing");
      box.replaceChildren();
      freeBox(box);
      const size = imageSizes(view)?.get(this.target);
      if (size) keepSize(drawn, size);
      drawn.alt = this.alt;
      drawn.draggable = false;
      // The image has a height only once it is loaded; the editor must
      // measure its lines again then.
      drawn.addEventListener("load", () => {
        rememberImage(view, this.target, drawn);
        box.classList.remove(LOADING);
        view.requestMeasure();
      });
      drawn.addEventListener("error", missing);
      drawn.src = url;
      box.append(
        drawn,
        imageTools(view, box, () => this.show(view, drawn)),
      );
    };
    // An image shown before is drawn at once, at its size: the host
    // answers a moment later, and the line would shrink to a line of
    // text meanwhile, as when the cursor leaves an image it showed the
    // Markdown of, then grow back. Shown in an earlier editor, only its
    // size is known: its place is held. Either way it shimmers until
    // the image is loaded.
    const known = seenImage(view, this.target);
    const size = imageSizes(view)?.get(this.target);
    if (size) box.classList.add(LOADING);
    if (known !== undefined) draw(known.url);
    else if (size === null) drawAsMissing();
    else if (size !== undefined) holdBox(box, size);
    host.load(this.target).then((url) => {
      if (url === null) missing();
      else draw(url);
    }, missing);
    return box;
  }

  coordsAt(dom: HTMLElement, pos: number): Rect {
    return cursorBeside(dom, pos);
  }

  ignoreEvent(): boolean {
    return true;
  }
}

/**
 * An image from the web. Until it may be loaded, a line stands in for it
 * with the site it comes from and "Show", which loads it.
 */
export class WebImageWidget extends WidgetType {
  constructor(
    private readonly target: string,
    private readonly layout: ImageLayout,
    private readonly allowed: boolean,
    /** Its height drawn, as last seen, for the editor; `-1` unknown. */
    private readonly height: number,
  ) {
    super();
  }

  get estimatedHeight(): number {
    return this.allowed ? this.height : -1;
  }

  private get alt(): string {
    return this.layout.alt;
  }

  eq(other: WebImageWidget): boolean {
    return (
      other.target === this.target &&
      sameLayout(other.layout, this.layout) &&
      other.allowed === this.allowed &&
      other.height === this.height
    );
  }

  /** Only the height guessed changed: the image drawn stays. */
  updateDOM(_dom: HTMLElement, _view: EditorView, from: WidgetType): boolean {
    return (
      from instanceof WebImageWidget &&
      from.target === this.target &&
      sameLayout(from.layout, this.layout) &&
      from.allowed === this.allowed
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const box = document.createElement("span");
    const address = webImageAddress(this.target);
    if (!this.allowed) {
      box.className = "cm-image-web";
      const label = document.createElement("span");
      label.textContent = t("images.web", { site: siteOf(address) });
      const show = document.createElement("span");
      show.className = "cm-image-web-show";
      show.textContent = t("images.webShow");
      box.append(label, show);
      box.title = address;
      box.addEventListener("mousedown", (event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        if ((event.target as Element).closest(".cm-image-web-show")) {
          allowWebImage(address);
          return;
        }
        // Beside "Show": the Markdown of the image. The line has no
        // buttons, so the line itself is the one.
        revealSource(view, box);
      });
      return box;
    }

    box.className = "cm-image";
    box.style.cursor = "pointer";
    layOut(box, this.layout);
    const image = document.createElement("img");
    image.alt = this.alt;
    image.draggable = false;
    // The site is not told which page asked for the image.
    image.referrerPolicy = "no-referrer";
    const open = () =>
      view.state
        .facet(imageHost)
        ?.open({ url: address, target: this.target, alt: this.alt });
    const drawImage = () => {
      box.className = "cm-image";
      box.style.cursor = "pointer";
      box.replaceChildren(image, imageTools(view, box, open));
    };
    const drawAsMissing = () =>
      drawMissing(
        view,
        box,
        t("images.notFound", { name: this.alt || imageName(this.target) }),
      );
    image.addEventListener("load", () => {
      rememberImage(view, this.target, image);
      box.classList.remove(LOADING);
      // Drawn as missing before, and loaded now: the image takes its box.
      if (!box.contains(image)) drawImage();
      view.requestMeasure();
    });
    image.addEventListener("error", () => {
      imageSizes(view)?.set(this.target, null);
      drawAsMissing();
    });
    image.src = address;
    // Its size known from before, the line does not shrink while it loads;
    // found missing before, it shows that at once.
    const size = imageSizes(view)?.get(this.target);
    if (size) {
      keepSize(image, size);
      box.classList.add(LOADING);
    }
    if (size === null) {
      drawAsMissing();
    } else {
      box.append(image, imageTools(view, box, open));
    }
    box.addEventListener("mousedown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      if (box.contains(image)) open();
    });
    return box;
  }

  coordsAt(dom: HTMLElement, pos: number): Rect {
    return cursorBeside(dom, pos);
  }

  ignoreEvent(): boolean {
    return true;
  }
}

/**
 * The buttons over a shown image, in its top right corner while the
 * pointer is over it, as in Obsidian: one shows the image on its own,
 * where it can be zoomed, the other its Markdown to edit (not in reading
 * mode). A click on the image shows it too, and the arrow keys open the
 * Markdown as well (`revealedImage`). Without `open`, for an image that
 * is not there, only the Markdown one.
 */
function imageTools(
  view: EditorView,
  box: HTMLElement,
  open: (() => void) | null,
): HTMLElement {
  const tools = document.createElement("span");
  tools.className = "cm-image-tools";
  const button = (
    kind: string,
    label: string,
    icon: string,
    run: () => void,
  ) => {
    const element = document.createElement("span");
    element.className = `cm-image-tool cm-image-tool-${kind}`;
    // Not `title`: WebKitGTK draws it as a big system tooltip, not as the
    // tooltips of the app.
    element.dataset.tooltip = label;
    element.innerHTML = icon;
    element.addEventListener("mousedown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      run();
    });
    tools.append(element);
  };
  if (open !== null) button("open", t("images.open"), ZOOM_ICON, open);
  button("source", t("images.source"), CODE_ICON, () =>
    revealSource(view, box),
  );
  return tools;
}

const ICON_ATTRIBUTES =
  'viewBox="0 0 16 16" width="16" height="16" fill="none" ' +
  'stroke="currentColor" stroke-width="1.4" stroke-linecap="round" ' +
  'stroke-linejoin="round" aria-hidden="true"';

const MISSING_ICON = `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m21 16-5-5-9 9"/><path d="M3 3l18 18"/></svg>`;

const ZOOM_ICON = `<svg ${ICON_ATTRIBUTES}><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5 14 14M7 5v4M5 7h4"/></svg>`;

const CODE_ICON = `<svg ${ICON_ATTRIBUTES}><path d="M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5M9 3 7 13"/></svg>`;

/** The site of an address, for the line that stands in for its image. */
function siteOf(address: string): string {
  try {
    return new URL(address).host;
  } catch {
    return address;
  }
}
