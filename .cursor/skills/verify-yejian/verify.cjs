#!/usr/bin/env node
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const tools = path.join(os.tmpdir(), 'yejian-verification-tools', 'node_modules', 'playwright');
const { chromium } = require(process.env.YEJIAN_PLAYWRIGHT || tools);

const app = pathToFileURL(path.resolve(__dirname, '../../../demo/index.html')).href;
const mode = process.argv[2] || 'annotations';
const evidence = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), 'yejian-proof-')));
const phone = { viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
const desktop = { viewport: { width: 1440, height: 920 } };

async function writeProof(page, name) {
  await page.screenshot({ path: path.join(evidence, `${name}.png`) });
  fs.writeFileSync(path.join(evidence, `${name}.aria.txt`), await page.locator('body').ariaSnapshot());
}

async function ready(page) {
  await page.goto(app);
  await page.getByRole('heading', { name: '山野慢行', exact: true }).waitFor();
  await page.getByRole('img', { name: '薄雾穿过层层山峦' }).evaluate(img => img.decode());
  await page.getByRole('article', { name: '文档正文' }).getByText('时间不再由钟表计量', { exact: true }).waitFor();
  assert.equal(page.url(), app);
}

async function dragFirstPhrase(page) {
  const paragraph = page.getByText(/^清晨的山里有雾。推开门时/);
  await paragraph.scrollIntoViewIfNeeded();
  const bounds = await paragraph.evaluate(node => {
    const range = document.createRange();
    range.setStart(node.firstChild, 0);
    range.setEnd(node.firstChild, '清晨的山里有雾'.length);
    const { left, right, top, height } = range.getBoundingClientRect();
    return { left, right, y: top + height / 2 };
  });
  await page.mouse.move(bounds.left + 1, bounds.y);
  await page.mouse.down();
  await page.mouse.move(bounds.right + 1, bounds.y, { steps: 12 });
  await page.mouse.up();
  await page.getByRole('toolbar', { name: '所选文字操作' }).waitFor();
  assert.equal(await page.evaluate(() => getSelection().toString()), '清晨的山里有雾');
}

const journeys = {
  async annotations(page, steps) {
    await dragFirstPhrase(page);
    await writeProof(page, 'selection');
    await page.getByRole('button', { name: '高亮', exact: true }).click();
    await writeProof(page, 'highlight-palette');
    await page.getByRole('button', { name: '樱粉高亮' }).click();
    const highlight = page.getByRole('article', { name: '文档正文' }).locator('mark').getByText('清晨的山里有雾', { exact: true });
    await highlight.waitFor();
    assert.equal(await highlight.getAttribute('data-color'), 'pink');
    steps.push('从正文拖选「清晨的山里有雾」，选择樱粉并看到原文高亮。');

    await page.getByRole('tab', { name: /^批注/ }).click();
    const notePanel = page.getByRole('tabpanel', { name: /^批注/ });
    const card = notePanel.getByRole('article').filter({ hasText: '清晨的山里有雾' });
    await card.getByRole('button', { name: '添加笔记' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: '笔记内容' }).fill('这句话把阅读带进清晨的山里。');
    await dialog.getByRole('button', { name: '保存笔记' }).click();
    await card.getByText('这句话把阅读带进清晨的山里。').waitFor();
    await card.getByRole('combobox', { name: '更改高亮颜色' }).selectOption('blue');
    await page.reload();
    await page.getByRole('tab', { name: /^批注/ }).click();
    await card.getByText('这句话把阅读带进清晨的山里。').waitFor();
    await highlight.waitFor();
    assert.equal(await highlight.getAttribute('data-color'), 'blue');
    await writeProof(page, 'annotations');
    steps.push('给高亮补写笔记，刷新后从批注面板重新看到笔记和原文高亮。');

    await card.getByRole('button', { name: '清晨的山里有雾' }).click();
    await page.locator('.jump-target').filter({ hasText: /^清晨的山里有雾/ }).waitFor();
    await card.getByRole('button', { name: '编辑笔记' }).click();
    await dialog.getByRole('textbox', { name: '笔记内容' }).fill('编辑后的笔记');
    await dialog.getByRole('button', { name: '保存笔记' }).click();
    await card.getByText('编辑后的笔记').waitFor();
    await card.getByRole('button', { name: '编辑笔记' }).click();
    await dialog.getByRole('button', { name: '删除笔记' }).click();
    await card.getByText('编辑后的笔记').waitFor({ state: 'detached' });
    await card.getByRole('button', { name: '取消高亮' }).click();
    await card.waitFor({ state: 'detached' });
    await highlight.waitFor({ state: 'detached' });
    steps.push('从列表跳回原文，编辑、删除笔记并取消高亮，检查列表和原文均已更新。');
  },
  async reading(page, steps) {
    await page.getByRole('navigation', { name: '目录' }).getByRole('button', { name: /溪流以南/ }).click();
    await page.locator('.jump-target').getByRole('heading', { name: '溪流以南' }).waitFor();
    await page.getByRole('button', { name: '文内搜索' }).click();
    const search = page.getByRole('searchbox', { name: '文内搜索' });
    await search.fill('昨夜的雨');
    await page.getByRole('button', { name: /昨夜的雨/ }).click();
    await page.locator('.jump-target').filter({ hasText: '昨夜的雨' }).waitFor();
    await writeProof(page, 'reading');
    await page.getByRole('button', { name: '阅读设置' }).click();
    const text = page.getByRole('article', { name: '文档正文' }).getByText(/^清晨的山里有雾。推开门时/);
    const before = await text.evaluate(node => getComputedStyle(node).fontSize);
    await page.getByRole('button', { name: '增大字号' }).click();
    assert.ok(parseFloat(await text.evaluate(node => getComputedStyle(node).fontSize)) > parseFloat(before));
    await page.getByText('暖棕', { exact: true }).click();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'sepia');
    await writeProof(page, 'theme-picker');
    await page.getByText('深夜', { exact: true }).click();
    await page.reload();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    steps.push('使用目录和搜索跳转，增大字号、切换深色模式，并在重开后核对主题。');
  },
  async library(page, steps) {
    const first = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: '打开文件' }).click();
    await (await first).setFiles({ name: '试读.txt', mimeType: 'text/plain', buffer: Buffer.from('来自手机的试读正文。') });
    await page.getByRole('heading', { name: '试读', exact: true }).waitFor();
    await page.reload();
    await page.getByRole('heading', { name: '试读', exact: true }).waitFor();
    const second = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: '打开文件' }).click();
    await (await second).setFiles({ name: '山路.md', mimeType: 'text/markdown', buffer: Buffer.from('# 林间\n读一段关于松树的文字。') });
    await page.getByRole('navigation', { name: '目录' }).getByRole('button', { name: /林间/ }).waitFor();
    const third = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: '打开文件' }).click();
    await (await third).setFiles(path.join(__dirname, 'fixtures', 'sample.mobi'));
    await page.getByRole('navigation', { name: '目录' }).getByRole('button', { name: /Chapter 2: Formatting/ }).click();
    await page.locator('.jump-target').getByRole('heading', { name: 'Chapter 2: Formatting' }).waitFor();
    await page.reload();
    await page.getByRole('heading', { name: 'Chapter 2: Formatting' }).waitFor();
    await writeProof(page, 'library');
    const invalid = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: '打开文件' }).click();
    await (await invalid).setFiles({ name: 'broken.mobi', mimeType: 'application/x-mobipocket-ebook', buffer: Buffer.from('invalid') });
    await page.getByRole('status', { name: '' }).filter({ hasText: '无法读取这个 MOBI' }).waitFor();
    await page.getByRole('heading', { name: 'Chapter 2: Formatting' }).waitFor();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('button', { name: /山野慢行.*EPUB/ }).click();
    await page.getByRole('heading', { name: '山野慢行', exact: true }).waitFor();
    assert.equal(await page.getByRole('article', { name: '文档正文' }).evaluate(node => node.getAnimations().length), 0);
    steps.push('通过文件选择器导入 TXT、Markdown 和 MOBI，核对目录、重开和损坏文件提示，并在减少动态效果模式下验证开书。');
  },
  async assistant(page, steps) {
    await page.getByRole('button', { name: '总结全文' }).click();
    await page.getByText(/^作者从晨雾中的村口/).waitFor();
    await page.getByRole('textbox', { name: '向当前文档提问' }).fill('作者为什么在林间停下？');
    await page.getByRole('button', { name: '发送问题' }).click();
    await page.getByText(/^作者把停下来当作/).waitFor();
    await page.getByRole('button', { name: /在林间停下 · 原文片段/ }).click();
    await page.locator('.jump-target').filter({ hasText: '行走的一部分' }).waitFor();
    await writeProof(page, 'assistant');
    await page.reload();
    await page.getByText(/^作者把停下来当作/).waitFor();
    steps.push('使用全文摘要，提交问题，点击原文引用，并在刷新后看到问答记录。');
  },
  async phone(page, steps) {
    assert.equal(await page.getByRole('button', { name: 'AI 助读' }).getAttribute('aria-expanded'), 'false');
    await writeProof(page, 'phone-reader');
    await page.getByRole('button', { name: '打开目录' }).click();
    await page.getByRole('navigation', { name: '目录' }).getByRole('button', { name: /在林间停下/ }).click();
    await page.locator('.jump-target').getByRole('heading', { name: '在林间停下' }).waitFor();
    await page.getByRole('button', { name: '打开批注' }).click();
    await page.getByRole('tabpanel', { name: /^批注/ }).getByRole('button', { name: '时间不再由钟表计量' }).click();
    await page.locator('.jump-target').filter({ hasText: '时间不再由钟表计量' }).waitFor();
    await page.getByRole('button', { name: 'AI 助读' }).click();
    await page.getByRole('textbox', { name: '向当前文档提问' }).waitFor();
    await writeProof(page, 'phone-assistant');
    steps.push('手机尺寸默认收起侧栏，从目录及批注跳转，再展开 AI 面板。');
  },
};

