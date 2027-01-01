import { useRef, useState } from "react";
import {
  LANGUAGE_SETTINGS,
  languagePreference,
  useT,
  type LanguageSetting,
  type MessageKey,
} from "../../i18n/i18n";
import { OPEN_CLICKS, openClickPreference } from "../../file-tree/open-click";
import { DELETE_TO, deleteToPreference } from "../../trash/delete-to";
import { Tooltip } from "../../../ui/Tooltip";
import { SettingSelect, SettingSwitch } from "../../../ui/controls";
import { StartupOverSettings } from "../../startup/StartupHost";
import { slowStartNoticePreference } from "../../startup/slow-start";
import { resetPreferences } from "../preference";
import {
  checkAtStartPreference,
  checkForUpdates,
  showUpdate,
  useCanCheckForUpdates,
  useCheckState,
} from "../../updates/update-state";
import {
  QuestionButton,
  QuestionDialog,
} from "../../../ui/dialog/QuestionDialog";
import { secondaryButton } from "../../../ui/button-styles";
import { AttachmentSettings } from "./AttachmentSettings";
import { NewNoteSettings } from "./NewNoteSettings";
import { Row, Rows } from "./SettingsRows";
import type { Help } from "./use-help";
import { StopwatchIcon } from "../../../ui/icons";

const LANGUAGE_LABELS: Record<LanguageSetting, MessageKey> = {
  system: "settings.language.system",
  en: "settings.language.en",
  ru: "settings.language.ru",
};

/** The groups of settings, listed at the left of the dialog. */

export function GeneralSettings({ help }: { help: Help }) {
  const t = useT();
  const language = languagePreference.use();
  const openClick = openClickPreference.use();
  const deleteTo = deleteToPreference.use();
  const checkAtStart = checkAtStartPreference.use();
  const canCheck = useCanCheckForUpdates();
  return (
    <>
      <Rows>
        <Row label={t("settings.language")}>
          <SettingSelect
            label={t("settings.language")}
            value={language}
            items={LANGUAGE_SETTINGS.map((value) => ({
              value,
              label: t(LANGUAGE_LABELS[value]),
            }))}
            onChange={languagePreference.set}
          />
        </Row>
        <Row label={t("settings.openClick")}>
          <SettingSelect
            label={t("settings.openClick")}
            value={openClick}
            items={OPEN_CLICKS.map(({ value, label }) => ({
              value,
              label: t(label),
            }))}
            onChange={openClickPreference.set}
          />
        </Row>
        <Row label={t("settings.deleteTo")}>
          <SettingSelect
            label={t("settings.deleteTo")}
            value={deleteTo}
            items={DELETE_TO.map(({ value, label }) => ({
              value,
              label: t(label),
            }))}
            onChange={deleteToPreference.set}
          />
        </Row>
      </Rows>
      <NewNoteSettings />
      <AttachmentSettings />
      {canCheck && (
        <Rows title={t("updates.title")}>
          <Row label={t("settings.version", { version: __CARBON_VERSION__ })}>
            <UpdateStatus />
          </Row>
          <Row label={t("updates.checkAtStart")}>
            <SettingSwitch
              label={t("updates.checkAtStart")}
              checked={checkAtStart}
              onChange={checkAtStartPreference.set}
            />
          </Row>
        </Rows>
      )}
      <Rows title={t("help.title")}>
        {help.reportBug !== undefined && (
          <Row label={t("help.reportBug")}>
            <button
              type="button"
              className={secondaryButton}
              onClick={help.reportBug}
            >
              {t("help.reportBugButton")}
            </button>
          </Row>
        )}
        {help.openLogs !== undefined && (
          <Row label={t("logs.row")}>
            <button
              type="button"
              className={secondaryButton}
              onClick={help.openLogs}
            >
              {t("logs.openShort")}
            </button>
          </Row>
        )}
        <StartupRow />
      </Rows>
      <ResetSettings />
    </>
  );
}

/**
 * Whether to be told of a slow start, with a stopwatch beside the switch
 * that shows how the vault started: over the settings, which stay open
 * below it, as the question before a reset.
 */
