# AI reading assistant

Try the summary and question interface with a local sample and follow citations to the text.

## Sub-features

- `summary` displays the seeded summary and accepts the full-document or text-selection action.
- `question` accepts input or a suggested question and preserves the resulting conversation locally.
- `citations` links a response to the relevant paragraph.

## How to get to it (user POV)

- Open `AI 助读`, then `对话`. Use `总结全文`, `关于林间停留` or the input labeled `向当前文档提问`.
- In the document, select text and choose `总结` from `所选文字操作`.
- Click an original passage citation below the answer.

## Driving it with Playwright

Preconditions: the doctor check succeeds. The demo is displaying the built-in text.

- Run `node .cursor/skills/verify-yejian/verify.cjs assistant $yejianProof`. Expect the whole-document preview, the answer to `作者为什么在林间停下？`, a jump to the paragraph containing `行走的一部分`, and the saved conversation after reload.
- For the selection route, use the same drag as the annotation journey and click `总结`. Check for the query `总结所选文字`, the selected excerpt, and the source citation. For the prompt button route, click `关于林间停留` and check for its local sample answer.

## Gotchas

- The browser should issue zero HTTP requests. This journey verifies simulated answers and source navigation. Real AI service behavior has a separate production scope.
