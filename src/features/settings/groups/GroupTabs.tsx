import { type KeyboardEvent as ReactKeyboardEvent, type Ref } from "react";
import { useT } from "../../i18n/i18n";
import { GROUPS, type SettingsGroup } from "./settings-groups";

/**
 * The groups as a column of tabs. Up and Down move between them, as the
 * arrows of other lists do.
 */
export function GroupTabs({
  current,
  onShow,
  currentRef,
}: {
  current: SettingsGroup;
  onShow: (group: SettingsGroup) => void;
  /** Given the tab of the group shown. */
  currentRef?: Ref<HTMLButtonElement>;
}) {
  const t = useT();
  function onKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const step =
      event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const at = GROUPS.findIndex((g) => g.group === current);
    const next = GROUPS[(at + step + GROUPS.length) % GROUPS.length].group;
    onShow(next);
    document.getElementById(`settings-tab-${next}`)?.focus();
  }
  return (
    <div
      role="tablist"
      aria-orientation="vertical"
      aria-label={t("settings.title")}
      className="flex flex-col gap-0.5"
      onKeyDown={onKeyDown}
    >
      {GROUPS.map(({ group, label, icon: GroupIcon }) => {
        const selected = group === current;
        return (
          <button
            key={group}
            ref={selected ? currentRef : undefined}
            type="button"
            role="tab"
            id={`settings-tab-${group}`}
            aria-selected={selected}
            aria-controls="settings-panel"
            tabIndex={selected ? 0 : -1}
            className={`flex h-8 items-center gap-2.5 rounded-md px-2.5 text-left whitespace-nowrap outline-none hover:bg-raise hover:text-fg focus-visible:ring-1 focus-visible:ring-line-strong ${
              selected ? "bg-selected font-medium text-fg" : "text-muted"
            }`}
            onClick={() => onShow(group)}
          >
            <GroupIcon className="size-4.5 shrink-0" />
            {t(label)}
          </button>
        );
      })}
    </div>
  );
}
