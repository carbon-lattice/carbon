import { Popover } from "@base-ui/react/popover";
import { useEffect, useState } from "react";
import { holdSelection } from "../editor/held-selection";
import { matchesShortcut } from "../shortcuts/shortcuts";
import { setEmojiPickerOpener } from "./open-emoji-picker";
import { rememberEmoji } from "./emoji-data";
import { EmojiPanel } from "./EmojiPanel";
import {
  anchorOf,
  boundaryOf,
  findTarget,
  insert,
  refocus,
  type Target,
} from "./emoji-target";

/*
 * An emoji picker of our own, in place of the one of GTK that WebKitGTK
 * opened on Ctrl+. (`useEmojiChooserGuard` keeps that one shut). Its
 * shortcut, Ctrl+. by default, or the context menu of the note open it at
 * the cursor of the note, or under the text field being typed in; the
 * emoji picked goes where the cursor was. A click or Enter puts it there
 * and shuts the panel; with Shift the panel stays, for more.
 */

/** The emoji picker: mount it once; its shortcut opens it. */
export function EmojiPicker() {
  const [open, setOpen] = useState<{
    target: Target;
    anchor: DOMRect;
    boundary: Element | undefined;
  } | null>(null);

  useEffect(() => {
    function show(target: Target) {
      // The note shows its cursor and selection while the panel has the
      // focus, where the emoji will go (`heldSelection`).
      if (target.kind === "editor") holdSelection(target.view, true);
      setOpen({
        target,
        anchor: anchorOf(target),
        boundary: boundaryOf(target),
      });
    }
    setEmojiPickerOpener((view) => show({ kind: "editor", view }));
    function onKeyDown(event: KeyboardEvent) {
      if (!matchesShortcut(event, "emoji.open")) return;
      const target = findTarget();
      if (target === null) return;
      event.preventDefault();
      event.stopPropagation();
      show(target);
    }
    // Capture: the shortcut is taken before the focused element sees it.
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      setEmojiPickerOpener(null);
    };
  }, []);

  function close() {
    if (open === null) return;
    setOpen(null);
    refocus(open.target);
  }

  /** Puts `emoji` in; `stay`, with Shift, keeps the panel open for more. */
  function pick(emoji: string, stay: boolean) {
    if (open === null) return;
    rememberEmoji(emoji);
    const target = insert(open.target, emoji, stay);
    if (stay) setOpen({ ...open, target });
    else setOpen(null);
  }

  const anchor = open?.anchor;
  return (
    <Popover.Root
      open={open !== null}
      onOpenChange={(next) => {
        if (!next) close();
      }}
    >
      <Popover.Portal>
        <Popover.Positioner
          anchor={
            anchor === undefined
              ? null
              : { getBoundingClientRect: () => anchor }
          }
          side="bottom"
          align="start"
          sideOffset={6}
          collisionPadding={8}
          collisionBoundary={open?.boundary ?? "clipping-ancestors"}
          // Above the dialogs: their fields take emoji too.
          className="z-60 outline-none"
        >
          <Popover.Popup
            finalFocus={false}
            className="origin-(--transform-origin) rounded-lg border border-line bg-bg text-ui text-fg shadow-dialog outline-none transition-[opacity,scale] duration-100 ease-out select-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none"
            // Escape shuts the panel, not what is under it as well.
            onKeyDown={(event) => {
              if (event.key === "Escape") event.stopPropagation();
            }}
          >
            {open !== null && <EmojiPanel onPick={pick} />}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** How many emoji a row of the grid holds. */
