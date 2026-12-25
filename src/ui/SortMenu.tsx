import { Menu } from "@base-ui/react/menu";
import { Fragment } from "react";
import { useT } from "../features/i18n/i18n";
import { toolButton } from "./button-styles";
import { Icon } from "./icons";
import { MenuPanel, MenuRadioItem, MenuRadioMark, MenuSeparator } from "./menu";
import type { SortOption } from "./sort-option";
import { Tooltip } from "./Tooltip";

const ARROW_UP = "M4.5 13.5v-11M2 5l2.5-2.5L7 5";
const ARROW_DOWN = "M4.5 2.5v11M2 11l2.5 2.5L7 11";

/** An arrow at the left, up for the first order of a pair, and the key. */
function SortIcon<T extends string>({
  option,
  className,
}: {
  option: SortOption<T>;
  className: string;
}) {
  return (
    <Icon className={className}>
      <path d={option.first ? ARROW_UP : ARROW_DOWN} />
      {option.by}
    </Icon>
  );
}

/**
 * A sort button for the row at the top of a view of the sidebar, with the
 * icon of the order picked (`value`), and a menu of the `options`: in
 * pairs, the two ways of one key, the pairs apart by lines. An order that
 * goes one way only stands alone.
 */
export function SortMenu<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: readonly SortOption<T>[];
  onChange: (value: T) => void;
}) {
  const t = useT();
  const current = options.find((option) => option.value === value);
  if (current === undefined) return null;
  return (
    <Menu.Root>
      <Tooltip label={t("tree.sort")}>
        <Menu.Trigger
          aria-label={`${t("tree.sort")}: ${t(current.label)}`}
          className={`${toolButton} data-popup-open:bg-selected data-popup-open:text-fg`}
        >
          <SortIcon option={current} className="size-4.5" />
        </Menu.Trigger>
      </Tooltip>
      <MenuPanel
        positioner={{
          side: "bottom",
          align: "end",
          sideOffset: 4,
          collisionPadding: 8,
        }}
        // Not back to the button: closed by Escape, base-ui would draw its
        // focus ring on it.
        popup={{ finalFocus: false }}
        className="w-max min-w-64"
      >
        <Menu.RadioGroup
          value={value}
          onValueChange={(next: T) => onChange(next)}
        >
          {options.map((option, index) => (
            <Fragment key={option.value}>
              {/* A line before each pair but the first. */}
              {index > 0 && option.first && <MenuSeparator />}
              <MenuRadioItem value={option.value}>
                <SortIcon
                  option={option}
                  className="size-4.5 shrink-0 text-muted"
                />
                <span className="flex-1">{t(option.label)}</span>
                <MenuRadioMark />
              </MenuRadioItem>
            </Fragment>
          ))}
        </Menu.RadioGroup>
      </MenuPanel>
    </Menu.Root>
  );
}
