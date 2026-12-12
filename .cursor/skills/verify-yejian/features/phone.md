# Phone layout

Read in a single column and reveal navigation or more information when needed.

## Sub-features

- `drawers` verifies the document-first layout and opens contents, notes and the assistant.
- `jumps` returns to the document after using contents or an annotation.

## How to get to it (user POV)

- Use the logo (`打开书架`) or the footer button `打开目录` for the book drawer.
- Use `打开批注` in the footer or `AI 助读` in the header for the right drawer.
- Tap `关闭侧栏` or the dimmed area to return to reading.

## Driving it with Playwright

Preconditions: the doctor check succeeds, and the journey launches the 412 × 915 mobile browser context.

- Run `node .cursor/skills/verify-yejian/verify.cjs phone $yejianProof`. Expect the single-column reader initially, a jump from `目录`, a jump from the preloaded highlight in `批注`, and an available question input after opening `AI 助读`.
- To check drawer dismissal, click `关闭侧栏` and verify `AI 助读` has `aria-expanded="false"`. Open the drawer using `打开书架`, tap `关闭浮层`, and verify the document is usable again.

## Gotchas

- This is mobile viewport emulation. Long-press text selection and native browser controls should also be exercised on an actual phone when delivery targets one.
