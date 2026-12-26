import { useT } from "../i18n/i18n";

/** Why the file at `path` is not shown, in the middle of its tab. */
export function FileFailure({
  path,
  message,
}: {
  path: string;
  message: string;
}) {
  const t = useT();
  return (
    <p
      role="alert"
      className="flex h-full items-center justify-center px-8 text-center text-danger"
    >
      {t("start.couldNotOpen", { root: path, reason: message })}
    </p>
  );
}
