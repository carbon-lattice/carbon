import type { Vault } from "@carbon-lattice/core";
import { useEffect, useState, type ReactNode } from "react";
import { imageTypeOf } from "./image-file";
import { FittedImage } from "./FittedImage";
import { FileBar } from "../media/FileBar";
import { FileFailure } from "../media/FileFailure";
import { errorText } from "../i18n/error-text";

type Loaded =
  | { status: "loading" }
  | { status: "ready"; url: string }
  | { status: "error"; message: string };

/**
 * An image file of the vault, shown in a tab where a note would be: opened
 * from the file tree. Give it a `key` of its path: it loads the image once.
 */
export function ImageView({
  vault,
  path,
  history,
}: {
  vault: Vault;
  path: string;
  /** Back and forward, at the start of the bar above the image. */
  history?: ReactNode;
}) {
  const [image, setImage] = useState<Loaded>({ status: "loading" });

  useEffect(() => {
    let current = true;
    let url: string | null = null;
    const type = imageTypeOf(path) ?? "application/octet-stream";
    vault.attachments.read(path).then(
      (bytes) => {
        if (!current) return;
        url = URL.createObjectURL(new Blob([bytes.slice()], { type }));
        setImage({ status: "ready", url });
      },
      (reason: unknown) => {
        if (!current) return;
        const message = errorText(reason);
        setImage({ status: "error", message });
      },
    );
    return () => {
      current = false;
      if (url !== null) URL.revokeObjectURL(url);
    };
  }, [vault, path]);

  return (
    <div className="flex h-full flex-col">
      <FileBar path={path} history={history} />
      <div className="min-h-0 flex-1">
        {image.status === "ready" && (
          <FittedImage url={image.url} alt={path} zoomable />
        )}
        {image.status === "error" && (
          <FileFailure path={path} message={image.message} />
        )}
      </div>
    </div>
  );
}
