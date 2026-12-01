import { ContextMenu } from "@base-ui/react/context-menu";
import { Menu } from "@base-ui/react/menu";
import type { EditorView } from "@codemirror/view";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { useT, type MessageKey } from "../../i18n/i18n";
import { Tooltip } from "../../../ui/Tooltip";
import {
  FORMAT_BAR_SIZES,
  formatBarFramePreference,
  formatBarSizePreference,
  stepFormatBarSize,
  type FormatBarSize,
} from "./format-bar-size";
import { holdSelection } from "../held-selection";
import {
  clearFormatting,
  headingLevel,
  insertFootnote,
  insertLink,
  setHeading,
  toggleBold,
  toggleBulletList,
  toggleCodeBlock,
  toggleInlineCode,
  toggleItalic,
  toggleOrderedList,
  toggleQuote,
  toggleStrikethrough,
  toggleSubscript,
  toggleSuperscript,
  toggleTaskList,
  type FormatCommand,
} from "./formatting";

interface FormatButton {
  label: MessageKey;
  /** What a press does; `null` for the heading, which opens its menu. */
  command: FormatCommand | null;
  /** The shapes of its icon, drawn on 16 by 16. */
  icon: ReactNode;
}

/** The buttons, in groups: inline marks, blocks, and clearing them. */
const GROUPS: FormatButton[][] = [
  [
    {
      label: "format.bold",
      command: toggleBold,
      icon: (
        <path
          strokeWidth="1.6"
          d="M4.75 2.75h4a2.6 2.6 0 0 1 0 5.25h-4zM4.75 8h4.75a2.63 2.63 0 0 1 0 5.25H4.75z"
        />
      ),
    },
    {
      label: "format.italic",
      command: toggleItalic,
      icon: <path d="M10.5 2.75H6.75M9.25 13.25H5.5M9.25 2.75 6.75 13.25" />,
    },
    {
      label: "format.strikethrough",
      command: toggleStrikethrough,
      icon: (
        <path d="M2.75 8h10.5M11 4.75c-.4-1.2-1.55-2-3-2-1.75 0-3 .95-3 2.3 0 .8.4 1.4 1.2 1.85M5 11.1c.35 1.3 1.55 2.15 3.1 2.15 1.9 0 3.15-1 3.15-2.45 0-.5-.15-.95-.45-1.3" />
      ),
    },
    {
      label: "format.code",
      command: toggleInlineCode,
      icon: <path d="M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5" />,
    },
    {
      label: "format.subscript",
      command: toggleSubscript,
      // An x with a small 2 below at its right.
      icon: (
        <path d="M2.5 4l5.5 6.5M8 4 2.5 10.5M11 11.25c.15-.5.6-.85 1.2-.85.65 0 1.1.4 1.1.95 0 .9-2.3 1.35-2.3 2.4h2.4" />
      ),
    },
    {
      label: "format.superscript",
      command: toggleSuperscript,
      // An x with a small 2 above at its right.
      icon: (
        <path d="M2.5 5.5 8 12M8 5.5 2.5 12M11 3.25c.15-.5.6-.85 1.2-.85.65 0 1.1.4 1.1.95 0 .9-2.3 1.35-2.3 2.4h2.4" />
      ),
    },
    {
      label: "format.link",
      command: insertLink,
      icon: (
        <path d="M6.9 9.1a2.6 2.6 0 0 0 3.7 0l2.1-2.1A2.6 2.6 0 0 0 9 3.3l-.8.8M9.1 6.9a2.6 2.6 0 0 0-3.7 0L3.3 9A2.6 2.6 0 0 0 7 12.7l.8-.8" />
      ),
    },
    {
      label: "format.footnote",
      command: insertFootnote,
      // Lines of text with a small 1 above at the end of the first.
      icon: <path d="M2.5 5.5h7M2.5 9h11M2.5 12.5h11M12 2.5v4M11 3.25l1-.75" />,
    },
  ],
  [
    {
      label: "format.heading",
      command: null,
      icon: <path d="M3.5 3v10M11.5 3v10M3.5 8h8" />,
    },
    {
      label: "format.bulletList",
      command: toggleBulletList,
      icon: (
        <>
          <path d="M6.5 4h7M6.5 8h7M6.5 12h7" />
          <circle cx="3" cy="4" r=".5" fill="currentColor" />
          <circle cx="3" cy="8" r=".5" fill="currentColor" />
          <circle cx="3" cy="12" r=".5" fill="currentColor" />
        </>
      ),
    },
    {
      label: "format.orderedList",
      command: toggleOrderedList,
      icon: (
        <path d="M6.5 4h7M6.5 8h7M6.5 12h7M2.25 3.25l1-.5V6M2.25 9.4c.15-.4.5-.65.95-.65.55 0 .95.35.95.85 0 .85-1.9 1.3-1.9 2.4h1.9" />
      ),
    },
    {
      label: "format.taskList",
      command: toggleTaskList,
      icon: (
        <path d="M2.25 2.75h3.5v3.5h-3.5zM2.25 9.75h3.5v3.5h-3.5zM3.1 4.55l.65.65 1.2-1.3M8 4.5h5.5M8 11.5h5.5" />
      ),
    },
    {
      label: "format.quote",
      command: toggleQuote,
      icon: <path d="M3 3.25v9.5M6.5 5h7M6.5 8h7M6.5 11h4.5" />,
    },
    {
      label: "format.codeBlock",
      command: toggleCodeBlock,
      icon: (
        <path d="M2.75 2.75h10.5v10.5H2.75zM6.75 6.25 5 8l1.75 1.75M9.25 6.25 11 8l-1.75 1.75" />
      ),
    },
  ],
  [
    {
      label: "format.clear",
      command: clearFormatting,
      // A T with a stroke through it.
      icon: (
        <path d="M3 4.25V2.75h9.5v1.5M7.75 2.75 6.5 8.25M5 13.25h3.5M6 13.25l.6-2.6M10 10l4 4M14 10l-4 4" />
      ),
    },
  ],
];

