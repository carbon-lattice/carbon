import type { EditorView } from "@codemirror/view";
import { useT } from "../../i18n/i18n";
import {
  FORMAT_BAR_SIZES,
  formatBarFramePreference,
  formatBarSizePreference,
  type FormatBarSize,
} from "./format-bar-size";
import { SIZE_LABELS } from "./format-buttons";
import {
  MenuLabel,
  MenuPanel,
  MenuRadioGroup,
  MenuSeparator,
  MenuToggle,
} from "../../../ui/menu";

/**
 * The menu of the right button on the formatting bar: its size, and
 * whether it has a frame in the accent. Mount it inside the
 * `ContextMenu.Root` of the bar.
 */
export function FormatBarMenu({ view }: { view: () => EditorView | null }) {
  const t = useT();
  const frame = formatBarFramePreference.use();
  return (
    <MenuPanel
      popup={{ finalFocus: () => view()?.contentDOM ?? false }}
      className="min-w-48"
    >
      <MenuLabel>{t("format.size")}</MenuLabel>
      <MenuRadioGroup
        value={formatBarSizePreference.get()}
        options={FORMAT_BAR_SIZES.map((value) => [
          value,
          t(SIZE_LABELS[value]),
        ])}
        onChange={(next: FormatBarSize) => formatBarSizePreference.set(next)}
      />
      <MenuSeparator />
      <MenuToggle checked={frame} onChange={formatBarFramePreference.set}>
        {t("format.frame")}
      </MenuToggle>
    </MenuPanel>
  );
}
