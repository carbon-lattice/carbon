import { Menu } from "@base-ui/react/menu";
import type { EditorView } from "@codemirror/view";
import { useState, type ReactNode } from "react";
import { useT } from "../../i18n/i18n";
import { Tooltip } from "../../../ui/Tooltip";
import { holdSelection } from "../held-selection";
import { headingLevel, setHeading } from "./block-format";
import { type FormatCommand } from "./formatting";
import { MenuItem, MenuMark, MenuPanel } from "../../../ui/menu";

/** The levels the heading menu offers. */
const LEVELS = [1, 2, 3, 4, 5, 6];

/**
 * The heading button: a menu of the levels, the one of the line of the
 * cursor checked; that one picked again takes the heading off. While it
 * is open the note keeps its cursor in sight (`holdSelection`).
 */
export function HeadingMenu({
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
      <MenuPanel
        positioner={{
          side: "top",
          align: "center",
          sideOffset: 6,
          collisionPadding: 8,
        }}
        // Back to the text, where the cursor is.
        popup={{ finalFocus: () => view()?.contentDOM ?? false }}
        className="min-w-48"
      >
        {LEVELS.map((value) => (
          <MenuItem
            key={value}
            onClick={() => run(setHeading(value === level ? 0 : value))}
          >
            <span className="w-6 shrink-0 font-mono text-small text-faint">
              H{value}
            </span>
            <span className="flex-1">
              {t("format.headingLevel", { level: value })}
            </span>
            <MenuMark checked={value === level} />
          </MenuItem>
        ))}
      </MenuPanel>
    </Menu.Root>
  );
}
