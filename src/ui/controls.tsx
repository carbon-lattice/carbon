import { Autocomplete } from "@base-ui/react/autocomplete";
import { Select } from "@base-ui/react/select";
import { Switch } from "@base-ui/react/switch";
import { useState } from "react";
import { selectTrigger, textField } from "./control-styles";
import { ChevronUpDownIcon, SelectCheckIcon } from "./icons";

/*
 * The controls of settings, shared by the settings dialog and the panels
 * that set something, such as the one of the graph: built on Base UI, in
 * the look of the app (ADR-024).
 */

/** A choice of a few values, in a list that opens from a button. */
export function SettingSelect<T extends string | number>({
  label,
  value,
  items,
  onChange,
}: {
  label: string;
  value: T;
  items: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <Select.Root
      items={items}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onChange(next);
      }}
    >
      <Select.Trigger aria-label={label} className={selectTrigger}>
        <Select.Value />
        <Select.Icon className="text-faint">
          <ChevronUpDownIcon />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        {/* Above the dialog the list opens from. */}
        <Select.Positioner className="z-60 outline-none" sideOffset={4}>
          <Select.Popup className="min-w-(--anchor-width) rounded-md border border-line bg-bg p-1 text-ui text-fg shadow-dialog outline-none">
            <Select.List className="max-h-(--available-height) overflow-y-auto">
              {items.map((item) => (
                <Select.Item
                  key={item.value}
                  value={item.value}
                  className="grid cursor-default grid-cols-[14px_1fr] items-center gap-2 rounded-sm py-1 pr-3 pl-2 outline-none select-none data-highlighted:bg-raise"
                >
                  <Select.ItemIndicator className="col-start-1">
                    <SelectCheckIcon />
                  </Select.ItemIndicator>
                  <Select.ItemText className="col-start-2">
                    {item.label}
                  </Select.ItemText>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}

/** A setting that is on or off. */
export function SettingSwitch({
  label,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Shown faded, and cannot be turned. */
  disabled?: boolean;
}) {
  return (
    <Switch.Root
      aria-label={label}
      checked={checked}
      onCheckedChange={onChange}
      disabled={disabled}
      className="relative flex h-5 w-9 shrink-0 items-center rounded-full bg-line-strong p-0.5 outline-none transition-colors duration-150 data-disabled:opacity-50 focus-visible:ring-1 focus-visible:ring-line-strong focus-visible:ring-offset-1 focus-visible:ring-offset-bg data-checked:bg-accent motion-reduce:transition-none"
    >
      <Switch.Thumb className="block size-4 rounded-full bg-bg shadow-sm transition-transform duration-150 data-checked:translate-x-4 motion-reduce:transition-none" />
    </Switch.Root>
  );
}

/**
 * A short line of text, as the name of a folder: taken as it loses the
 * focus or on Enter, not at each key; Escape puts back what it was.
 */
export function SettingText({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  const [text, setText] = useState(value);
  // Changed from elsewhere: shown as it is now.
  const [shown, setShown] = useState(value);
  if (value !== shown) {
    setShown(value);
    setText(value);
  }
  const commit = () => {
    if (text !== value) onChange(text);
  };
  return (
    <input
      type="text"
      aria-label={label}
      value={text}
      placeholder={placeholder}
      spellCheck={false}
      className={textField}
      onChange={(event) => setText(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") commit();
        if (event.key === "Escape" && text !== value) {
          setText(value);
          event.stopPropagation();
        }
      }}
    />
  );
}

/**
 * A line of text with suggestions under it as it is typed, as the folders
 * of the vault: any text may be written, a suggestion only saves typing.
 * Taken as a suggestion is picked, as it loses the focus or on Enter.
 * `pinned` are offered first whatever is typed, as "/" for the root;
 * `describe` adds a faint line beside an item, as what a format gives.
 */
export function SettingSuggestText({
  label,
  value,
  suggestions,
  pinned = [],
  describe,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  suggestions: readonly string[];
  pinned?: readonly string[];
  describe?: (item: string) => string;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  const { contains } = Autocomplete.useFilter();
  const [text, setText] = useState(value);
  // Changed from elsewhere: shown as it is now.
  const [shown, setShown] = useState(value);
  if (value !== shown) {
    setShown(value);
    setText(value);
  }
  const commit = (next: string) => {
    if (next !== value) onChange(next);
  };
  return (
    <Autocomplete.Root
      items={[...pinned, ...suggestions]}
      filter={(item: string, query) =>
        pinned.includes(item) || contains(item, query)
      }
      value={text}
      openOnInputClick
      onValueChange={(next, details) => {
        // Escape with the list shut empties the field: it goes back to
        // what was taken instead, and the dialog closes as ever.
        if (details.reason === "escape-key") {
          setText(value);
          return;
        }
        setText(next);
        if (details.reason === "item-press") commit(next);
      }}
    >
      <Autocomplete.Input
        aria-label={label}
        placeholder={placeholder}
        spellCheck={false}
        className={textField}
        onBlur={() => commit(text)}
        onKeyDown={(event) => {
          if (event.key === "Enter") commit(text);
        }}
      />
      <Autocomplete.Portal>
        {/* Above the dialog the list opens from. */}
        <Autocomplete.Positioner
          className="z-60 outline-none"
          sideOffset={4}
          align="start"
        >
          <Autocomplete.Popup className="max-h-[min(var(--available-height),16rem)] min-w-(--anchor-width) overflow-y-auto rounded-md border border-line bg-bg p-1 text-ui text-fg shadow-dialog outline-none empty:hidden">
            <Autocomplete.List>
              {(item: string) => (
                <Autocomplete.Item
                  key={item}
                  value={item}
                  className="flex cursor-default justify-between gap-4 rounded-sm px-2 py-1 outline-none select-none data-highlighted:bg-raise"
                >
                  <span className="truncate">{item}</span>
                  {describe !== undefined && (
                    <span className="shrink-0 text-faint">
                      {describe(item)}
                    </span>
                  )}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  );
}
