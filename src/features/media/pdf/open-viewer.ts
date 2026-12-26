import { t } from "../../i18n/i18n";
import type { PdfViewer, PdfViewerOptions } from "./pdf-viewer";

/**
 * Opens a PDF with pdf.js, loaded on first use. Rejects, in words for the
 * user, one that asks for a password or cannot be read.
 */
export async function openViewer(
  data: Uint8Array,
  options: PdfViewerOptions,
): Promise<PdfViewer> {
  const { PdfViewer } = await import("./pdf-viewer");
  try {
    return await PdfViewer.open(data, options);
  } catch (reason) {
    const name = reason instanceof Error ? reason.name : "";
    if (name === "PasswordException") {
      throw new Error(t("media.pdfLocked"), { cause: reason });
    }
    if (name === "InvalidPDFException") {
      throw new Error(t("media.pdfDamaged"), { cause: reason });
    }
    throw reason;
  }
}
