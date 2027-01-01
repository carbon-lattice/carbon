import { useT } from "../../i18n/i18n";
import { ownWords, useNoteChecked } from "../../spelling/spelling-options";
import { AddWordIcon, SpellingIcon } from "../../../ui/icons";
import { MenuItem, MenuItemBody, MenuSeparator } from "../../../ui/menu";
import type { EditorMenu } from "./use-editor-menu";

/**
 * On a word spelled wrong: what it could be, to put in its place, and
 * "Add to dictionary", after which it is right in every note. Dimmed once
 * spelling is turned off further down in the same menu: taken away, they
 * would move the menu under the pointer. It opens without them next time.
 */
export function SpellingItems({
  menu,
  notePath,
}: {
  menu: EditorMenu;
  notePath?: string;
}) {
  const t = useT();
  const off = !useNoteChecked(notePath);
  const { misspelled } = menu.target;
  if (misspelled === null) return null;
  const { word, suggestions } = misspelled;
  return (
    <>
      {suggestions.length === 0 ? (
        <MenuItem disabled>
          <MenuItemBody icon={SpellingIcon}>
            {t("spelling.nothing")}
          </MenuItemBody>
        </MenuItem>
      ) : (
        suggestions.map((right) => (
          <MenuItem
            key={right}
            disabled={off}
            onClick={() => menu.correct(right)}
          >
            <MenuItemBody icon={SpellingIcon}>{right}</MenuItemBody>
          </MenuItem>
        ))
      )}
      <MenuItem disabled={off} onClick={() => ownWords.add(word.text)}>
        <MenuItemBody icon={AddWordIcon}>{t("spelling.add")}</MenuItemBody>
      </MenuItem>
      <MenuSeparator />
    </>
  );
}
