import {
  insertCompletionText,
  pickedCompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete";
import { syntaxTree } from "@codemirror/language";
import {
  Facet,
  type EditorState,
  type TransactionSpec,
} from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";
import {
  Decoration,
  EditorView,
  MatchDecorator,
  ViewPlugin,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";
import { t } from "../i18n/i18n";

/** The fields of templates the core fills in (`fillTemplate`). */
const FIELD = /\{\{(?:date|time|title|cursor)\}\}/g;

/** Where a field is only text: code, inline or in a block. */
const CODE = /^(InlineCode|FencedCode|CodeBlock|CodeText)$/;

/** The fields, in the order they are suggested, with what each gives. */
const FIELDS = [
  ["date", "templates.field.date"],
  ["time", "templates.field.time"],
  ["title", "templates.field.title"],
  ["cursor", "templates.field.cursor"],
] as const;

/** Whether `pos` is in code, where a field is only text. */
function inCode(state: EditorState, pos: number): boolean {
  for (
    let node: SyntaxNode | null = syntaxTree(state).resolveInner(pos, 1);
    node !== null;
    node = node.parent
  ) {
    if (CODE.test(node.name)) return true;
  }
  return false;
}

/** Whether the fields are shown and suggested: the module of templates is on. */
const fieldsOn = Facet.define<boolean, boolean>({
  combine: (values) => values.some(Boolean),
});

const mark = Decoration.mark({ class: "cm-template-field" });

const fields = new MatchDecorator({
  regexp: FIELD,
  decorate(add, from, to, _match, view) {
    if (!inCode(view.state, from)) add(from, to, mark);
  },
});

/**
 * Suggests the fields of templates after "{{", while the module of
 * templates is on: the list narrows as the name is typed, and picking one
 * writes it and closes it with "}}", over the "}}" already there (as
 * closing brackets put: `fieldInsert`). Not in code.
 */
export function suggestFields(
  context: CompletionContext,
): CompletionResult | null {
  const { state, pos } = context;
  if (!state.facet(fieldsOn)) return null;
  const line = state.doc.lineAt(pos);
  const typed = /\{\{(\w*)$/.exec(state.sliceDoc(line.from, pos));
  if (typed === null) return null;
  const from = pos - typed[1].length;
  if (inCode(state, from - 2)) return null;
  // The rest of the name is written over. Not the "}}" after it: the list
  // is narrowed by the text from `from` to `to`, which it would empty.
  const rest = /^\w*/.exec(state.sliceDoc(pos, line.to))?.[0] ?? "";
  const options: Completion[] = FIELDS.map(([name, key], index) => ({
    label: name,
    detail: t(key),
    apply: (view, completion, at, to) =>
      view.dispatch({
        ...fieldInsert(view.state, name, at, to),
        annotations: pickedCompletion.of(completion),
      }),
    // In this order while nothing is typed.
    boost: -index,
  }));
  return { from, to: pos + rest.length, options, validFor: /^\w*$/ };
}

/**
 * Writes the field `name` closed with "}}" in place of `from` to `to`,
 * the "}}" right after it taken in, the cursor after it.
 */
export function fieldInsert(
  state: EditorState,
  name: string,
  from: number,
  to: number,
): TransactionSpec {
  const close = state.sliceDoc(to, to + 2) === "}}" ? 2 : 0;
  return insertCompletionText(state, `${name}}}`, from, to + close);
}

/**
 * The fields of templates in a note, `{{date}}`, `{{time}}`, `{{title}}`
 * and `{{cursor}}`, shown apart in the color of the accent, while the module
 * of templates is on: they are filled in when the note is a template, or
 * by "Fill in fields in this note". Not in code, where they are text.
 * They are suggested then too (`suggestFields`).
 */
export const templateFields = [
  fieldsOn.of(true),
  ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;

      constructor(view: EditorView) {
        this.decorations = fields.createDeco(view);
      }

      update(update: ViewUpdate) {
        // Parsing a long note finishes in the background: code found
        // later takes its fields back.
        if (syntaxTree(update.startState) !== syntaxTree(update.state)) {
          this.decorations = fields.createDeco(update.view);
        } else {
          this.decorations = fields.updateDeco(update, this.decorations);
        }
      }
    },
    { decorations: (plugin) => plugin.decorations },
  ),
  // Color only, in the font and size of the text around: the text takes
  // the same room with it or without it, so nothing shifts.
  EditorView.baseTheme({
    ".cm-template-field": { color: "var(--cb-accent)" },
  }),
];
