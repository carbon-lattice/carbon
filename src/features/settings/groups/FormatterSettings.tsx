import { useT, type MessageKey } from "../../i18n/i18n";
import {
  FORMAT_RULES,
  formatOnSavePreference,
  formatRulesPreference,
} from "../../formatter/formatter-options";
import { SettingSwitch } from "../../../ui/controls";
import { Row, Rows } from "./SettingsRows";

/** The name of each rule and what it does. */
const RULE_TEXT: Record<
  (typeof FORMAT_RULES)[number],
  { label: MessageKey; hint: MessageKey }
> = {
  start: { label: "formatter.start", hint: "formatter.start.hint" },
  blocks: { label: "formatter.blocks", hint: "formatter.blocks.hint" },
  inside: { label: "formatter.inside", hint: "formatter.inside.hint" },
  lists: { label: "formatter.lists", hint: "formatter.lists.hint" },
  end: { label: "formatter.end", hint: "formatter.end.hint" },
  tables: { label: "formatter.tables", hint: "formatter.tables.hint" },
  comments: { label: "formatter.comments", hint: "formatter.comments.hint" },
};

/**
 * The settings of the module of formatting: whether Ctrl+S formats the
 * note before saving it, and which of the rules of the formatting are on
 * (`FormatRules`). A group of its own while the module is on.
 */
export function FormatterSettings() {
  const t = useT();
  const onSave = formatOnSavePreference.use();
  const rules = formatRulesPreference.use();
  return (
    <>
      <Rows>
        <Row label={t("settings.formatOnSave")}>
          <SettingSwitch
            label={t("settings.formatOnSave")}
            checked={onSave}
            onChange={formatOnSavePreference.set}
          />
        </Row>
      </Rows>
      <Rows title={t("formatter.rules")}>
        {FORMAT_RULES.map((rule) => (
          <Row
            key={rule}
            label={t(RULE_TEXT[rule].label)}
            hint={t(RULE_TEXT[rule].hint)}
          >
            <SettingSwitch
              label={t(RULE_TEXT[rule].label)}
              checked={rules[rule]}
              onChange={(on) =>
                formatRulesPreference.set({ ...rules, [rule]: on })
              }
            />
          </Row>
        ))}
      </Rows>
    </>
  );
}
