import { formatDate } from "@carbon-lattice/core";
import { SettingSuggestText } from "../../../ui/controls";
import { Row } from "./SettingsRows";

/**
 * A format of the date or time, as "YYYY-MM-DD" (`formatDate`): written
 * in the field or picked from `presets`, which open under it whatever is
 * written, each with what it gives now. Under the label, what the field of
 * templates `field` gives now.
 */
export function FormatSetting({
  label,
  field,
  value,
  presets,
  fallback,
  onChange,
}: {
  label: string;
  /** The field of templates written by the format, as "{{date}}". */
  field: string;
  value: string;
  presets: readonly string[];
  /** The format an empty one stands for. */
  fallback: string;
  onChange: (value: string) => void;
}) {
  const now = new Date();
  const example = formatDate(value.trim() === "" ? fallback : value, now);
  return (
    <Row label={label} hint={`${field} → ${example}`}>
      <SettingSuggestText
        label={label}
        value={value}
        suggestions={[]}
        pinned={presets}
        describe={(format) => formatDate(format, now)}
        placeholder={fallback}
        onChange={onChange}
      />
    </Row>
  );
}