/** The buttons, their icons and the lines between groups at each size. */
const SIZES: Record<
  FormatBarSize,
  { button: string; icon: string; separator: string }
> = {
  small: { button: "size-8", icon: "size-5", separator: "h-5" },
  medium: { button: "size-10", icon: "size-6", separator: "h-6" },
  large: { button: "size-12", icon: "size-7", separator: "h-7" },
};

const SIZE_LABELS: Record<FormatBarSize, MessageKey> = {
  small: "format.size.small",
  medium: "format.size.medium",
  large: "format.size.large",
};

const buttonClass =
  "flex shrink-0 items-center justify-center rounded-md text-muted transition-colors duration-100 outline-none hover:bg-accent/8 hover:text-fg data-popup-open:bg-accent/15 data-popup-open:text-fg";

const menuItem =
  "flex h-7 cursor-default items-center gap-2 rounded-sm px-2 whitespace-nowrap outline-none select-none data-highlighted:bg-raise";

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

  const icon = (button: FormatButton) => (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={size.icon}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {button.icon}
    </svg>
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
      <ContextMenu.Portal>
        <ContextMenu.Positioner className="z-50 outline-none">
          <ContextMenu.Popup
            finalFocus={() => view()?.contentDOM ?? false}
            className="min-w-48 rounded-md border border-line bg-bg p-1 text-ui text-fg shadow-dialog outline-none"
          >
            <div className="px-2 py-1 text-small text-muted">
              {t("format.size")}
            </div>
            <ContextMenu.RadioGroup
              value={formatBarSizePreference.get()}
              onValueChange={(next: FormatBarSize) =>
                formatBarSizePreference.set(next)
              }
            >
              {FORMAT_BAR_SIZES.map((value) => (
                <ContextMenu.RadioItem
                  key={value}
                  value={value}
                  className={menuItem}
                >
                  <span className="flex-1">{t(SIZE_LABELS[value])}</span>
                  <span className="flex size-4 shrink-0 items-center justify-center">
                    <ContextMenu.RadioItemIndicator>
                      <Check />
                    </ContextMenu.RadioItemIndicator>
                  </span>
                </ContextMenu.RadioItem>
              ))}
            </ContextMenu.RadioGroup>
            <ContextMenu.Separator className="mx-1 my-1 h-px bg-line" />
            <ContextMenu.CheckboxItem
              checked={frame}
              onCheckedChange={formatBarFramePreference.set}
              className={menuItem}
            >
              <span className="flex-1">{t("format.frame")}</span>
              <span className="flex size-4 shrink-0 items-center justify-center">
                <ContextMenu.CheckboxItemIndicator>
                  <Check />
                </ContextMenu.CheckboxItemIndicator>
              </span>
            </ContextMenu.CheckboxItem>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}

/** The levels the heading menu offers. */
const LEVELS = [1, 2, 3, 4, 5, 6];

/**
 * The heading button: a menu of the levels, the one of the line of the
 * cursor checked; that one picked again takes the heading off. While it
 * is open the note keeps its cursor in sight (`holdSelection`).
 */
function HeadingMenu({
  view,
  run,
  label,
  className,
  children,
}: {
  view: () => EditorView | null;
  run: (command: FormatCommand) => void;
  label: string;
  className: string;
  children: ReactNode;
}) {
  const t = useT();
  const [level, setLevel] = useState(0);
  return (
    <Menu.Root
      onOpenChange={(open) => {
        const editor = view();
        if (editor === null || !open) return;
        setLevel(headingLevel(editor.state));
        holdSelection(editor, editor.hasFocus);
      }}
    >
      <Tooltip label={label} side="top">
        <Menu.Trigger aria-label={label} className={className}>
          {children}
        </Menu.Trigger>
      </Tooltip>
      <Menu.Portal>
        <Menu.Positioner
          side="top"
          align="center"
          sideOffset={6}
          collisionPadding={8}
          className="z-50 outline-none"
        >
          <Menu.Popup
            // Back to the text, where the cursor is.
            finalFocus={() => view()?.contentDOM ?? false}
            className="min-w-48 rounded-md border border-line bg-bg p-1 text-ui text-fg shadow-dialog outline-none"
          >
            {LEVELS.map((value) => (
              <Menu.Item
                key={value}
                className={menuItem}
                onClick={() => run(setHeading(value === level ? 0 : value))}
              >
                <span className="w-6 shrink-0 font-mono text-small text-faint">
                  H{value}
                </span>
                <span className="flex-1">
                  {t("format.headingLevel", { level: value })}
                </span>
                <span className="flex size-4 shrink-0 items-center justify-center">
                  {value === level && <Check />}
                </span>
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

/** The tick of the item checked in a menu. */
function Check() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3.5 8.5l3 3 6-7" />
    </svg>
  );
}

/**
 * The icon of the button that shows and hides the bar: a keyboard, two
 * rows of keys over a space bar.
 */
export function FormatBarIcon({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="1.75" y="3.75" width="12.5" height="8.5" rx="1.5" />
      <path d="M4.25 6.5h.01M6.75 6.5h.01M9.25 6.5h.01M11.75 6.5h.01M5.5 8.5h.01M8 8.5h.01M10.5 8.5h.01M5.75 10.25h4.5" />
    </svg>
  );
}
