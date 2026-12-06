import { Menu } from "@base-ui/react/menu";
import type { ComponentProps, ReactNode } from "react";
import { cx } from "../cx";
import { CheckIcon, ChevronRightIcon, type IconComponent } from "../icons";
import { MenuItemBody } from "./MenuItemBody";
import { useSpecialItems } from "./special-context";
import {
  menuItem,
  menuSpecialItem,
  menuLabel,
  menuPopup,
  menuPositioner,
  menuSeparator,
} from "./menu-styles";

/*
 * The parts of a menu in the look of the app. base-ui shares them between
 * `Menu` and `ContextMenu` (`ContextMenu.Item` is `Menu.Item`), so they go
 * in either: the root, the trigger and the positioner come from base-ui,
 * the rest from here.
 */

/** The classes of an item: tinted gold among `SpecialItems`. */
function useItemClass(className: string | undefined): string {
  return cx(useSpecialItems() ? menuSpecialItem : menuItem, className);
}

type WithClass<T> = Omit<T, "className"> & { className?: string };

/** The box of a menu, inside its positioner. */
export function MenuPopup({
  className,
  ...props
}: WithClass<ComponentProps<typeof Menu.Popup>>) {
  return <Menu.Popup className={cx(menuPopup, className)} {...props} />;
}

/**
 * The portal, the positioner and the box of a menu, in one:
 * `<MenuPanel>items</MenuPanel>`. The props of the positioner (`side`,
 * `align`...) go in `positioner`, those of the box in `popup`.
 */
export function MenuPanel({
  positioner,
  popup,
  className,
  children,
}: {
  positioner?: WithClass<ComponentProps<typeof Menu.Positioner>>;
  popup?: Omit<ComponentProps<typeof Menu.Popup>, "className" | "children">;
  className?: string;
  children: ReactNode;
}) {
  const { className: at, ...place } = positioner ?? {};
  return (
    <Menu.Portal>
      <Menu.Positioner className={cx(menuPositioner, at)} {...place}>
        <MenuPopup className={className} {...popup}>
          {children}
        </MenuPopup>
      </Menu.Positioner>
    </Menu.Portal>
  );
}

/**
 * An item that opens a submenu at its side: its icon and label, an arrow,
 * and the items of the submenu as `children`.
 */
export function MenuSubmenu({
  icon,
  label,
  className,
  children,
}: {
  icon?: IconComponent;
  label: ReactNode;
  /** The classes of the box of the submenu, as a narrower width. */
  className?: string;
  children: ReactNode;
}) {
  return (
    <Menu.SubmenuRoot>
      <MenuSubmenuTrigger className="data-popup-open:bg-raise">
        <MenuItemBody icon={icon}>{label}</MenuItemBody>
      </MenuSubmenuTrigger>
      <MenuPanel
        positioner={{ sideOffset: -4, collisionPadding: 8 }}
        className={className}
      >
        {children}
      </MenuPanel>
    </Menu.SubmenuRoot>
  );
}

/**
 * The choices of a submenu or a menu, each with a tick on the chosen one:
 * `options` as `[value, label]`.
 */
export function MenuRadioGroup<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: readonly (readonly [value: T, label: ReactNode])[];
  onChange: (value: T) => void;
}) {
  return (
    <Menu.RadioGroup value={value} onValueChange={(next: T) => onChange(next)}>
      {options.map(([option, label]) => (
        <MenuRadioItem key={option} value={option}>
          <span className="min-w-0 flex-1 truncate">{label}</span>
          <MenuRadioMark />
        </MenuRadioItem>
      ))}
    </Menu.RadioGroup>
  );
}

/**
 * An item that is on or off, with its icon and label and a tick at its
 * right while it is on.
 */
export function MenuToggle({
  icon,
  checked,
  disabled,
  onChange,
  children,
}: {
  icon?: IconComponent;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    <MenuCheckboxItem
      checked={checked}
      disabled={disabled}
      onCheckedChange={onChange}
    >
      <MenuItemBody icon={icon}>{children}</MenuItemBody>
      <MenuCheckboxMark />
    </MenuCheckboxItem>
  );
}

/** An item that does something when chosen. */
export function MenuItem({
  className,
  ...props
}: WithClass<ComponentProps<typeof Menu.Item>>) {
  return <Menu.Item className={useItemClass(className)} {...props} />;
}

/** An item that is on or off; put a `MenuCheckboxMark` in it. */
export function MenuCheckboxItem({
  className,
  ...props
}: WithClass<ComponentProps<typeof Menu.CheckboxItem>>) {
  return <Menu.CheckboxItem className={useItemClass(className)} {...props} />;
}

/** One choice of a `Menu.RadioGroup`; put a `MenuRadioMark` in it. */
export function MenuRadioItem({
  className,
  ...props
}: WithClass<ComponentProps<typeof Menu.RadioItem>>) {
  return <Menu.RadioItem className={useItemClass(className)} {...props} />;
}

/** The item that opens a submenu, with an arrow at its right. */
export function MenuSubmenuTrigger({
  className,
  children,
  ...props
}: WithClass<ComponentProps<typeof Menu.SubmenuTrigger>>) {
  return (
    <Menu.SubmenuTrigger className={useItemClass(className)} {...props}>
      {children}
      <MenuSubmenuArrow />
    </Menu.SubmenuTrigger>
  );
}

/** The arrow at the right of an item that opens a submenu. */
export function MenuSubmenuArrow() {
  return <ChevronRightIcon className="size-4 shrink-0 opacity-60" />;
}

/** The line between groups of items. */
export function MenuSeparator() {
  return <Menu.Separator className={menuSeparator} />;
}

/** A small heading over a group of items. */
export function MenuLabel({ children }: { children: ReactNode }) {
  return <div className={menuLabel}>{children}</div>;
}

/**
 * The room of a check in an item, as wide whether checked or not, so the
 * items line up.
 */
function MarkSlot({ children }: { children?: ReactNode }) {
  return (
    <span className="flex size-4 shrink-0 items-center justify-center">
      {children}
    </span>
  );
}

/** The tick of a `MenuCheckboxItem`, shown while it is on. */
export function MenuCheckboxMark() {
  return (
    <MarkSlot>
      <Menu.CheckboxItemIndicator render={<CheckIcon />} />
    </MarkSlot>
  );
}

/** The tick of a `MenuRadioItem`, shown on the chosen one. */
export function MenuRadioMark() {
  return (
    <MarkSlot>
      <Menu.RadioItemIndicator render={<CheckIcon />} />
    </MarkSlot>
  );
}

/** A tick drawn by hand, for an item that is chosen without base-ui's state. */
export function MenuMark({ checked }: { checked: boolean }) {
  return <MarkSlot>{checked && <CheckIcon />}</MarkSlot>;
}
