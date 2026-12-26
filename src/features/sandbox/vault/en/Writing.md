# Writing

Carbon writes plain Markdown. In live preview the marks hide once the cursor leaves them: put the cursor on a line to see what it is made of.

## Text

**Bold**, _italic_, ~~struck through~~, ==highlighted==, `inline code` and [a link to the web](https://commonmark.org).

Footnotes show as numbers[^1]: rest the mouse on one to read it, click it to go to it. A footnote can be written in place, too.^[Like this one.]

The keyboard button above the note opens the formatting bar: select some text and press a button to mark it.

## Lists and tasks

- A list item
- Another one
    - Tab nests an item, Shift+Tab takes it back
- Enter on an empty item ends the list

1. Numbered lists
2. count themselves

- [x] Read the welcome note
- [ ] Click a checkbox to tick it
- [ ] Write a note of your own

## Quotes and callouts

> A quote is a line that starts with `>`.

> [!note]
> A callout is a quote with a type in brackets on its first line.

> [!warning] Mind the title
> It may have a title of its own, and any text inside.

> [!tip]- This one is folded
> A `-` after the type folds a callout, a `+` leaves it open. The arrow after the title does both.

Headings and lists fold too: rest the mouse on one and click the arrow at its left.

## Code

```ts
function greet(name: string): string {
  return `Hello, ${name}!`;
}

const isLong = (name: string) => name !== "" && name.length >= 10;
```

The arrow `=>` and the signs `!==` and `>=` are each drawn as one: these are ligatures of the font, and the file keeps the plain characters. Turn them off in Settings → Appearance with "Ligatures in code".

## Formulas

A formula in a line stands between dollar signs, as $e^{i\pi} + 1 = 0$. One on its own stands between double ones:

$$
\int_{-\infty}^{\infty} e^{-x^2} \, dx = \sqrt{\pi}
$$

Put the cursor in a formula to edit its TeX: the result shows below as you type.

## Diagrams

A code block of `mermaid` is drawn as a [diagram](https://mermaid.js.org):

```mermaid
flowchart LR
  Idea --> Note
  Note --> Link{Linked?}
  Link -- yes --> Graph
  Link -- no --> Note
```

## Spelling

Turn on the module "Spelling" in Settings → Modules: a mispelled word gets a wavy line, and the right mouse button on it offers what it could be.

## Several cursors

Alt+click puts one more cursor in, and what you type goes in at each. Shift+Alt and the mouse select a rectangle: try it on the marks of this list.

- [ ] Bread
- [ ] Milk
- [ ] Apples

## Printing

The menu with three dots above the note has "Export to PDF": choose to print to a file in the dialog that opens.

## Tables

| Shortcut | What it does  |
| -------- | ------------- |
| Ctrl+O   | Open a note   |
| Ctrl+P   | Every command |
| Ctrl+E   | Reading mode  |

---

Next: [[Linking notes]].

[^1]: The footnote itself. Click its number to go back.
