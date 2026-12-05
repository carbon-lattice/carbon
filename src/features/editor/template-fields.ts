import { syntaxTree } from "@codemirror/language";
import type { SyntaxNode } from "@lezer/common";
import {
  Decoration,
  EditorView,
  MatchDecorator,
  ViewPlugin,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";

/** The fields of templates the core fills in (`fillTemplate`). */
const FIELD = /\{\{(?:date|time|title|cursor)\}\}/g;

/** Where a field is only text: code, inline or in a block. */
const CODE = /^(InlineCode|FencedCode|CodeBlock|CodeText)$/;

const mark = Decoration.mark({ class: "cm-template-field" });

const fields = new MatchDecorator({
  regexp: FIELD,
  decorate(add, from, to, _match, view) {
    for (
      let node: SyntaxNode | null = syntaxTree(view.state).resolveInner(
        from,
        1,
      );
      node !== null;
      node = node.parent
    ) {
      if (CODE.test(node.name)) return;
    }
    add(from, to, mark);
  },
});

/**
 * The fields of templates in a note, `{{date}}`, `{{time}}`, `{{title}}`
 * and `{{cursor}}`, shown apart in the color of the accent, while the module
 * of templates is on: they are filled in when the note is a template, or
 * by "Fill in fields in this note". Not in code, where they are text.
 */
export const templateFields = [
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
