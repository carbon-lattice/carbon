import type { Vault } from "@carbon-lattice/core";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { IconButton } from "../../ui/IconButton";
import { MinusIcon, NoteWidthIcon, PlusIcon } from "../../ui/icons";
import { errorText } from "../i18n/error-text";
import { useT } from "../i18n/i18n";
import { log } from "../log/log";
import { useOpenWebLink } from "../editor/links/web-link";
import { FileBar } from "./FileBar";
import { FileFailure } from "./FileFailure";
import { readMedia } from "./media-source";
import { openViewer } from "./pdf/open-viewer";
import type { PdfViewer } from "./pdf/pdf-viewer";

/** How much one press of a button zooms. */
const STEP = 1.2;

/**
 * A PDF of the vault in a tab, as wide as the tab until it is zoomed: with
 * the buttons, or Ctrl (Cmd on a Mac) and the wheel. Give it a `key` of
 * its path.
 */
export function PdfView({
  vault,
  path,
  history,
}: {
  vault: Vault;
  path: string;
  history?: ReactNode;
}) {
  const t = useT();
  const place = useRef<HTMLDivElement>(null);
  const viewer = useRef<PdfViewer | null>(null);
  const [page, setPage] = useState<{ page: number; count: number } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const openWebLink = useOpenWebLink();
  const openLink = useRef(openWebLink);
  useEffect(() => {
    openLink.current = openWebLink;
  }, [openWebLink]);

  useEffect(() => {
    let current = true;
    readMedia(vault, path)
      .then((bytes) =>
        openViewer(bytes, {
          page: null,
          onPage: (page, count) => setPage({ page, count }),
          openLink: (url) =>
            openLink
              .current?.(url)
              .catch((reason: unknown) =>
                log.error("Could not open a link", reason),
              ),
        }),
      )
      .then(
        (opened) => {
          if (!current) {
            opened.destroy();
            return;
          }
          viewer.current = opened;
          place.current?.replaceChildren(opened.element);
        },
        (reason: unknown) => {
          if (current) setError(errorText(reason));
        },
      );
    return () => {
      current = false;
      viewer.current?.destroy();
      viewer.current = null;
    };
  }, [vault, path]);

  useEffect(() => {
    const element = place.current;
    if (element === null) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      event.stopPropagation();
      if (viewer.current !== null) {
        viewer.current.zoom *= Math.exp(-event.deltaY * 0.0015);
      }
    };
    // Not passive, as those of React are: the page is not to scroll too.
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, []);

  const zoom = (by: number) => {
    if (viewer.current !== null) viewer.current.zoom *= by;
  };

  return (
    <div className="flex h-full flex-col">
      <FileBar path={path} history={history}>
        {page !== null && (
          <>
            <span className="shrink-0 px-2 text-small text-faint tabular-nums">
              {t("media.page", page)}
            </span>
            <IconButton
              label={t("media.zoomOut")}
              icon={MinusIcon}
              onClick={() => zoom(1 / STEP)}
            />
            <IconButton
              label={t("media.zoomIn")}
              icon={PlusIcon}
              onClick={() => zoom(STEP)}
            />
            <IconButton
              label={t("media.fitWidth")}
              icon={NoteWidthIcon}
              onClick={() => {
                if (viewer.current !== null) viewer.current.zoom = 1;
              }}
            />
          </>
        )}
      </FileBar>
      <div
        ref={place}
        className={error === null ? "min-h-0 flex-1" : "hidden"}
      />
      {error !== null && <FileFailure path={path} message={error} />}
    </div>
  );
}
