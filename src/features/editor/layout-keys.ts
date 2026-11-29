import { EditorView, runScopeHandlers } from "@codemirror/view";
import { shortcutLetter } from "../workspace/shortcut-letter";

/**
 * The shortcuts of the editor on any layout. CodeMirror finds a shortcut
 * by the character the key types, so on a Russian layout Ctrl+F types "а"
 * and Ctrl+/ types ".", and find nothing. Such a press is tried again as
 * the character of its key on a US keyboard, as the shortcuts of the app
 * are (`shortcutLetter`, `bindingOf`).
 *
 * An observer, not a handler: CodeMirror runs no handler for a press
 * already marked handled, and Ctrl+. is, so GTK opens no emoji chooser
 * (`useEmojiChooserGuard`). On a Russian layout that is Ctrl+/. Observers
 * run first, before every handler; one that runs a shortcut marks the
 * press handled, and the handlers after it leave it.
 */
export const layoutIndependentKeys = EditorView.domEventObservers({
  keydown(event, view) {
    runAsLatin(view, event, "editor");
  },
});

/** The keys of signs, by their place, and what they type on a US keyboard. */
const SIGN_KEYS: Readonly<Record<string, string>> = {
  Slash: "/",
  Period: ".",
  Comma: ",",
  Semicolon: ";",
  Quote: "'",
  BracketLeft: "[",
  BracketRight: "]",
  Backslash: "\\",
  Backquote: "`",
  Minus: "-",
  Equal: "=",
};

/**
 * What the key of `event` types on a US keyboard, if a shortcut is to be
 * tried again as that: a letter of another script, or a sign key that
 * types something else on this layout. Signs only without Shift, which
 * gives them other characters.
 */
function latinKeyOf(event: KeyboardEvent): string | null {
  if (/^[a-z]$/i.test(event.key)) return null;
  const letter = shortcutLetter(event);
  if (letter !== null) return event.shiftKey ? letter.toUpperCase() : letter;
  const sign = SIGN_KEYS[event.code];
  if (sign === undefined || event.shiftKey || event.key === sign) return null;
  return sign;
}

/**
 * Runs the shortcuts of `scope` for `event` as if its key typed what it
 * does on a US keyboard; true if one ran. Only for a key with Ctrl or Cmd
 * that types something else: what it types has been tried already.
 */
export function runAsLatin(
  view: EditorView,
  event: KeyboardEvent,
  scope: string,
): boolean {
  if (!event.ctrlKey && !event.metaKey) return false;
  const key = latinKeyOf(event);
  if (key === null) return false;
  const latin = new KeyboardEvent("keydown", {
    key,
    code: event.code,
    ctrlKey: event.ctrlKey,
    metaKey: event.metaKey,
    altKey: event.altKey,
    shiftKey: event.shiftKey,
  });
  // CodeMirror finds a shortcut with Shift, such as Ctrl+Shift+Z, by the
  // key code, and a made event has none: the code of the Latin letter.
  if (/^[a-z]$/i.test(key)) {
    Object.defineProperty(latin, "keyCode", {
      value: key.toUpperCase().charCodeAt(0),
    });
  }
  if (!runScopeHandlers(view, latin, scope)) return false;
  event.preventDefault();
  return true;
}
