import { ContextMenu } from "@base-ui/react/context-menu";
import type { EditorView } from "@codemirror/view";
import { Fragment, useEffect, useRef } from "react";
import { useT } from "../../i18n/i18n";
import { Tooltip } from "../../../ui/Tooltip";
import {
  formatBarFramePreference,
  formatBarSizePreference,
  stepFormatBarSize,
} from "./format-bar-size";
import { type FormatCommand } from "./formatting";
import { GROUPS, SIZES, type FormatButton } from "./format-buttons";
import { FormatBarMenu } from "./FormatBarMenu";
import { HeadingMenu } from "./HeadingMenu";

const buttonClass =
  "flex shrink-0 items-center justify-center rounded-md text-muted transition-colors duration-100 outline-none hover:bg-accent/8 hover:text-fg data-popup-open:bg-accent/15 data-popup-open:text-fg";

/** How far the wheel turns, in pixels, for one size of the bar. */
const WHEEL_STEP = 50;

/**
 * The formatting bar, floating over the bottom of a note: bold, italic and
 * the other marks, small text below and above the line, a link, headings
 * of a level picked from a menu, lists, quotes and code blocks, on the
 * selection or at the cursor. A press keeps the focus in the text, so the
 * cursor stays where it was and typing goes on. Its frame is in the accent,
 * 2 pixels as the one of a selected table, so it stands out from the note
 * (its menu turns it off); its size is picked in its menu, or with
 * Ctrl and the wheel over it.
 */
export function FormatBar({ view }: { view: () => EditorView | null }) {
  const t = useT();
  const size = SIZES[formatBarSizePreference.use()];
  const frame = formatBarFramePreference.use();
  const bar = useRef<HTMLDivElement>(null);

  function run(command: FormatCommand) {
    const editor = view();
    if (editor === null) return;
    const spec = command(editor.state);
    if (spec !== null) editor.dispatch(spec);
    editor.focus();
  }

  // Ctrl and the wheel over the bar change its size, not the text of the
  // note: a listener of its own, which may keep the wheel from the page.
  useEffect(() => {
    const element = bar.current;
    if (element === null) return;
    let turned = 0;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      event.stopPropagation();
      turned += event.deltaY;
      if (Math.abs(turned) < WHEEL_STEP) return;
      // Away from the user, up, makes it larger.
      stepFormatBarSize(turned < 0 ? 1 : -1);
      turned = 0;
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, []);

  const icon = ({ icon: ButtonIcon }: FormatButton) => (
    <ButtonIcon className={size.icon} />
  );

  // Centered by its margins, not by a transform: a shift of half its width
  // can land between pixels, and WebKitGTK then draws the icons blurred.
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger
        ref={bar}
        className={`absolute inset-x-3 bottom-3 z-10 mx-auto flex w-fit max-w-full items-center gap-0.5 overflow-x-auto rounded-lg bg-bg p-1 shadow-dialog ${
          // A line of 1 pixel either way, so the bar keeps its size; the
          // frame adds one more inside it.
          frame
            ? "border border-accent ring-1 ring-accent ring-inset"
            : "border border-line"
        }`}
      >
        {GROUPS.map((group, index) => (
          <Fragment key={index}>
            {index > 0 && (
              <span
                aria-hidden="true"
                className={`mx-1 w-px shrink-0 bg-line ${size.separator}`}
              />
            )}
            {group.map((button) =>
              button.command === null ? (
                <HeadingMenu
                  key={button.label}
                  view={view}
                  run={run}
                  label={t(button.label)}
                  className={`${buttonClass} ${size.button}`}
                >
                  {icon(button)}
                </HeadingMenu>
              ) : (
                <Tooltip key={button.label} label={t(button.label)} side="top">
                  <button
                    type="button"
                    aria-label={t(button.label)}
                    className={`${buttonClass} ${size.button}`}
                    // The text keeps the focus and its selection.
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => run(button.command!)}
                  >
                    {icon(button)}
                  </button>
                </Tooltip>
              ),
            )}
          </Fragment>
        ))}
      </ContextMenu.Trigger>
      <FormatBarMenu view={view} />
    </ContextMenu.Root>
  );
}