async function main() {
  assert.ok(mode === 'doctor' || Object.hasOwn(journeys, mode), `Unknown journey ${mode}`);
  fs.mkdirSync(evidence, { recursive: true });
  const browser = await chromium.launch(process.env.YEJIAN_BROWSER
    ? { executablePath: process.env.YEJIAN_BROWSER }
    : { channel: 'msedge' });
  const steps = [];
  const errors = [];
  const requests = [];
  let failed = false;
  try {
    const context = await browser.newContext(mode === 'phone' ? phone : desktop);
    const page = await context.newPage();
    page.setDefaultTimeout(5500);
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => { if (/^https?:/.test(request.url())) requests.push(request.url()); });
    try {
      await ready(page);
      steps.push(`已打开 ${app}，显示示例标题、图片和预置高亮。`);
      if (mode === 'annotations') await writeProof(page, 'desktop-reader');
      if (mode !== 'doctor') await journeys[mode](page, steps);
      assert.deepEqual(errors, [], 'Unexpected page errors');
      assert.deepEqual(requests, [], 'Unexpected network requests');
    } catch (error) {
      failed = true;
      steps.push(error.stack);
      await writeProof(page, `${mode}-failure`).catch(() => {});
    }
  } finally {
    await browser.close();
    fs.writeFileSync(path.join(evidence, `${mode}.log`), [...steps, `Page errors: ${JSON.stringify(errors)}`, `Network requests: ${JSON.stringify(requests)}`, `Browser closed. Result: ${failed ? 'FAIL' : 'PASS'}`].join('\n'));
  }
  console.log(`${mode}: ${failed ? 'FAIL' : 'PASS'} (${evidence})`);
  if (failed) process.exitCode = 1;
}

main().catch(error => { console.error(error); process.exitCode = 1; });
