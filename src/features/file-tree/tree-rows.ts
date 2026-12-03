/*
 * The rows of a file tree as it is shown, worked out from the listing:
 * plain functions, kept apart from the hook that holds its state.
 */
import { DRAFTS_FOLDER, type TreeNode } from "@carbon-lattice/core";
import { parentOf } from "../../lib/paths";

/**
 * What a tree shows: the vault without its hidden folders, or the drafts
 * (ADR-031), which are a tree of their own with `DRAFTS_FOLDER` as root.
 */
export type TreeScope = "vault" | "drafts";

/** The folder at the root of a tree of `scope`; "" is the vault root. */
export function scopeRoot(scope: TreeScope): string {
  return scope === "drafts" ? DRAFTS_FOLDER : "";
}

/** Whether `path` belongs in a tree of `scope`. */
export function inScope(path: string, scope: TreeScope): boolean {
  return scope === "drafts"
    ? path.startsWith(`${DRAFTS_FOLDER}/`)
    : !path.startsWith(".");
}

/** What is being typed into the tree: a new name, or a name for a new item. */
export type TreeEdit =
  | { kind: "rename"; path: string }
  | { kind: "new"; what: "note" | "folder"; parent: string };

/** One line of the tree as it is shown: folders that are closed hide theirs. */
export type TreeRow =
  | { kind: "node"; node: TreeNode; depth: number }
  /** The line where the name of a new note or folder is typed. */
  | { kind: "new"; what: "note" | "folder"; depth: number };

/** The visible lines of the tree, top to bottom. */
export function flatten(
  tree: readonly TreeNode[],
  expanded: ReadonlySet<string>,
  edit: TreeEdit | null,
  root: string,
): TreeRow[] {
  const rows: TreeRow[] = [];
  const add = (nodes: readonly TreeNode[], folder: string, depth: number) => {
    if (edit?.kind === "new" && edit.parent === folder) {
      rows.push({ kind: "new", what: edit.what, depth });
    }
    for (const node of nodes) {
      rows.push({ kind: "node", node, depth });
      if (node.kind === "folder" && expanded.has(node.path)) {
        add(node.children, node.path, depth + 1);
      }
    }
  };
  add(tree, root, 0);
  return rows;
}

/** The paths of every folder in `tree`, at any depth. */
export function foldersOf(tree: readonly TreeNode[]): string[] {
  const paths: string[] = [];
  const add = (nodes: readonly TreeNode[]) => {
    for (const node of nodes) {
      if (node.kind !== "folder") continue;
      paths.push(node.path);
      add(node.children);
    }
  };
  add(tree);
  return paths;
}

/** `expanded` plus every folder above `path`, below the tree's `root`. */
export function withParents(
  expanded: ReadonlySet<string>,
  path: string,
  root: string,
): ReadonlySet<string> {
  const next = new Set(expanded);
  for (let p = parentOf(path); p !== root && p !== ""; p = parentOf(p)) {
    next.add(p);
  }
  return next.size === expanded.size ? expanded : next;
}

/**
 * The name of `node`, or, if it is taken (`taken` holds lower-case names),
 * the first free one with a number before the ending: "Note 1.md",
 * "Photo 2.png", "Folder 1".
 */
export function freeName(node: TreeNode, taken: ReadonlySet<string>): string {
  if (!taken.has(node.name.toLowerCase())) return node.name;
  const ending =
    node.kind === "folder" ? "" : (/(?<=.)\.[^.]+$/.exec(node.name)?.[0] ?? "");
  const base = node.name.slice(0, node.name.length - ending.length);
  for (let n = 1; ; n++) {
    const name = `${base} ${n}${ending}`;
    if (!taken.has(name.toLowerCase())) return name;
  }
}

/** A note is a `.md` file, so the user does not have to type the ending. */
export function withMd(name: string): string {
  return /\.md$/i.test(name) ? name : `${name}.md`;
}

/** How a tree entry is shown: a note without its `.md`. */
export function labelOf(node: TreeNode): string {
  return node.kind === "note" ? node.name.replace(/\.md$/i, "") : node.name;
}
