import { t } from "../i18n/i18n";

/**
 * A player of the system for the audio or the video at `url`, from
 * `start` seconds. It takes the place of itself with a line of text if the
 * system cannot play the file: on Linux the codecs are packages of their
 * own.
 */
export function createPlayer(
  kind: "audio" | "video",
  url: string,
  start: number | null,
): HTMLMediaElement {
  const player = document.createElement(kind);
  player.controls = true;
  player.preload = "metadata";
  if (start !== null) {
    player.addEventListener(
      "loadedmetadata",
      () => (player.currentTime = start),
      { once: true },
    );
  }
  player.addEventListener("error", () => {
    const text = document.createElement("p");
    text.className = "cb-unplayable";
    text.textContent = t("media.unplayable");
    player.replaceWith(text);
  });
  player.src = url;
  return player;
}
