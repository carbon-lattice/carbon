import { useEffect, useRef, type RefObject } from "react";

/**
 * What a press outside the tree leaves the selection on: the buttons
 * above it (marked `data-tree-tools`), which act next to the selection,
 * and the menus and dialogs it opens, which act on it.
 */
const KEEPS_SELECTION =
  "[data-tree-tools], [role='menu'], [role='dialog'], [role='alertdialog']";

/**
 * Lets the selection of the tree go, the open note staying marked, on a
 * press outside `area`, the tree with the empty space below its rows,
 * while there is one (`selected`).
 */
export function useDeselectOutside(
  area: RefObject<HTMLElement | null>,
  selected: boolean,
  deselect: () => void,
): void {
  // The latest, so the listener stays the same while the tree changes.
  const latest = useRef(deselect);
  useEffect(() => {
    latest.current = deselect;
  });
  useEffect(() => {
    if (!selected) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (area.current?.contains(target) ?? true) return;
      if (target.closest(KEEPS_SELECTION) !== null) return;
      latest.current();
    };
    // Capture: a press that something stops on its way still counts.
    document.addEventListener("pointerdown", onPointerDown, true);
    return () =>
      document.removeEventListener("pointerdown", onPointerDown, true);
  }, [area, selected]);
}
