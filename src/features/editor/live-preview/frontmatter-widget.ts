/*
 * The properties block drawn in place of the YAML: a row per key with its
 * value, fields to edit them, and the buttons below.
 */
import {
  propertyValue,
  readFrontmatter,
  type FrontmatterEntry,
} from "@carbon-lattice/core";
import { EditorView, WidgetType } from "@codemirror/view";
import { t } from "../../i18n/i18n";
import { frontmatterEnd } from "./frontmatter-range";
import {
  OpenRequest,
  apply,
  openRequest,
  openSource,
  stopAdding,
} from "./frontmatter-state";

interface WidgetModel {
  /** The YAML of the block. */
  source: string;
  entries: readonly FrontmatterEntry[];
  editable: boolean;
  request: OpenRequest | null;
  requestId: number;
}

export class FrontmatterWidget extends WidgetType {
  constructor(private readonly model: WidgetModel) {
    super();
  }

  eq(other: FrontmatterWidget): boolean {
    const a = this.model;
    const b = other.model;
    return (
      a.source === b.source &&
      a.editable === b.editable &&
      a.requestId === b.requestId
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const { entries, editable, request } = this.model;
    const block = document.createElement("div");
    block.className = "cm-frontmatter";
    block.setAttribute("role", "group");
    block.setAttribute("aria-label", t("editor.frontmatter"));

    if (entries.length === 0 && !editable) {
      const empty = block.appendChild(document.createElement("div"));
      empty.className = "cm-frontmatter-empty";
      empty.textContent = t("editor.frontmatterEmpty");
    }
    for (const entry of entries) {
      const row = block.appendChild(document.createElement("div"));
      row.className = "cm-frontmatter-row";
      row.append(
        keyCell(view, entry, editable),
        valueCell(
          view,
          entry,
          editable,
          request?.kind === "value" && request.key === entry.key,
        ),
      );
      row.append(
        editable
          ? removeButton(view, entry.key)
          : document.createElement("span"),
      );
    }
    if (editable) block.append(actions(view, request?.kind === "add"));

    // A press on the block, not on one of its fields: into the YAML.
    block.addEventListener("mousedown", (event) => {
      if (event.target !== block) return;
      event.preventDefault();
      openSource(view);
    });
    return block;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

function keyCell(
  view: EditorView,
  { key }: FrontmatterEntry,
  editable: boolean,
): HTMLElement {
  const cell = document.createElement("div");
  cell.className = "cm-frontmatter-key";
  cell.textContent = key;
  if (!editable) return cell;
  cell.classList.add("cm-frontmatter-editable");
  cell.title = t("editor.renameProperty");
  cell.addEventListener("click", (event) => {
    if ((event.target as Element).closest("input") !== null) return;
    cell.replaceChildren(
      textInput({
        label: t("editor.propertyName"),
        initial: key,
        onCommit: (text) => {
          const to = text.trim();
          if (to !== "" && to !== key) {
            apply(view, { kind: "rename", from: key, to });
          }
        },
        onCancel: () => cell.replaceChildren(key),
      }),
    );
  });
  return cell;
}

function valueCell(
  view: EditorView,
  { key, value }: FrontmatterEntry,
  editable: boolean,
  open: boolean,
): HTMLElement {
  const cell = document.createElement("div");
  cell.className = "cm-frontmatter-value";
  if (editable && typeof value === "boolean") {
    const box = cell.appendChild(document.createElement("input"));
    box.type = "checkbox";
    box.className = "cm-frontmatter-check";
    box.checked = value;
    box.setAttribute("aria-label", key);
    box.addEventListener("change", () =>
      apply(view, { kind: "set", key, value: box.checked }),
    );
    return cell;
  }
  appendValue(cell, value, key === "tags");
  // A mapping is no line of text: it is edited in the YAML.
  if (!editable || !isTyped(value)) return cell;

  cell.classList.add("cm-frontmatter-editable");
  const edit = () => {
    cell.replaceChildren(
      textInput({
        label: t("editor.propertyValue", { key }),
        initial: textForInput(value),
        onCommit: (text) => {
          const next = propertyValue(key, text, value);
          if (JSON.stringify(next) !== JSON.stringify(value)) {
            apply(view, { kind: "set", key, value: next });
          } else {
            cell.replaceChildren();
            appendValue(cell, value, key === "tags");
          }
        },
        onCancel: () => {
          cell.replaceChildren();
          appendValue(cell, value, key === "tags");
        },
      }),
    );
  };
  cell.addEventListener("click", (event) => {
    if ((event.target as Element).closest("input") === null) edit();
  });
  if (open) edit();
  return cell;
}

function removeButton(view: EditorView, key: string): HTMLElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "cm-frontmatter-remove";
  button.textContent = "×";
  button.setAttribute("aria-label", t("editor.removeProperty", { key }));
  button.title = t("editor.removeProperty", { key });
  button.addEventListener("click", () => apply(view, { kind: "remove", key }));
  return button;
}

/** "Add property" and "Edit YAML", or the field for the new key. */
function actions(view: EditorView, adding: boolean): HTMLElement {
  const row = document.createElement("div");
  row.className = "cm-frontmatter-actions";
  const add = actionButton(PLUS, t("editor.addProperty"));
  const yaml = actionButton(BRACKETS, t("editor.editYaml"));
  yaml.addEventListener("click", () => openSource(view));
  // The block for the first property: no YAML yet, and it goes as the
  // field closes empty.
  const first = frontmatterEnd(view.state) === null;
  const idle = first ? [add] : [add, yaml];
  const cancel = () => {
    // Not in the blur that a redraw of the editor causes.
    if (first)
      queueMicrotask(() => view.dispatch({ effects: stopAdding.of(null) }));
    else row.replaceChildren(...idle);
  };
  row.replaceChildren(...idle);

  const startAdding = () => {
    const field = textInput({
      label: t("editor.propertyName"),
      initial: "",
      onCommit: (text) => {
        const key = text.trim();
        if (key === "") {
          cancel();
          return;
        }
        // An existing key: its value is opened, nothing is added.
        const exists = readFrontmatter(
          view.state.sliceDoc(0, frontmatterEnd(view.state) ?? 0),
        )?.entries.some((entry) => entry.key === key);
        if (exists === true) {
          view.dispatch({ effects: openRequest.of({ kind: "value", key }) });
        } else {
          apply(
            view,
            { kind: "set", key, value: null },
            { kind: "value", key },
          );
        }
      },
      onCancel: cancel,
    });
    field.placeholder = t("editor.propertyName");
    row.replaceChildren(field);
  };
  add.addEventListener("click", startAdding);
  if (adding) startAdding();
  return row;
}

/** A plus. */
const PLUS = "M8 3v10M3 8h10";

/** Code brackets, as source mode in the mode menu. */
const BRACKETS = "M5 4.5 1.5 8 5 11.5M11 4.5 14.5 8 11 11.5";

/** A button below the properties: an icon drawn on 16 by 16, and a label. */
function actionButton(icon: string, label: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "cm-frontmatter-action";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.5");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  const path = svg.appendChild(
    document.createElementNS("http://www.w3.org/2000/svg", "path"),
  );
  path.setAttribute("d", icon);
  button.append(svg, label);
  return button;
}

/**
 * A field that commits on Enter or when it loses the focus, and cancels
 * on Escape. It takes the focus once it is in the page.
 */
function textInput(options: {
  label: string;
  initial: string;
  onCommit: (text: string) => void;
  onCancel: () => void;
}): HTMLInputElement {
  const input = document.createElement("input");
  input.type = "text";
  input.className = "cm-frontmatter-input";
  input.value = options.initial;
  input.setAttribute("aria-label", options.label);
  input.spellcheck = false;
  // Committing redraws the block, which takes the field away and blurs
  // it: once is enough.
  let done = false;
  const finish = (commit: boolean) => {
    if (done) return;
    done = true;
    if (commit) options.onCommit(input.value);
    else options.onCancel();
  };
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      finish(true);
    } else if (event.key === "Escape") {
      event.preventDefault();
      finish(false);
    }
  });
  input.addEventListener("blur", () => finish(true));
  requestAnimationFrame(() => {
    if (!input.isConnected) return;
    input.focus();
    input.select();
  });
  return input;
}

