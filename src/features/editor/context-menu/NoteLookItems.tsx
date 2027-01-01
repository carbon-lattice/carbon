import { useT } from "../../i18n/i18n";
import {
  inlineTitlePreference,
  lineNumbersPreference,
  noteBordersPreference,
  NOTE_WIDTHS,
  noteWidthPreference,
} from "../../settings/note-style";
import { spellingEnabledPreference } from "../../spelling/spelling-options";
import {
  InlineTitleIcon,
  LineNumbersIcon,
  NoteBordersIcon,
  NoteWidthIcon,
  SpellingIcon,
} from "../../../ui/icons";
import { MenuRadioGroup, MenuSubmenu, MenuToggle } from "../../../ui/menu";

/**
 * The items of the menu of a note that set the look of all notes: the
 * width of their content, the inline title, line numbers, borders and the
 * wavy lines under misspelled words. The last turns the module of spelling
 * on and off, as its switch in the settings; always there, so it can be
 * turned on again from here.
 */
export function NoteLookItems() {
  const t = useT();
  const width = noteWidthPreference.use();
  const inlineTitle = inlineTitlePreference.use();
  const lineNumbers = lineNumbersPreference.use();
  const borders = noteBordersPreference.use();
  const spelling = spellingEnabledPreference.use();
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
      <MenuToggle
        icon={SpellingIcon}
        checked={spelling}
        // Opened on a misspelled word, the menu has suggestions for it,
        // which are to go as well: it shuts, and opens without them.
        closeOnClick
        onChange={spellingEnabledPreference.set}
      >
        {t("modules.spelling")}
      </MenuToggle>
    </>
  );
}
