# Local documents

Open a text document through the file picker and switch between recent documents.

## Sub-features

- `import-text` loads UTF-8 plain text.
- `import-markdown` uses Markdown headings in the contents.
- `import-mobi` reads a DRM-free MOBI and jumps to a chapter.
- `recent` restores an opened document after a reload and can switch back to the sample.

## How to get to it (user POV)

- Choose `打开文件` in `我的书架`. On a phone, first open the book drawer from `打开书架` or `打开目录`.
- Pick a title from `我的书架` to switch documents.

## Driving it with Playwright

Preconditions: the doctor check succeeds. The journey supplies UTF-8 files to the actual file picker event.

- Run `node .cursor/skills/verify-yejian/verify.cjs library $yejianProof`. Expect the TXT title after reload, the Markdown heading in `目录`, and a jump to `Chapter 2: Formatting` in the MOBI. Expect the chapter still available after reload and the sample title after clicking it in `我的书架`.
- To exercise an error, use the same file chooser action with a PDF fixture. Expect `Demo 支持打开 TXT、Markdown 和 MOBI。` and the previous document to remain displayed.

## Gotchas

- `fixtures/sample.mobi` is a CC0 test file from [SampleFiles.com](https://samplefiles.com/document/mobi/). The MOBI path imports reflowable text and headings.
- The shipped EPUB sample is embedded in the demo. EPUB, PDF and DOCX imports are outside this journey's supported inputs.
