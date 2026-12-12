# Reading and navigation

Read at a comfortable size, find a passage, or move to another chapter.

## Sub-features

- `navigate` finds a chapter through the table of contents, the footer controls, or the progress slider.
- `find` searches the current book and scrolls to a matching paragraph.
- `appearance` changes body text size and the color theme.

## How to get to it (user POV)

- The desktop contents are in the left sidebar. The phone footer has `打开目录`. The desktop footer also offers `上一章` and `下一章`.
- `阅读进度` is in the footer. `文内搜索` and `阅读设置` are in the top bar.

## Driving it with Playwright

Preconditions: the doctor check succeeds with the sample book open.

- Run `node .cursor/skills/verify-yejian/verify.cjs reading $yejianProof`. Expect a jump to `溪流以南`, a search result for `昨夜的雨` that jumps back to its paragraph, a larger font, a switch to `暖棕`, and the `深夜` theme after reload.
- For the footer route, choose `下一章`, then `上一章`; confirm the footer title changes each time. Focus `阅读进度` and press End. Confirm the footer displays `100%` in the sample.

## Gotchas

- Progress measures the scroll position in this demo. Use the default sample rather than a one-line document to verify the slider.
- Search matches literal text in paragraphs. A no-match search should show `没有找到匹配的文字。`.
