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
  lineNumbersPreference,
  listGuidesPreference,
  INLINE_CODE_WRAPS,
  inlineCodeWrapPreference,
} from "../note-style";
import { SettingSelect, SettingSwitch } from "../../../ui/controls";
import { Row, Rows, ResetButton } from "./SettingsRows";

/**
 * How the text of a note looks, a part of the Appearance group: its size,
 * line height and width, and what is drawn around it.
 */
export function NoteTextSettings() {
  const t = useT();
  const size = noteSizePreference.use();
  const width = noteWidthPreference.use();
  const wheelSize = wheelTextSizePreference.use();
  const lineHeight = lineHeightPreference.use();
  const inlineTitle = inlineTitlePreference.use();
  const lineNumbers = lineNumbersPreference.use();
  const listGuides = listGuidesPreference.use();
  const codeWrap = inlineCodeWrapPreference.use();
  return (
    <Rows title={t("settings.noteText")}>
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
      <Row label={t("settings.inlineCodeWrap")}>
        <SettingSelect
          label={t("settings.inlineCodeWrap")}
          value={codeWrap}
          items={INLINE_CODE_WRAPS.map(({ value, label }) => ({
            value,
            label: t(label),
          }))}
          onChange={inlineCodeWrapPreference.set}
        />
      </Row>
    </Rows>
  );
}
