import { useT } from "../../i18n/i18n";
import {
  INDENTS,
  indentPreference,
  START_MODES,
  startModePreference,
  focusOnOpenPreference,
  syncNameWithHeadingPreference,
  copyCodeWithoutCommentsPreference,
} from "../editor-options";
import { nameHeadingPreference, webImagesPreference } from "../note-style";
import { SettingSelect, SettingSwitch } from "../../../ui/controls";
import { Row, Rows } from "./SettingsRows";
import { SpellingSettings } from "./SpellingSettings";

/**
 * How the editor behaves: the mode to start in, Tab, the focus, images
 * from the web, comments in code copied; the spelling; and how the name of a note and its first heading go
 * together.
 */
export function EditorSettings() {
  const t = useT();
  const startMode = startModePreference.use();
  const indent = indentPreference.use();
  const focusOnOpen = focusOnOpenPreference.use();
  const syncName = syncNameWithHeadingPreference.use();
  const webImages = webImagesPreference.use();
  const nameHeading = nameHeadingPreference.use();
  const copyBare = copyCodeWithoutCommentsPreference.use();
  return (
    <>
      <Rows>
        <Row label={t("settings.startMode")}>
          <SettingSelect
            label={t("settings.startMode")}
            value={startMode}
            items={START_MODES.map(({ value, label }) => ({
              value,
              label: t(label),
            }))}
            onChange={startModePreference.set}
          />
        </Row>
        <Row label={t("settings.indent")}>
          <SettingSelect
            label={t("settings.indent")}
            value={indent}
            items={INDENTS.map(({ value, label }) => ({
              value,
              label: t(label),
            }))}
            onChange={indentPreference.set}
          />
        </Row>
        <Row label={t("settings.focusOnOpen")}>
          <SettingSwitch
            label={t("settings.focusOnOpen")}
            checked={focusOnOpen}
            onChange={focusOnOpenPreference.set}
          />
        </Row>
        <Row label={t("settings.webImages")}>
          <SettingSwitch
            label={t("settings.webImages")}
            checked={webImages}
            onChange={webImagesPreference.set}
          />
        </Row>
        <Row
          label={t("settings.copyCodeWithoutComments")}
          hint={t("settings.copyCodeWithoutComments.hint")}
        >
          <SettingSwitch
            label={t("settings.copyCodeWithoutComments")}
            checked={copyBare}
            onChange={copyCodeWithoutCommentsPreference.set}
          />
        </Row>
      </Rows>
      <SpellingSettings />
      <Rows title={t("settings.noteName")}>
        <Row label={t("settings.nameHeading")}>
          <SettingSwitch
            label={t("settings.nameHeading")}
            checked={nameHeading}
            onChange={nameHeadingPreference.set}
          />
        </Row>
        <Row label={t("settings.syncNameWithHeading")}>
          <SettingSwitch
            label={t("settings.syncNameWithHeading")}
            checked={syncName}
            onChange={syncNameWithHeadingPreference.set}
          />
        </Row>
      </Rows>
    </>
  );
}

/**
 * The three fonts: of the interface, of the note text, and the monospace
 * one, for code and for note text set to monospace.
 */
