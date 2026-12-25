---
status: draft
rating: 8
---

# Search

Ctrl+Shift+F searches the text of every note. While the field is empty, it lists all that can be asked for. Try these here:

| Search                | What it finds                                     |
| --------------------- | ------------------------------------------------- |
| `tomatoes OR lake`    | Notes with either word                            |
| `carbon -tag:sandbox` | "Carbon", but not in notes with the tag `sandbox` |
| `task-todo:morning`   | Tasks to do with the word "morning"               |
| `task-done:""`        | Every note with a task done                       |
| `line:(pattern alexander)` | Both words on one line                       |
| `file:review`         | Notes with "review" in the name                   |
| `[rating:>5]`         | Notes whose property `rating` is above 5: this one |
| `/tom\w+es/`          | A regular expression                              |

The button at the right of the field sorts what is found.

Next: [[Shortcuts]].
