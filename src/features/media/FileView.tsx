import type { Vault } from "@carbon-lattice/core";
import type { ReactNode } from "react";
import { ImageView } from "../image/ImageView";
import type { FileKind } from "./media-file";
import { PdfView } from "./PdfView";
import { PlayerView } from "./PlayerView";

/** A file that is not a note, in a tab. Give it a `key` of its path. */
export function FileView({
  kind,
  ...props
}: {
  kind: FileKind;
  vault: Vault;
  path: string;
  /** Back and forward, at the start of the bar above the file. */
  history?: ReactNode;
}) {
  if (kind === "image") return <ImageView {...props} />;
  if (kind === "pdf") return <PdfView {...props} />;
  return <PlayerView {...props} kind={kind} />;
}
