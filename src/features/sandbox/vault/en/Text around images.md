# Text around images

Write `left` or `right` after the alt text of an image, and the lines below it go round it on the other side. A number after it is the most the image is drawn wide; without one, an image beside the text takes at most half the note. Or right-click an image and pick a side under **Wrap text**.

## An image on the right

![Mountains at sunset|right|200](attachments/mountains.svg)

This paragraph starts beside the picture and keeps to the left of it. Type here as anywhere else: the lines wrap at the edge of the image, not of the note.

The next paragraph goes on beside it too, for as long as the image lasts. Once the text is past its bottom edge, the lines take the whole width of the note again, as this one does when it runs long enough to get there. A few more words make sure it does: a lake, a leaf and some mountains are all this note has to show.

## An image on the left

![A lake|left|240](attachments/lake.svg)

Lists go round an image as well:

- a list item beside the lake
- another one
- and a third


Two blank lines in a row take the text below the picture, as this paragraph. To write on its empty side instead, put the cursor at the end of the list above, press Enter, and type.

## A small one

![A leaf|right|120](attachments/leaf.svg)

A small image takes little room: one paragraph goes round it, and the note goes on below.

## What starts below an image

![A leaf|left|120](attachments/leaf.svg)

Only this line is beside the leaf.

> A quote, a callout, a table, a block of code, a line or a heading always starts below the image, not beside it.

## How it is written

The mountains at the top of this note are written so, as text in the note. In a block of code Markdown is not drawn, so here it shows as it is typed:

```markdown
![Mountains at sunset|right|200](attachments/mountains.svg)
```

Other apps show the alt text as it is, “Mountains at sunset|right|200”, and the image as usual. Remove `right` or `left`, or pick **No wrapping**, and the image stands on its own again.

Next: [[Shortcuts]].
