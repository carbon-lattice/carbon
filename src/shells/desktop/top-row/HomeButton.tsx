import { useT } from "../../../features/i18n/i18n";
import { useShortcutLabel } from "../../../features/shortcuts/shortcuts";
import { toggleHome, useStartShown } from "../../../features/workspace/home";
import { HomeIcon } from "../../../ui/icons";
import { Tooltip } from "../../../ui/Tooltip";
import { TopRowButton } from "../../../ui/TopRowButton";

/**
 * The button in the top left corner, after the mark, that shows the start
 * page in place of the notes, or the notes again: pressed while it is
 * on the screen. The tabs start after it.
 */
export function HomeButton() {
  const t = useT();
  const shortcut = useShortcutLabel("shell.home");
  const shown = useStartShown();
  const label = t("shell.home");
  return (
    <Tooltip label={label} shortcut={shortcut}>
      <TopRowButton
        label={label}
        icon={HomeIcon}
        pressed={shown}
        aria-pressed={shown}
        onClick={toggleHome}
      />
    </Tooltip>
  );
}
