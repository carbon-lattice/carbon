import { syntaxTree } from "@codemirror/language";
import type { ChangeSpec, EditorState } from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";

/**
 * A list with tasks in it, as the menu of the right button finds it at a
 * place: the whole list the place is in, the lists nested in it with it,
 * and no other list of the note.
 */
export interface TaskGroup {
  /** Where the list is. */
  from: number;
  to: number;
  /** Its tasks ticked, and not. */
  done: number;
  open: number;
}

const LIST = /^(BulletList|OrderedList)$/;

/**
 * The list at `pos` with its tasks, the outermost list around it, so a
 * nested list counts as part of the one it is in; `null` if `pos` is in
 * no list, or the list has no tasks.
 */
export function taskGroupAt(state: EditorState, pos: number): TaskGroup | null {
  const tree = syntaxTree(state);
  let list: SyntaxNode | null = null;
  for (const side of [1, -1] as const) {
    for (
      let node: SyntaxNode | null = tree.resolveInner(pos, side);
      node !== null;
      node = node.parent
    ) {
      if (LIST.test(node.name)) list = node;
    }
    if (list !== null) break;
  }
  if (list === null) return null;
  const { from, to } = list;
  let done = 0;
  let open = 0;
  for (const marker of taskMarkers(state, from, to)) {
    if (marker.checked) done += 1;
    else open += 1;
  }
  return done + open === 0 ? null : { from, to, done, open };
}

/**
 * The changes that tick every task between `from` and `to`, or untick
 * every one: only the markers that are not so already change. A ticked
 * task written "[X]" stays as it is when ticked.
 */
export function markTasks(
  state: EditorState,
  from: number,
  to: number,
  done: boolean,
): ChangeSpec[] {
  return taskMarkers(state, from, to)
    .filter((marker) => marker.checked !== done)
    .map(({ from: at, to: end }) => ({
      from: at,
      to: end,
      insert: done ? "[x]" : "[ ]",
    }));
}

/** The task markers between `from` and `to`, "[ ]" unticked. */
function taskMarkers(
  state: EditorState,
  from: number,
  to: number,
): { from: number; to: number; checked: boolean }[] {
  const markers: { from: number; to: number; checked: boolean }[] = [];
  syntaxTree(state).iterate({
    from,
    to,
    enter(node) {
      if (node.name !== "TaskMarker") return;
      if (node.from < from || node.to > to) return;
      const checked = state.sliceDoc(node.from, node.to) !== "[ ]";
      markers.push({ from: node.from, to: node.to, checked });
    },
  });
  return markers;
}
