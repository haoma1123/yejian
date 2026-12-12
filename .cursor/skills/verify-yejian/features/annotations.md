# Highlight and notes

Mark part of the original text and attach a note, then return to it from the annotation panel.

## Sub-features

- `mark` highlights selected glyphs in a chosen color and lists the saved excerpt.
- `note` creates, edits and deletes a note while preserving any remaining highlight.
- `return` reopens saved annotations and returns to their paragraph.

## How to get to it (user POV)

- Select text in `文档正文` and choose `高亮` or `写笔记`.
- Choose `批注` in the desktop side panel or `打开批注` in the phone footer. Click an excerpt to jump, `添加笔记` or `编辑笔记` to open the editor, and `取消高亮` to remove that mark.
- Click an underlined passage that has a note to reopen the editor. The editor also supports `删除笔记`.

## Driving it with Playwright

Preconditions: the doctor check succeeds. The default sample has a highlight on `时间不再由钟表计量` but none on `清晨的山里有雾`.

- Run `node .cursor/skills/verify-yejian/verify.cjs annotations $yejianProof`. The journey drags over `清晨的山里有雾`, chooses `樱粉高亮`, adds a note from `批注`, then uses `更改高亮颜色` to choose `天蓝`. After reload it checks the color and note. It follows the excerpt, edits and removes the note, and cancels the highlight.
- For the direct text-to-note path, use the same selection gesture, click `写笔记`, and save from the `笔记` dialog. Reopen it from the underlined text. Expect the saved note with the original excerpt, and a note entry in `批注`.

## Gotchas

- Drag over `清晨的山里有雾` only. The punctuation is outside the excerpt verified by the journey.
- The evidence after reload proves local persistence. A toast alone does not prove a saved annotation.
