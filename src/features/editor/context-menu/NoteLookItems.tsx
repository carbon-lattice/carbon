import { useT } from "../../i18n/i18n";
import {
  inlineTitlePreference,
  lineNumbersPreference,
  noteBordersPreference,
  NOTE_WIDTHS,
  noteWidthPreference,
  propertiesPreference,
} from "../../settings/note-style";
import {
  InlineTitleIcon,
  LineNumbersIcon,
  NoteBordersIcon,
  NotePropertiesIcon,
  NoteWidthIcon,
} from "../../../ui/icons";
import { MenuRadioGroup, MenuSubmenu, MenuToggle } from "../../../ui/menu";

/**
 * The items of the menu of a note that set the look of all notes: the
 * width of their content, the inline title, the properties, line numbers
 * and borders.
 */
export function NoteLookItems() {
  const t = useT();
  const width = noteWidthPreference.use();
  const inlineTitle = inlineTitlePreference.use();
  const properties = propertiesPreference.use();
  const lineNumbers = lineNumbersPreference.use();
  const borders = noteBordersPreference.use();
  return (
    <>
      <MenuSubmenu
        icon={NoteWidthIcon}
        label={t("settings.width")}
        className="min-w-40"
      >
        <MenuRadioGroup
          value={width}
          options={NOTE_WIDTHS.map(({ value, label }) => [value, t(label)])}
          onChange={noteWidthPreference.set}
        />
      </MenuSubmenu>
      <MenuToggle
        icon={InlineTitleIcon}
        checked={inlineTitle}
        onChange={inlineTitlePreference.set}
      >
        {t("settings.inlineTitle")}
      </MenuToggle>
      <MenuToggle
        icon={NotePropertiesIcon}
        checked={properties}
        onChange={propertiesPreference.set}
      >
        {t("editor.properties")}
      </MenuToggle>
      <MenuToggle
        icon={LineNumbersIcon}
        checked={lineNumbers}
        onChange={lineNumbersPreference.set}
      >
        {t("settings.lineNumbers")}
      </MenuToggle>
      <MenuToggle
        icon={NoteBordersIcon}
        checked={borders}
        onChange={noteBordersPreference.set}
      >
        {t("editor.noteBorders")}
      </MenuToggle>
    </>
  );
}
