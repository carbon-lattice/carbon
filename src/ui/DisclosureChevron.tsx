import { cx } from "./cx";
import { ChevronRightIcon } from "./icons";

/**
 * The arrow before a row that opens and closes, as a folder of the tree
 * or a tag with tags under it: to the right while shut, down while open.
 * `hidden` keeps its room, so rows without one line up.
 */
export function DisclosureChevron({
  open = false,
  hidden = false,
}: {
  open?: boolean;
  hidden?: boolean;
}) {
  return (
    <ChevronRightIcon
      strokeWidth={1.5}
      className={cx(
        "size-3.5 shrink-0 text-faint transition-transform duration-150 motion-reduce:transition-none",
        hidden && "invisible",
        open && "rotate-90",
      )}
    />
  );
}
