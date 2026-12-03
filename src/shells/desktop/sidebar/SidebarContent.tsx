import type { Vault } from "@carbon-lattice/core";
import { Fragment, useCallback } from "react";
import { FileTree } from "../../../features/file-tree/FileTree";
import { TreeSortMenu } from "../../../features/file-tree/TreeSortMenu";
import { BookmarkSortMenu } from "../../../features/bookmarks/BookmarkSortMenu";
import { TagSortMenu } from "../../../features/tags/TagSortMenu";
import { TrashSortMenu } from "../../../features/trash/TrashSortMenu";
import { TreeFoldButton } from "../../../features/file-tree/TreeFoldButton";
import { TreeNewButtons } from "../../../features/file-tree/TreeNewButtons";
import type { TreeScope } from "../../../features/file-tree/tree-rows";
import { TagsPanel } from "../../../features/tags/TagsPanel";
import { PropertiesPanel } from "../../../features/properties/PropertiesPanel";
import { PropertySortMenu } from "../../../features/properties/PropertySortMenu";
import { useProperties } from "../../../features/properties/use-properties";
import { TrashPanel } from "../../../features/trash/TrashPanel";
import { TabsPanel } from "../../../features/workspace/TabsPanel";
import { BookmarksPanel } from "../../../features/bookmarks/BookmarksPanel";
import {
  useBookmarkCommand,
  useBookmarks,
} from "../../../features/bookmarks/use-bookmarks";
import { useTrash } from "../../../features/trash/use-trash";
import { useTags } from "../../../features/tags/use-tags";
import { useT } from "../../../features/i18n/i18n";
import { useWorkspace } from "../../../features/workspace/workspace";
import { type SidebarViewState } from "./use-sidebar-view";
import { SidebarToolRow } from "./SidebarToolRow";
import { VaultStatus } from "./VaultStatus";

/**
 * The views of the sidebar, one at a time: the tabs, the files, the
 * bookmarks, the tags, the properties, the drafts and the trash. Each is shown by its button of the
 * toolbar or from the palette. They stay
 * mounted: switching keeps the open folders and the open tags. Search is
 * a dialog of its own (`SearchHost`).
 */
export function SidebarContent({
  vault,
  view: { view, show },
  reveal,
  showInFileManager,
}: {
  vault: Vault;
  view: SidebarViewState;
  /** Opens the sidebar if it is shut. */
  reveal: () => void;
  showInFileManager?: (path: string) => Promise<void>;
}) {
  const t = useT();
  const tags = useTags(vault, view === "tags");
  const properties = useProperties(vault, view === "properties");
  const trash = useTrash(vault, view === "trash");
  const bookmarks = useBookmarks(vault);
  useBookmarkCommand(bookmarks);
  const { open, path: activePath } = useWorkspace();
  // For what the file tree starts from elsewhere, such as "New note" from
  // the palette: its name field must be where it can be typed in.
  const showFiles = useCallback(() => {
    reveal();
    show("files");
  }, [reveal, show]);
  const showDrafts = useCallback(() => {
    reveal();
    show("drafts");
  }, [reveal, show]);
  return (
    <div className="flex h-full flex-col">
      {/* The two trees, with the same buttons. */}
      {view === "files" && <SidebarToolRow groups={treeTools("vault")} />}
      {view === "drafts" && <SidebarToolRow groups={treeTools("drafts")} />}
      {/* The lists, each with its own orders. */}
      {view === "bookmarks" && (
        <SidebarToolRow groups={[<BookmarkSortMenu key="sort" />]} />
      )}
      {view === "tags" && (
        <SidebarToolRow groups={[<TagSortMenu key="sort" />]} />
      )}
      {view === "properties" && (
        <SidebarToolRow groups={[<PropertySortMenu key="sort" />]} />
      )}
      {view === "trash" && (
        <SidebarToolRow groups={[<TrashSortMenu key="sort" />]} />
      )}
      <div
        role="region"
        aria-label={t("shell.tabs")}
        className={view === "tabs" ? "min-h-0 flex-1" : "hidden"}
      >
        <TabsPanel />
      </div>
      <div
        role="region"
        aria-label={t("shell.files")}
        className={view === "files" ? "min-h-0 flex-1" : "hidden"}
      >
        <FileTree
          vault={vault}
          bookmarks={bookmarks}
          onReveal={showFiles}
          showInFileManager={showInFileManager}
        />
      </div>
      <div
        role="region"
        aria-label={t("shell.bookmarks")}
        className={view === "bookmarks" ? "min-h-0 flex-1" : "hidden"}
      >
        <BookmarksPanel
          vault={vault}
          bookmarks={bookmarks}
          activePath={activePath}
          onOpen={(path, newTab) =>
            open(path, { target: newTab ? "newTab" : "here" })
          }
        />
      </div>
      <div
        role="region"
        aria-label={t("shell.tags")}
        className={view === "tags" ? "min-h-0 flex-1" : "hidden"}
      >
        <TagsPanel
          tags={tags}
          onOpen={(path, newTab) =>
            open(path, { target: newTab ? "newTab" : "here" })
          }
        />
      </div>
      <div
        role="region"
        aria-label={t("shell.properties")}
        className={view === "properties" ? "min-h-0 flex-1" : "hidden"}
      >
        <PropertiesPanel
          properties={properties}
          onOpen={(path, newTab) =>
            open(path, { target: newTab ? "newTab" : "here" })
          }
        />
      </div>
      <div
        role="region"
        aria-label={t("shell.drafts")}
        className={view === "drafts" ? "min-h-0 flex-1" : "hidden"}
      >
        <FileTree
          vault={vault}
          scope="drafts"
          bookmarks={bookmarks}
          onReveal={showDrafts}
          showInFileManager={showInFileManager}
        />
      </div>
      <div
        role="region"
        aria-label={t("shell.trash")}
        className={view === "trash" ? "min-h-0 flex-1" : "hidden"}
      >
        <TrashPanel vault={vault} trash={trash} />
      </div>
      <VaultStatus vault={vault} />
    </div>
  );
}

/**
 * The groups of buttons above a tree of `scope`: to make a note or a
 * folder, and to sort it and open or close all its folders. The files and
 * the drafts are trees, with the same buttons.
 */
function treeTools(scope: TreeScope) {
  return [
    <TreeNewButtons key="new" scope={scope} />,
    <Fragment key="order">
      <TreeSortMenu />
      <TreeFoldButton scope={scope} />
    </Fragment>,
  ];
}