/** Whether a value can be typed as a line: not a mapping. */
function isTyped(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.every((item) => item === null || typeof item !== "object");
  }
  return value === null || value === undefined || typeof value !== "object";
}

/** A value as it is typed: a list as its parts apart by commas. */
function textForInput(value: unknown): string {
  if (Array.isArray(value)) return value.map((item) => String(item)).join(", ");
  return value === null || value === undefined ? "" : String(value);
}

/** Puts a value in: a list as chips, anything else as text. */
function appendValue(parent: HTMLElement, value: unknown, tags: boolean) {
  const items = Array.isArray(value) ? value : [value];
  if (items.length === 0 || (items.length === 1 && isBlank(items[0]))) {
    const blank = parent.appendChild(document.createElement("span"));
    blank.className = "cm-frontmatter-empty";
    blank.textContent = "—";
    return;
  }
  const chips = Array.isArray(value);
  for (const item of items) {
    const span = parent.appendChild(document.createElement("span"));
    if (chips) {
      span.className = tags
        ? "cm-frontmatter-chip cm-frontmatter-tag"
        : "cm-frontmatter-chip";
    }
    span.textContent = (tags ? "#" : "") + textOf(item);
  }
}

function isBlank(value: unknown): boolean {
  return value === null || value === undefined || value === "";
}

/** A value as text: a mapping or a list inside a list as compact JSON. */
function textOf(value: unknown): string {
  if (isBlank(value)) return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}
