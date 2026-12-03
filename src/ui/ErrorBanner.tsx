import { useT } from "../features/i18n/i18n";

/**
 * A problem the user can read and close, in a strip across the top of a
 * panel or a note: the file tree, the trash, a note whose images failed.
 */
export function ErrorBanner({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss: () => void;
}) {
  const t = useT();
  return (
    <div
      role="alert"
      className="flex shrink-0 items-start gap-2 border-b border-line px-3 py-2 text-small"
    >
      <p className="min-w-0 flex-1 text-danger">{message}</p>
      <button
        type="button"
        className="shrink-0 rounded-sm px-1 text-muted hover:bg-raise hover:text-fg"
        onClick={onDismiss}
      >
        {t("common.dismiss")}
      </button>
    </div>
  );
}
