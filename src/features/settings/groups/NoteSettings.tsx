import { keys } from "../../commands/commands";
import { useT } from "../../i18n/i18n";
import {
  NOTE_SIZE_DEFAULT,
  NOTE_SIZES,
  NOTE_WIDTHS,
  noteSizePreference,
  noteWidthPreference,
  lineHeightPreference,
  LINE_HEIGHTS,
  resetNoteSize,
  wheelTextSizePreference,
  inlineTitlePreference,
  formatOnSavePreference,
  lineNumbersPreference,
  listGuidesPreference,
  nameHeadingPreference,
  webImagesPreference,
} from "../note-style";
import { SettingSelect, SettingSwitch } from "../../../ui/controls";
import { Row, Rows, ResetButton } from "./SettingsRows";

export function NoteSettings() {
  const t = useT();
  const size = noteSizePreference.use();
  const width = noteWidthPreference.use();
  const wheelSize = wheelTextSizePreference.use();
  const lineHeight = lineHeightPreference.use();
  const inlineTitle = inlineTitlePreference.use();
  const lineNumbers = lineNumbersPreference.use();
  const listGuides = listGuidesPreference.use();
  const nameHeading = nameHeadingPreference.use();
  const webImages = webImagesPreference.use();
  const formatOnSave = formatOnSavePreference.use();
  return (
    <>
      <Rows>
        <Row label={t("settings.inlineTitle")}>
          <SettingSwitch
            label={t("settings.inlineTitle")}
            checked={inlineTitle}
            onChange={inlineTitlePreference.set}
          />
        </Row>
        <Row label={t("settings.lineNumbers")}>
          <SettingSwitch
            label={t("settings.lineNumbers")}
            checked={lineNumbers}
            onChange={lineNumbersPreference.set}
          />
        </Row>
        <Row label={t("settings.listGuides")}>
          <SettingSwitch
            label={t("settings.listGuides")}
            checked={listGuides}
            onChange={listGuidesPreference.set}
          />
        </Row>
        <Row label={t("settings.formatOnSave")}>
          <SettingSwitch
            label={t("settings.formatOnSave")}
            checked={formatOnSave}
            onChange={formatOnSavePreference.set}
          />
        </Row>
        <Row label={t("settings.nameHeading")}>
          <SettingSwitch
            label={t("settings.nameHeading")}
            checked={nameHeading}
            onChange={nameHeadingPreference.set}
          />
        </Row>
        <Row label={t("settings.webImages")}>
          <SettingSwitch
            label={t("settings.webImages")}
            checked={webImages}
            onChange={webImagesPreference.set}
          />
        </Row>
      </Rows>
      <Rows>
        <Row label={t("settings.fontSize")}>
          <div className="flex items-center gap-1.5">
            <ResetButton
              label={t("settings.resetTo", {
                value: t("settings.pixels", { count: NOTE_SIZE_DEFAULT }),
              })}
              disabled={size === NOTE_SIZE_DEFAULT}
              onReset={resetNoteSize}
            />
            <SettingSelect
              label={t("settings.fontSize")}
              value={size}
              items={NOTE_SIZES.map((pixels) => ({
                value: pixels,
                label: t("settings.pixels", { count: pixels }),
              }))}
              onChange={noteSizePreference.set}
            />
          </div>
        </Row>
        <Row label={t("settings.wheelSize", { key: keys("Mod") })}>
          <SettingSwitch
            label={t("settings.wheelSize", { key: keys("Mod") })}
            checked={wheelSize}
            onChange={wheelTextSizePreference.set}
          />
        </Row>
      </Rows>
      <Rows>
        <Row label={t("settings.lineHeight")}>
          <SettingSelect
            label={t("settings.lineHeight")}
            value={lineHeight}
            items={LINE_HEIGHTS.map(({ value, label }) => ({
              value,
              label: t(label),
            }))}
            onChange={lineHeightPreference.set}
          />
        </Row>
        <Row label={t("settings.width")}>
          <SettingSelect
            label={t("settings.width")}
            value={width}
            items={NOTE_WIDTHS.map(({ value, label }) => ({
              value,
              label: t(label),
            }))}
            onChange={noteWidthPreference.set}
          />
        </Row>
      </Rows>
    </>
  );
}

/** How the editor behaves: the mode to start in, Tab, the focus. */
