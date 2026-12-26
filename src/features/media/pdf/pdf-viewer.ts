import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import { openPdf, pdfjs } from "./pdf-library";

export interface PdfViewerOptions {
  /** The page to open at, from 1. */
  page: number | null;
  /** The page in sight changed, or the number of pages is known. */
  onPage?: (page: number, count: number) => void;
  /** A link to the web or an email address was clicked. */
  openLink: (url: string) => void;
}

/** Space around the pages and between them, in pixels. */
const GAP = 12;
export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 5;
/** Pixels of one page drawn at most: past that it is drawn less sharp. */
const MAX_PIXELS = 16_000_000;
/** After the last change of size, the pages in sight are drawn again. */
const REDRAW_MS = 120;

interface Page {
  box: HTMLElement;
  /** At a scale of 1. */
  width: number;
  height: number;
  /** In sight, or close to it. */
  near: boolean;
  /** Stops what is being drawn, and drops what was. */
  clear: (() => void) | null;
}

/**
 * The pages of a PDF one below another, in an element that scrolls. They
 * fill its width, times `zoom`. Only those in sight are drawn: a canvas,
 * the text over it, unseen, to select and copy, and the links.
 */
export class PdfViewer {
  /** What scrolls: put it where the PDF is to show. */
  readonly element = document.createElement("div");
  private readonly pages: Page[] = [];
  private readonly sight: IntersectionObserver;
  private readonly resize: ResizeObserver;
  private zoomed = 1;
  private shown = 0;
  private width = 0;
  private scroll = 0;
  private redraw: ReturnType<typeof setTimeout> | undefined;

