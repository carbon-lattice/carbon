import type { NotePath, TagNode } from "@carbon-lattice/core";
import { useEffect, useMemo, useRef } from "react";
import { NameInput } from "../file-tree/NameInput";
import { useT } from "../i18n/i18n";
import type { TagsView } from "./use-tags";
import { Tooltip } from "../../ui/Tooltip";
import { sortTags, tagSortPreference } from "./tag-sort";
import { DisclosureChevron } from "../../ui/DisclosureChevron";
import { ErrorBanner } from "../../ui/ErrorBanner";
import { RenameContextMenu } from "../facets/RenameContextMenu";
import { FacetNotes } from "../facets/FacetNotes";

interface TagsPanelProps {
  tags: TagsView;
  /** Opens a note, in a new tab if `newTab`. */
  onOpen: (path: NotePath, newTab: boolean) => void;
}

/** Pixels a nested tag is moved in by, as in the file tree. */
const INDENT = 14;

/**
 * The tags of the vault as a tree, each with the number of its notes, in
 * the order picked (`tagSortPreference`). A
 * click on a tag lists its notes below the tree, those of the tags nested
 * in it too; a click on the arrow shows or hides the nested tags. The
 * right button, or F2, renames a tag in every note.
 */
export function TagsPanel({ tags, onOpen }: TagsPanelProps) {
  const t = useT();
  const { tree } = tags;
  const sort = tagSortPreference.use();
  const sorted = useMemo(
    () => (tree.status === "ready" ? sortTags(tree.tags, sort) : []),
    [tree, sort],
  );
  if (tree.status === "loading") return null;
  if (tree.status === "error") {
    return (
      <p className="px-3 py-2 text-small text-danger">
        {t("tags.failed", { reason: tree.message })}
      </p>
    );
  }

  return (
    <div className="flex h-full flex-col">
      {tags.renameError !== null && (
        <ErrorBanner
          message={tags.renameError}
          onDismiss={tags.dismissRenameError}
        />
      )}
      <RenameContextMenu
        label={t("tags.rename")}
        onRename={tags.startRename}
        className="min-h-0 flex-1 overflow-auto py-1"
      >
        {tree.partial && (
          <p role="status" className="px-3 pb-1 text-small text-faint">
            {t("tags.partial")}
          </p>
        )}
        {sorted.length === 0 ? (
          <p className="px-3 py-1 text-small text-faint">{t("tags.empty")}</p>
        ) : (
          <ul role="tree" aria-label={t("shell.tags")}>
            {sorted.map((node) => (
              <TagRow
                key={node.tag.toLowerCase()}
                node={node}
                depth={0}
                tags={tags}
              />
            ))}
          </ul>
        )}
      </RenameContextMenu>
      {tags.selected !== null && (
        <FacetNotes
          title={t("tags.notesOf", { tag: tags.selected })}
          titleTooltip={`#${tags.selected}`}
          notes={
            tags.notes.status === "ready"
              ? {
                  status: "ready",
                  notes: tags.notes.notes.map((path) => ({ path })),
                }
              : tags.notes
          }
          failedText={(reason) => t("tags.failed", { reason })}
          emptyText={t("tags.noNotes")}
          onClose={() => tags.select(null)}
          onOpen={onOpen}
        />
      )}
    </div>
  );
}

function TagRow({
  node,
  depth,
  tags,
}: {
  node: TagNode;
  depth: number;
  tags: TagsView;
}) {
  const t = useT();
  const nested = node.children.length > 0;
  const open = nested && tags.isExpanded(node.tag);
  const selected = tags.selected?.toLowerCase() === node.tag.toLowerCase();
  const renaming = tags.renaming === node.tag;
  const name = useRef<HTMLButtonElement>(null);
  const { focusTag, focused } = tags;
  const takesFocus =
    !renaming && focusTag?.toLowerCase() === node.tag.toLowerCase();
  useEffect(() => {
    if (!takesFocus || name.current === null) return;
    name.current.focus();
    focused();
  }, [takesFocus, focused]);
  return (
    <li
      data-key={node.tag}
      role="treeitem"
      aria-level={depth + 1}
      aria-selected={selected}
      aria-expanded={nested ? open : undefined}
    >
      <div
        // The focus shows on the whole row, as the selection in the file tree.
        className={`flex h-6 items-center gap-1 pr-3 has-focus-ring:outline-1 has-focus-ring:-outline-offset-1 has-focus-ring:outline-line-strong ${
          selected ? "bg-selected text-fg" : "text-muted hover:bg-raise"
        }`}
        style={{ paddingLeft: depth * INDENT + 6 }}
      >
        <button
          type="button"
          tabIndex={nested ? 0 : -1}
          aria-label={t("tags.toggle", { tag: node.tag })}
          className={`flex size-4 shrink-0 items-center justify-center rounded-sm outline-none hover:bg-selected ${
            nested ? "" : "invisible"
          }`}
          onClick={() => tags.toggle(node.tag)}
        >
          <DisclosureChevron open={open} />
        </button>
        {renaming ? (
          // The whole tag: renaming can move it under another one too.
          <NameInput
            label={t("tags.newName", { tag: node.tag })}
            initial={node.tag}
            onCommit={(text) => tags.commitRename(node.tag, text)}
            onCancel={tags.cancelRename}
          />
        ) : (
          <Tooltip label={`#${node.tag}`}>
            <button
              ref={name}
              type="button"
              className="flex min-w-0 flex-1 items-center gap-2 text-left outline-none hover:text-fg"
              onClick={() => tags.select(selected ? null : node.tag)}
              onKeyDown={(event) => {
                if (event.key === "F2") {
                  event.preventDefault();
                  tags.startRename(node.tag);
                }
              }}
            >
              <span className="truncate">{node.name}</span>
              <span className="ml-auto shrink-0 text-small text-faint tabular-nums">
                {node.count}
              </span>
            </button>
          </Tooltip>
        )}
      </div>
      {open && (
        <ul role="group">
          {node.children.map((child) => (
            <TagRow
              // By the tag as the index matches it: a new spelling from
              // the index keeps the row, and the focus in it.
              key={child.tag.toLowerCase()}
              node={child}
              depth={depth + 1}
              tags={tags}
            />
          ))}
        </ul>
      )}
    </li>
  );
}
