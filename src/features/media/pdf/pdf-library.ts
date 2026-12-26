/*
 * pdf.js, set up for the app. Loaded on first use, never at the start: it
 * is large. Its `legacy` build: WebKitGTK lags behind the browsers the
 * main one is made for.
 */
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import PdfJsWorker from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker";

/**
 * The files pdf.js asks for by name: the encodings of East Asian fonts,
 * the standard fonts a PDF may leave out, and decoders of some images.
 */
const DATA = import.meta.glob<string>(
  [
    "/node_modules/pdfjs-dist/cmaps/*.bcmap",
    "/node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}",
    "/node_modules/pdfjs-dist/wasm/{jbig2,openjpeg}.wasm",
  ],
  { query: "?url", import: "default", eager: true },
);
const BY_NAME = new Map(
  Object.entries(DATA).map(([path, url]) => [
    path.slice(path.lastIndexOf("/") + 1),
    url,
  ]),
);

class AppDataFactory {
  async fetch({ filename }: { filename: string }): Promise<Uint8Array> {
    const url = BY_NAME.get(filename);
    if (url === undefined) throw new Error(`Not part of the app: ${filename}`);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Could not read ${filename}`);
    return new Uint8Array(await response.arrayBuffer());
  }
}

/** One worker for every PDF. */
let worker: pdfjs.PDFWorker | null = null;

/** Opens a PDF. The bytes are given away: they go to the worker. */
export function openPdf(data: Uint8Array): pdfjs.PDFDocumentLoadingTask {
  worker ??= pdfjs.PDFWorker.create({ port: new PdfJsWorker() });
  return pdfjs.getDocument({
    data,
    worker,
    useWorkerFetch: false,
    BinaryDataFactory: AppDataFactory,
    // Only told apart from "not there": the factory goes by the name.
    cMapUrl: "app/",
    standardFontDataUrl: "app/",
    wasmUrl: "app/",
  });
}

export { pdfjs };
