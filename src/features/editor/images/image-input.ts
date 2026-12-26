/*
 * Images, and the other files a note can show, pasted or dropped into it:
 * saved into the vault, with what shows them written where they went.
 */
import { EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import { t } from "../../i18n/i18n";
import { opensInTab } from "../../media/media-file";
import { imageHost } from "./image-host";

/**
 * An image pasted from the clipboard or dropped from another program is
 * saved into the vault, and a link to it is written at that place. Apart
 * from `imagePreview`, so it works in source mode too.
 */
export const imageInput = [
  ViewPlugin.fromClass(
    class {
      /**
       * When something was last dropped that the page could not read. The
       * WebView then inserts the dropped text itself, see `update`.
       */
      unreadableDropAt = 0;

      update(update: ViewUpdate) {
        if (update.docChanged && Date.now() - this.unreadableDropAt < 1000) {
          const inserted = droppedPathsIn(update);
          if (inserted !== null) {
            this.unreadableDropAt = 0;
            // A view cannot be changed while it is being updated.
            setTimeout(() => void replaceDroppedPaths(update.view, inserted));
          }
        }
      }
    },
    {
      eventHandlers: {
        paste(event, view) {
          const host = view.state.facet(imageHost);
          if (view.state.readOnly) return false;
          const images = [...(event.clipboardData?.files ?? [])].filter(
            (file) => isShown(file.name, file.type),
          );
          if (host === null || images.length === 0) return false;
          event.preventDefault();
          void insertImages(
            view,
            images.map((image) => () => host.save(image)),
          );
          return true;
        },

        // Without this the editor would not be a place files can be
        // dropped on.
        dragover(event) {
          if (!event.dataTransfer?.types.includes("Files")) return false;
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
          return true;
        },

        drop(event, view) {
          const dropped = readDrop(event.dataTransfer);
          if (dropped === null) {
            // Text, a link, or a file whose path the WebView keeps from
            // the page: the text is inserted as usual, and `update` looks
            // at what arrived.
            this.unreadableDropAt = Date.now();
            return false;
          }
          // Files are never left to the WebView: it would open them in
          // place of the app.
          event.preventDefault();
          const host = view.state.facet(imageHost);
          if (host === null || view.state.readOnly) return true;

          const saves = [
            ...dropped.files
              .filter((file) => isShown(file.name, file.type))
              .map((file) => () => host.save(file)),
            ...dropped.paths
              .filter((path) => isShown(path))
              .map((path) => () => host.importFile(path)),
          ];
          if (saves.length === 0) {
            host.refuse(
              dropped.files.length + dropped.paths.length === 0
                ? t("images.unreadable")
                : t("images.notShown"),
            );
            return true;
          }
          // The images go where they were dropped, not where the cursor
          // was.
          const at = view.posAtCoords({ x: event.clientX, y: event.clientY });
          if (at !== null) view.dispatch({ selection: { anchor: at } });
          void insertImages(view, saves);
          return true;
        },
      },
    },
  ),
];

/**
 * Whether a note can show the file: an image, a PDF, an audio or a video.
 * Some systems give a dropped file no type: its name decides then.
 */
function isShown(name: string, type = ""): boolean {
  return type.startsWith("image/") || opensInTab(name);
}

/**
 * The file paths written in `text`, one per line: "file://" addresses, and
 * bare absolute paths if they name an image. `only` tells whether the text
 * is nothing but such lines.
 */
function filePathsIn(text: string): { paths: string[]; only: boolean } {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
  const paths: string[] = [];
  for (const line of lines) {
    if (line.startsWith("file://")) {
      try {
        paths.push(decodeURIComponent(new URL(line).pathname));
      } catch {
        // Not an address after all: skip it.
      }
    } else if (/^(\/|[A-Za-z]:[\\/])/.test(line) && isShown(line)) {
      // A bare path, as some file managers give it.
      paths.push(line.replaceAll("\\", "/"));
    }
  }
  return { paths, only: lines.length > 0 && paths.length === lines.length };
}

/**
 * The files of a drop, in the two forms systems hand them over: as files
 * with their content, or as addresses in a list of links. `null` if the
 * page can see no files in the drop.
 */
function readDrop(
  data: DataTransfer | null,
): { files: File[]; paths: string[] } | null {
  if (data === null) return null;
  const files = [...data.files];
  const paths =
    files.length > 0
      ? []
      : filePathsIn(data.getData("text/uri-list") || data.getData("text/plain"))
          .paths;
  const carriesFiles = data.types.includes("Files") || paths.length > 0;
  return carriesFiles ? { files, paths } : null;
}

interface DroppedPaths {
  /** Where the dropped text now stands in the note. */
  from: number;
  to: number;
  text: string;
  paths: string[];
}

/**
 * Looks at what an update inserted: if it is nothing but file paths, that
 * is a file dragged from the file manager on a system whose WebView hides
 * the path from the page during the drop, then inserts it as text itself.
 */
function droppedPathsIn(update: ViewUpdate): DroppedPaths | null {
  let found: DroppedPaths | null = null;
  let insertions = 0;
  update.changes.iterChanges((_fromA, _toA, from, to, inserted) => {
    if (inserted.length === 0) return;
    insertions++;
    const text = inserted.toString();
    const { paths, only } = filePathsIn(text);
    if (only) found = { from, to, text, paths };
  });
  return insertions === 1 ? found : null;
}

/** Puts images in place of the paths the WebView inserted for a drop. */
async function replaceDroppedPaths(
  view: EditorView,
  dropped: DroppedPaths,
): Promise<void> {
  const host = view.state.facet(imageHost);
  // Only if the text is still there, untouched.
  if (
    host === null ||
    view.state.sliceDoc(dropped.from, dropped.to) !== dropped.text
  ) {
    return;
  }
  const images = dropped.paths.filter((path) => isShown(path));
  view.dispatch({
    changes: { from: dropped.from, to: dropped.to },
    selection: { anchor: dropped.from },
  });
  if (images.length === 0) {
    host.refuse(t("images.notShown"));
    return;
  }
  const saved = await insertImages(
    view,
    images.map((path) => () => host.importFile(path)),
  );
  // Nothing could be copied: better the path back than nothing at all.
  if (saved === 0) {
    const at = view.state.selection.main.head;
    view.dispatch({ changes: { from: at, insert: dropped.text } });
  }
}

/**
 * Saves the images one by one and writes a link to each at the cursor.
 * Resolves with the number of images that were saved.
 */
async function insertImages(
  view: EditorView,
  saves: (() => Promise<string>)[],
): Promise<number> {
  let saved = 0;
  for (const save of saves) {
    let text: string;
    try {
      text = await save();
    } catch {
      // The host has told the user; the next image may still work.
      continue;
    }
    saved++;
    // The cursor may have moved while the image was being saved.
    const at = view.state.selection.main.head;
    view.dispatch({
      changes: { from: at, insert: text },
      selection: { anchor: at + text.length },
      scrollIntoView: true,
    });
  }
  return saved;
}
