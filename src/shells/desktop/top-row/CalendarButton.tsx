import { useT } from "../../../features/i18n/i18n";
import { CalendarIcon } from "../../../ui/icons";
import { Tooltip } from "../../../ui/Tooltip";
import { TopRowButton } from "../../../ui/TopRowButton";

/**
 * The button of the calendar in the top row, beside the graph: the
 * calendar is planned and not there yet, so the button is greyed out and
 * does nothing; its tooltip says it is coming.
 */
export function CalendarButton() {
  const t = useT();
  const label = t("calendar.soon");
  return (
    <Tooltip label={label}>
      <TopRowButton label={label} icon={CalendarIcon} unavailable />
    </Tooltip>
  );
}
