import { useT, type MessageKey } from "../../i18n/i18n";
import type { Preference } from "../../settings/preference";
import { MenuPanel, MenuToggle } from "../../../ui/menu";
import { setPartShown } from "./bar-parts";
import { type IconComponent } from "../../../ui/icons";

/**
 * The menu of the right button on a bar of a note: a switch for each of
 * its `parts`, with its icon, that shows or hides it (`hidden`).
 */
export function BarPartsMenu<P extends string>({
  parts,
  items,
  hidden,
}: {
  parts: readonly P[];
  items: Record<P, { label: MessageKey; icon: IconComponent }>;
  hidden: Preference<readonly P[]>;
}) {
  const t = useT();
  const off = hidden.use();
  return (
    <MenuPanel>
      {parts.map((part) => (
        <MenuToggle
          key={part}
          icon={items[part].icon}
          checked={!off.includes(part)}
          onChange={(shown) => setPartShown(hidden, part, shown)}
        >
          {t(items[part].label)}
        </MenuToggle>
      ))}
    </MenuPanel>
  );
}