  private constructor(
    private readonly pdf: PDFDocumentProxy,
    private readonly options: PdfViewerOptions,
  ) {
    this.element.className = "cb-pdf";
    this.element.tabIndex = 0;
    this.element.addEventListener("scroll", () => this.onScroll());
    this.sight = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          const page = this.pages.find(({ box }) => box === target);
          if (page === undefined || page.near === isIntersecting) continue;
          page.near = isIntersecting;
          if (isIntersecting) this.draw(page);
          else this.clear(page);
        }
      },
      { root: this.element, rootMargin: "100% 0px" },
    );
    this.resize = new ResizeObserver(() => this.onResize());
  }

  /** Opens a PDF; rejects if it is damaged or asks for a password. */
  static async open(
    data: Uint8Array,
    options: PdfViewerOptions,
  ): Promise<PdfViewer> {
    const pdf = await openPdf(data).promise;
    const viewer = new PdfViewer(pdf, options);
    try {
      await viewer.lay();
    } catch (error) {
      viewer.destroy();
      throw error;
    }
    return viewer;
  }

  get zoom(): number {
    return this.zoomed;
  }

  set zoom(zoom: number) {
    this.zoomed = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
    this.fit();
  }

  /** Scrolls to a page, from 1. */
  goTo(number: number): void {
    const page =
      this.pages[Math.min(this.pages.length, Math.max(1, number)) - 1];
    if (page !== undefined) this.element.scrollTop = page.box.offsetTop - GAP;
  }

  /** Taken out of the page and put back, it is scrolled to the top. */
  putBack(): void {
    this.element.scrollTop = this.scroll;
  }

  destroy(): void {
    clearTimeout(this.redraw);
    this.sight.disconnect();
    this.resize.disconnect();
    for (const page of this.pages) page.clear?.();
    this.element.remove();
    void this.pdf.loadingTask.destroy();
  }

  /** Makes room for every page, before any is drawn. */
  private async lay(): Promise<void> {
    const numbers = Array.from({ length: this.pdf.numPages }, (_, i) => i + 1);
    const sizes = await Promise.all(
      numbers.map(async (number) =>
        (await this.pdf.getPage(number)).getViewport({ scale: 1 }),
      ),
    );
    for (const { width, height } of sizes) {
      const box = document.createElement("div");
      box.className = "cb-pdf-page";
      this.pages.push({ box, width, height, near: false, clear: null });
    }
    this.element.append(...this.pages.map(({ box }) => box));
    this.resize.observe(this.element);
  }

  /** The pages fill the width; it is 0 while the element is not shown. */
  private onResize(): void {
    const width = this.element.clientWidth;
    if (width === 0) return;
    if (width === this.width) return;
    const first = this.width === 0;
    this.width = width;
    this.fit();
    if (!first) return;
    if (this.options.page !== null) this.goTo(this.options.page);
    for (const { box } of this.pages) this.sight.observe(box);
    this.tellPage();
  }

  private get scale(): number {
    const widest = Math.max(...this.pages.map((page) => page.width));
    return (Math.max(1, this.width - 2 * GAP) / widest) * this.zoomed;
  }

  /** Gives the pages their size, keeping the place in sight. */
  private fit(): void {
    const { element, scale } = this;
    const page = this.pages[this.current() - 1];
    const before = page?.box.getBoundingClientRect();
    const top = element.getBoundingClientRect().top;
    const into =
      before === undefined || before.height === 0
        ? 0
        : (top - before.top) / before.height;
    for (const { box, width, height } of this.pages) {
      box.style.width = `${Math.floor(width * scale)}px`;
      box.style.height = `${Math.floor(height * scale)}px`;
      // The text over the page, and pdf.js, size themselves by these.
      box.style.setProperty("--scale-factor", String(scale));
      box.style.setProperty("--total-scale-factor", String(scale));
    }
    if (page !== undefined && into > 0) {
      element.scrollTop = page.box.offsetTop + into * page.box.offsetHeight;
    }
    // Until then, what was drawn is stretched.
    clearTimeout(this.redraw);
    this.redraw = setTimeout(() => {
      for (const drawn of this.pages) if (drawn.near) this.draw(drawn);
    }, REDRAW_MS);
  }

  private onScroll(): void {
    // Out of the page it has no size, and loses its place.
    if (this.element.clientWidth === 0) return;
    this.scroll = this.element.scrollTop;
    this.tellPage();
  }

  /** The page a third of the way down, from 1. */
  private current(): number {
    const at = this.element.scrollTop + this.element.clientHeight / 3;
    let low = 0;
    let high = this.pages.length - 1;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (this.pages[middle].box.offsetTop <= at) low = middle;
      else high = middle - 1;
    }
    return low + 1;
  }

  private tellPage(): void {
    const page = this.current();
    if (page === this.shown) return;
    this.shown = page;
    this.options.onPage?.(page, this.pages.length);
  }

  private clear(page: Page): void {
    page.clear?.();
    page.clear = null;
    page.box.replaceChildren();
  }

  /** Draws a page over what was drawn of it, once it is whole. */
  private draw(page: Page): void {
    page.clear?.();
    let stopped = false;
    const stops: (() => void)[] = [];
    page.clear = () => {
      stopped = true;
      for (const stop of stops) stop();
    };
    const paint = async () => {
      const source = await this.pdf.getPage(this.pages.indexOf(page) + 1);
      if (stopped) return;
      const { scale } = this;
      const viewport = source.getViewport({ scale });
      const canvas = document.createElement("canvas");
      const sharpness = Math.min(
        window.devicePixelRatio || 1,
        Math.sqrt(MAX_PIXELS / (viewport.width * viewport.height)),
      );
      canvas.width = Math.floor(viewport.width * sharpness);
      canvas.height = Math.floor(viewport.height * sharpness);
      const drawing = source.render({
        canvas,
        viewport,
        transform: [sharpness, 0, 0, sharpness, 0, 0],
      });
      stops.push(() => drawing.cancel());

      const text = document.createElement("div");
      text.className = "cb-pdf-text";
      const layer = new pdfjs.TextLayer({
        textContentSource: source.streamTextContent(),
        container: text,
        viewport,
      });
      stops.push(() => layer.cancel());
      const [links] = await Promise.all([
        this.links(source),
        drawing.promise,
        layer.render(),
      ]);
      if (!stopped) page.box.replaceChildren(canvas, text, ...links);
    };
    paint().catch((error: unknown) => {
      // Stopped on purpose, or a page that cannot be drawn: it stays blank.
      if (!stopped) console.warn("Could not draw a page of a PDF", error);
    });
  }

  /** The links of a page, as boxes over it. */
  private async links(source: PDFPageProxy): Promise<HTMLElement[]> {
    const viewport = source.getViewport({ scale: 1 });
    const { width, height } = viewport;
    const annotations = (await source.getAnnotations()) as {
      subtype?: string;
      rect: [number, number, number, number];
      url?: string;
      dest?: string | unknown[] | null;
    }[];
    return annotations.flatMap(({ subtype, rect, url, dest }) => {
      if (subtype !== "Link" || (!url && !dest)) return [];
      const [x1, y1] = viewport.convertToViewportPoint(rect[0], rect[1]);
      const [x2, y2] = viewport.convertToViewportPoint(rect[2], rect[3]);
      const link = document.createElement("a");
      link.className = "cb-pdf-link";
      if (url) link.title = url;
      const share = (part: number, whole: number) => `${(part / whole) * 100}%`;
      link.style.left = share(Math.min(x1, x2), width);
      link.style.top = share(Math.min(y1, y2), height);
      link.style.width = share(Math.abs(x2 - x1), width);
      link.style.height = share(Math.abs(y2 - y1), height);
      // No address of its own: the window never leaves the app.
      link.addEventListener("click", () => {
        if (url) this.options.openLink(url);
        else if (dest) void this.follow(dest);
      });
      return [link];
    });
  }

  /** Goes to a place in the PDF that a link names. */
  private async follow(dest: string | unknown[]): Promise<void> {
    const place =
      typeof dest === "string" ? await this.pdf.getDestination(dest) : dest;
    const page: unknown = place?.[0];
    if (typeof page === "number") this.goTo(page + 1);
    else if (typeof page === "object" && page !== null) {
      const index = await this.pdf.getPageIndex(
        page as Parameters<PDFDocumentProxy["getPageIndex"]>[0],
      );
      this.goTo(index + 1);
    }
  }
}