function StartupRow() {
  const t = useT();
  const notice = slowStartNoticePreference.use();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  function close() {
    setOpen(false);
    // The focus is not given back while the settings are open
    // (`AppDialog`): back to the button here.
    requestAnimationFrame(() => button.current?.focus());
  }

  return (
    <Row label={t("startup.notice")}>
      <div className="flex shrink-0 items-center gap-3">
        <Tooltip label={t("startup.show")}>
          <button
            ref={button}
            type="button"
            aria-label={t("startup.show")}
            // Framed as the reset buttons beside other settings.
            className="flex size-7 shrink-0 items-center justify-center rounded-md border border-line-strong bg-panel text-muted outline-none hover:bg-raise hover:text-fg focus-visible:ring-1 focus-visible:ring-line-strong"
            onClick={() => setOpen(true)}
          >
            <StopwatchIcon className="size-4.5 shrink-0" />
          </button>
        </Tooltip>
        <SettingSwitch
          label={t("startup.notice")}
          checked={notice}
          onChange={slowStartNoticePreference.set}
        />
      </div>
      <StartupOverSettings open={open} onClose={close} />
    </Row>
  );
}

/**
 * Puts every setting back to its default, after a question in a dialog
 * over the settings. It is not one of the dialogs that stand over the
 * window one at a time (`openDialog`): the settings stay open below it.
 * The question gives the focus to "Cancel", so a stray Enter resets
 * nothing.
 */
function ResetSettings() {
  const t = useT();
  const [asking, setAsking] = useState(false);
  const ask = useRef<HTMLButtonElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);

  function answer(reset: boolean) {
    if (reset) resetPreferences();
    setAsking(false);
    // The focus is not given back while the settings are open
    // (`AppDialog`): back to the button here.
    requestAnimationFrame(() => ask.current?.focus());
  }

  return (
    <Rows>
      <Row label={t("settings.reset")}>
        <button
          ref={ask}
          type="button"
          className={secondaryButton}
          onClick={() => setAsking(true)}
        >
          {t("settings.resetConfirm")}
        </button>
      </Row>
      <QuestionDialog
        open={asking}
        onClose={() => answer(false)}
        initialFocus={cancel}
        alert
        backdrop="bg-backdrop/40"
        title={t("settings.resetQuestion")}
        text={t("settings.resetText")}
      >
        <QuestionButton ref={cancel} onClick={() => answer(false)}>
          {t("common.cancel")}
        </QuestionButton>
        <QuestionButton kind="danger" onClick={() => answer(true)}>
          {t("settings.resetConfirm")}
        </QuestionButton>
      </QuestionDialog>
    </Rows>
  );
}

/**
 * What the last look for a newer version found, beside the button that
 * looks again. Only an update found opens a dialog, to install it; why a
 * look failed is in the tooltip and the log.
 */
function UpdateStatus() {
  const t = useT();
  const state = useCheckState();
  return (
    <div className="flex min-w-0 items-center gap-3">
      {state.kind === "checking" && (
        <span className="text-muted">{t("updates.checking")}</span>
      )}
      {state.kind === "upToDate" && (
        <span className="text-muted">{t("updates.latest")}</span>
      )}
      {state.kind === "failed" && (
        <Tooltip label={state.message}>
          <span
            tabIndex={0}
            className="cursor-default text-danger outline-none"
          >
            {t("updates.checkFailed")}
          </span>
        </Tooltip>
      )}
      {state.kind === "available" ? (
        <>
          <span className="text-muted">
            {t("updates.availableShort", { version: state.update.version })}
          </span>
          <button
            type="button"
            className={secondaryButton}
            onClick={showUpdate}
          >
            {t("updates.update")}
          </button>
        </>
      ) : (
        <button
          type="button"
          className={secondaryButton}
          disabled={state.kind === "checking"}
          onClick={checkForUpdates}
        >
          {t("updates.checkNow")}
        </button>
      )}
    </div>
  );
}
