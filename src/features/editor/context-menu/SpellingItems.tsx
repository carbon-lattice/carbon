import { useT } from "../../i18n/i18n";
import { ownWords } from "../../spelling/spelling-options";
import { AddWordIcon, SpellingIcon } from "../../../ui/icons";
import { MenuItem, MenuItemBody, MenuSeparator } from "../../../ui/menu";
import type { EditorMenu } from "./use-editor-menu";

/**
 * On a word spelled wrong: what it could be, to put in its place, and
 * "Add to dictionary", after which it is right in every note.
 */
export function SpellingItems({ menu }: { menu: EditorMenu }) {
  const t = useT();
  const { misspelled } = menu.target;
  if (misspelled === null) return null;
  const { word, suggestions } = misspelled;
  return (
    <>
      {suggestions === null || suggestions.length === 0 ? (
        <MenuItem disabled>
          <MenuItemBody icon={SpellingIcon}>
            {t(suggestions === null ? "spelling.looking" : "spelling.nothing")}
          </MenuItemBody>
        </MenuItem>
      ) : (
        suggestions.map((right) => (
          <MenuItem key={right} onClick={() => menu.correct(right)}>
            <MenuItemBody icon={SpellingIcon}>{right}</MenuItemBody>
          </MenuItem>
        ))
      )}
      <MenuItem onClick={() => ownWords.add(word.text)}>
        <MenuItemBody icon={AddWordIcon}>{t("spelling.add")}</MenuItemBody>
      </MenuItem>
      <MenuSeparator />
    </>
  );
}
