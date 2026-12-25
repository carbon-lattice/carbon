import {
  completeFromList,
  pickedCompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
  type CompletionSource,
} from "@codemirror/autocomplete";
import { syntaxTree } from "@codemirror/language";
import { languages } from "@codemirror/language-data";
import { CALLOUT_TYPES } from "../live-preview/live-preview-callout";

/** Aliases and file extensions this short are offered too: "ts", "py". */
const SHORT = 4;

/**
 * The languages a code block can name, each by its name in lower case
 * ("typescript"), and by its short aliases and file extensions ("ts"),
 * with the name it is known by beside it; a short one only for the first
 * language that has it. A fence finds a language by any of them
 * (`codeLanguage`). Made once, the first time it is asked for.
 */
let languageOptions: Completion[] | null = null;
function codeLanguages(): Completion[] {
  if (languageOptions !== null) return languageOptions;
  const taken = new Set<string>();
  languageOptions = languages.flatMap((language) => {
    const name = language.name.toLowerCase().replaceAll(" ", "-");
    const short = [...language.alias, ...language.extensions].filter(
      (label) => label.length <= SHORT && /^[\w+#-]+$/.test(label),
    );
    const labels = [name, ...short].filter((label) => {
      if (taken.has(label)) return false;
      taken.add(label);
      return true;
    });
    return labels.map((label) => ({
      label,
      detail: language.name,
      // The name first, its short forms after, when both match as well.
      boost: label === name ? 1 : 0,
    }));
  });
  // Not a language to highlight: a diagram, drawn in place of the block.
  languageOptions.push({ label: "mermaid", detail: "Mermaid", boost: 1 });
  return languageOptions;
}

/**
 * Suggests the language of a code block after the "```" or "~~~" that
 * opens it: once a letter is typed, or all of them with Ctrl+Space; the
 * list narrows while the name is typed.
 */
export function suggestCodeLanguages(
  context: CompletionContext,
): CompletionResult | null {
  const typed = context.matchBefore(/^ {0,3}(?:`{3,}|~{3,})[\w+#.-]*/);
  if (typed === null) return null;
  const fence = /^ {0,3}(?:`{3,}|~{3,})/.exec(typed.text)?.[0] ?? "";
  const from = typed.from + fence.length;
  // A bare fence closes a block as often as it opens one: only asked.
  if (from === context.pos && !context.explicit) return null;
  return {
    from,
    options: codeLanguages(),
    validFor: /^[\w+#.-]*$/,
  };
}

/**
 * Suggests the type of a callout after "> [!": once a letter is typed, or
 * all of them with Ctrl+Space. Picking one closes the "]" and leaves room
 * for the title.
 */
export function suggestCalloutTypes(
  context: CompletionContext,
): CompletionResult | null {
  const typed = context.matchBefore(/^ {0,3}(?:> ?)+\[![\w-]*/);
  if (typed === null) return null;
  const from = typed.from + typed.text.indexOf("[!") + 2;
  if (from === context.pos && !context.explicit) return null;
  const closed = context.state.sliceDoc(context.pos, context.pos + 1) === "]";
  return {
    from,
    // "]" is written only if it is not there yet.
    options: CALLOUT_TYPES.map((type) => ({
      label: type,
      apply: closed ? type : `${type}] `,
    })),
    validFor: /^[\w-]*$/,
  };
}

/** Nodes of Markdown whose text is code: the language of the code there. */
const CODE = new Set(["FencedCode", "CodeBlock", "InlineCode"]);

/**
 * What the language at the cursor suggests itself, which the list of the
 * editor (`linkCompletion`) would leave out, as it names its own: HTML in
 * a note, a tag after "<", and in a tag its attributes and their values,
 * and the tag to close. Not in code, where it would be the suggestions of
 * the language of the block, as words of JavaScript, while code is typed.
 */
export async function suggestFromLanguage(
  context: CompletionContext,
): Promise<CompletionResult | null> {
  const { state, pos } = context;
  for (
    let node = syntaxTree(state).resolveInner(pos, -1);
    node.parent !== null;
    node = node.parent
  ) {
    if (CODE.has(node.name)) return null;
  }
  const sources = state
    .languageDataAt<CompletionSource | readonly (string | Completion)[]>(
      "autocomplete",
      pos,
    )
    .map((source) =>
      typeof source === "function" ? source : completeFromList(source),
    );
  for (const source of sources) {
    const result = await source(context);
    if (result !== null) return withWholeTags(result);
  }
  return null;
}

/** Elements HTML writes without a closing tag. */
const VOID = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

/**
 * The tags Markdown suggests after "<" are names alone, as "<sub": the
 * rest would be typed by hand, nothing closes it in a note. Picked, each
 * is put in whole, "<sub></sub>" with the cursor between, or "<br>" for
 * one that has no closing tag.
 */
function withWholeTags(result: CompletionResult): CompletionResult {
  if (!result.options.every((option) => /^<[\w-]+$/.test(option.label))) {
    return result;
  }
  return {
    ...result,
    options: result.options.map((option) => {
      const name = option.label.slice(1);
      const open = `${option.label}>`;
      const text = VOID.has(name) ? open : `${open}</${name}>`;
      return {
        ...option,
        apply: (view, _completion, from, to) =>
          view.dispatch({
            changes: { from, to, insert: text },
            selection: { anchor: from + open.length },
            annotations: pickedCompletion.of(option),
            userEvent: "input.complete",
          }),
      };
    }),
  };
}
