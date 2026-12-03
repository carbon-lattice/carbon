/*
 * Small builders of the DOM of CodeMirror panels and widgets, which are
 * drawn outside React: an element with its class, a field, buttons.
 */

export function el(
  tag: string,
  attributes: Record<string, string>,
  children: Node[] = [],
): HTMLElement {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  element.append(...children);
  return element;
}

export function input(attributes: Record<string, string>): HTMLInputElement {
  return el("input", {
    type: "text",
    spellcheck: "false",
    autocomplete: "off",
    ...attributes,
  }) as HTMLInputElement;
}

/** A button with an icon; its title says what it does. */
export function button(
  icon: string,
  title: string,
  onClick: () => void,
): HTMLButtonElement {
  const element = textButton("", title, onClick);
  element.innerHTML =
    '<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" ' +
    'stroke="currentColor" stroke-width="1.25" stroke-linecap="round" ' +
    'stroke-linejoin="round">' +
    icon +
    "</svg>";
  return element;
}

export function textButton(
  label: string,
  title: string,
  onClick: () => void,
): HTMLButtonElement {
  const element = el("button", {
    type: "button",
    title,
    "aria-label": title,
  }) as HTMLButtonElement;
  element.textContent = label;
  element.addEventListener("click", onClick);
  return element;
}

export function toggle(
  label: string,
  title: string,
  pressed: boolean,
): HTMLButtonElement {
  const element = textButton(label, title, () => {});
  element.setAttribute("aria-pressed", String(pressed));
  return element;
}
