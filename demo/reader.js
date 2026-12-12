'use strict';

const $ = id => document.getElementById(id);
const icons = {
  book: '<path d="M12 7a7 7 0 0 0-8-2v14a7 7 0 0 1 8 2 7 7 0 0 1 8-2V5a7 7 0 0 0-8 2Zm0 0v14"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>',
  sparkles: '<path d="M11 3c.5 4.5 2.5 6.5 7 7-4.5.5-6.5 2.5-7 7-.5-4.5-2.5-6.5-7-7 4.5-.5 6.5-2.5 7-7ZM19 14v6m-3-3h6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  'chevron-right': '<path d="m9 5 7 7-7 7"/>',
  'chevron-left': '<path d="m15 5-7 7 7 7"/>',
  message: '<path d="M20 15a3 3 0 0 1-3 3H8l-4 3V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3Z"/>',
  note: '<path d="M5 3h14v14l-4 4H5zM9 8h6m-6 4h6m0 9v-4h4"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.1M4 12h.1M4 18h.1"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9H3Z"/>',
  'arrow-up': '<path d="M12 19V5m-6 6 6-6 6 6"/>',
  highlight: '<path d="m4 15 10-10 5 5L9 20H4v-5Zm7-7 5 5M3 21h18"/>',
};

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function drawIcon(node, name) {
  node.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;
}

function icon(name, className = '') {
  const node = element('span', className);
  node.dataset.icon = name;
  drawIcon(node, name);
  return node;
}

document.querySelectorAll('[data-icon]').forEach(node => drawIcon(node, node.dataset.icon));

const sample = {
  id: 'mountain', title: '山野慢行', format: 'EPUB · 示例文档',
  subtitle: '在风和树之间，把时间留给自己',
  chapters: [
    ['山路的开始', [
      '清晨的山里有雾。推开门时，远处的山脊只露出一道灰绿色的轮廓，像一本刚翻开的书。村口还没有人，昨夜的雨停在树叶上，风一吹，便落下几滴。',
      '走进山野以后，时间不再由钟表计量。它落在一滴露水里，落在鞋底踏过苔藓的触感里，也落在你终于愿意停下来的那个片刻。',
      '我把地图折好，放回包里。并不是因为已经知道路怎么走，而是想先听一听脚下的石头，以及风从哪个方向来。',
    ]],
    ['在林间停下', [
      '爬到半山腰，我在一棵老松树下停下来。松针落了一层，坐下去比想象中柔软。林子很静，只有很远的鸟叫和近处偶尔的落叶声。',
      '停下来不是行走的中断，而是行走的一部分。水壶里的水还有些凉，我慢慢喝完，让眼睛适应树叶间明暗的变化。',
    ]],
    ['溪流以南', [
      '下到溪边，水从青灰色的石头间穿过去。之前从山上看，这只是一道浅色的线，走近才发现，每一截水声都有不同的高低。',
      '我在溪流以南找到一小片平地。阳光把石头晒暖，借来的时刻忽然显得很长。',
    ]],
    ['归途与余韵', [
      '回去时天已放晴，清晨的雾只剩山谷里几缕。沿着同一段路下山，路边的草和树终于有了来时未看见的颜色。',
      '慢行留下来的，是认真看过的细节。回到城市以后，我仍然记得，风在松林里转弯之前，会先让树顶轻轻响一下。',
    ]],
  ],
};

const storageKey = 'yejian-reader-demo-v1';
function restore() {
  try { return JSON.parse(localStorage.getItem(storageKey)) || {}; }
  catch { return {}; }
}
const saved = restore();
const themes = { light: ['原版', '#f4f1e9'], dark: ['深夜', '#252d25'], sepia: ['暖棕', '#ebd4b2'], mist: ['雾蓝', '#d6e6f5'], lavender: ['薰衣草', '#e9d9f0'] };
const fontFamilies = { original: '默认', sans: '黑体', serif: '宋体' };
const colors = { yellow: '浅黄', pink: '樱粉', green: '嫩绿', blue: '天蓝', purple: '淡紫' };
const sampleQuote = '时间不再由钟表计量';
const sampleQuoteStart = sample.chapters[0][1][1].indexOf(sampleQuote);
const state = {
  documents: saved.documents || [], positions: saved.positions || {},
  marks: saved.marks || { [sample.id]: [{
    id: 'sample-highlight', quote: sampleQuote, highlight: true, note: '',
    ranges: [{ id: 'c0-p1', start: sampleQuoteStart, end: sampleQuoteStart + sampleQuote.length }],
  }] },
  chats: saved.chats || {}, font: saved.font || 16,
  fontFamily: Object.keys(fontFamilies).includes(saved.fontFamily) ? saved.fontFamily : 'original',
  spacing: ['compact', 'standard', 'loose'].includes(saved.spacing) ? saved.spacing : 'standard',
  theme: Object.prototype.hasOwnProperty.call(themes, saved.theme) ? saved.theme : (saved.dark ? 'dark' : 'light'),
};
const mobile = matchMedia('(max-width: 870px)');
let doc = [sample, ...state.documents].find(item => item.id === saved.active) || sample;
let selection = null;
let noteDraft = null;
let toastTimer;
let jumpTimer;
let chapterIndex = 0;
let contentsLinks = [];
let importSequence = 0;
const reader = $('reader-scroll');
const platform = window.YejianPlatform;
const demoMode = () => !platform && doc.id === sample.id;
const marks = () => state.marks[doc.id] || [];
const chats = () => state.chats[doc.id] || [];

function persist() {
  try { localStorage.setItem(storageKey, JSON.stringify({ ...state, active: doc?.id })); }
  catch { toast('浏览器暂时无法保存，当前页面仍可继续阅读。'); }
}

function toast(message) {
  clearTimeout(toastTimer);
  $('toast').textContent = message;
  $('toast').hidden = false;
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 2300);
}

function paragraphs() {
  if (doc?.pages) return platform.pdfParagraphs(doc);
  return doc?.chapters.flatMap(([chapter, texts], chapterIndex) => texts.map((item, index) => ({
    id: `c${chapterIndex}-p${index}`, chapter, text: typeof item === 'string' ? item : item.text, item,
  }))) || [];
}

function recent() {
  const items = platform ? state.documents : [doc, ...[sample, ...state.documents].filter(item => item !== doc)];
  $('recent-documents').replaceChildren(...items.map(item => {
    const card = element('button', 'document-card');
    card.setAttribute('aria-current', String(item.id === doc?.id));
    const cover = item === sample ? element('img') : icon('note', 'document-icon');
    if (item === sample) { cover.src = 'assets/mountains.jpg'; cover.alt = ''; }
    const info = element('span', 'document-meta');
    info.append(element('strong', '', item.title), element('small', '', item.format));
    card.append(cover, info);
    card.onclick = () => platform ? platform.open(item) : openDocument(item);
    return card;
  }));
}

function docHeader() {
  const header = element('header');
  header.id = 'document-start';
  if (demoMode()) header.append(element('p', 'article-meta', '随笔 / 山林与生活'));
  header.append(element('h1', '', doc.title));
  if (demoMode()) {
    header.append(element('p', 'subtitle', doc.subtitle));
    const figure = element('figure', 'cover');
    const photo = element('img');
    photo.src = 'assets/mountains.jpg';
    photo.alt = '薄雾穿过层层山峦';
    figure.append(photo);
    header.append(figure);
  }
  return header;
}

function renderParagraph(para, text, item) {
  const entries = marks();
  const fragments = (platform && entries.length ? platform.locatedMarks(entries, doc) : entries)
    .flatMap(mark => mark.ranges.filter(range => range.id === para.id).map(range => ({ ...range, mark })));
  const styles = item?.styles || [];
  const images = item?.images || [];
  if (!fragments.length && !styles.length && !images.length) {
    para.textContent = text;
    return;
  }
  const edges = [...new Set([0, text.length, ...[...fragments, ...styles].flatMap(range => [range.start, range.end]),
    ...images.map(image => image.offset)])].sort((a, b) => a - b);
  para.replaceChildren(...edges.flatMap((start, index) => {
    const nodes = images.filter(image => image.offset === start).map(image => {
      const frame = element('span', 'book-image');
      const img = element('img');
      img.alt = image.alt;
      img.width = image.width;
      img.height = image.height;
      img.style.setProperty('--image-width', image.width + 'px');
      img.style.setProperty('--image-ratio', image.width / image.height);
      img.src = image.src;
      frame.append(img);
      return frame;
    });
    if (index === edges.length - 1) return nodes;
    const value = text.slice(start, edges[index + 1]);
    const active = fragments.filter(range => range.start <= start && range.end > start);
    const note = active.find(range => range.mark.note);
    const highlight = active.slice().reverse().find(range => range.mark.highlight);
    let content = document.createTextNode(value);
    for (const tag of ['strong', 'em']) {
      if (!styles.some(style => style.tag === tag && style.start <= start && style.end > start)) continue;
      const wrapper = element(tag);
      wrapper.append(content);
      content = wrapper;
    }
    if (note || highlight) {
      const span = element(highlight ? 'mark' : 'span', note && !highlight ? 'note-anchor' : '');
      span.append(content);
      if (highlight) span.dataset.color = highlight.mark.color || 'yellow';
      if (note) {
        span.dataset.note = 'true';
        span.onclick = () => { if (!getSelection().toString()) previewNote(note.mark, span); };
      }
      content = span;
    }
    const bookNote = styles.find(style => style.tag === 'book-note' && style.start <= start && style.end > start);
    if (bookNote) {
      const reference = element('button', 'book-note-reference');
      reference.type = 'button';
      reference.dataset.note = 'true';
      reference.setAttribute('aria-label', '查看原书注释 ' + value);
      reference.append(content);
      reference.onclick = () => showNotePreview('原书注释', bookNote.note, reference);
      content = reference;
    }
    return [...nodes, content];
  }));
}

function renderArticle() {
  if (doc.pages) { platform.renderPdf(doc, renderParagraph); renderContents(); return; }
  const groups = doc.chapters.map(([title, texts], index) => {
    const section = element('section', 'chapter');
    section.id = `chapter-${index}`;
    if (typeof texts[0] === 'string' || !texts.some(item => /^h[1-6]$/.test(item.tag))) {
      section.append(element('h2', '', title));
    }
    for (const [paragraphIndex, item] of texts.entries()) {
      const text = typeof item === 'string' ? item : item.text;
      const paragraph = element(item.tag === 'li' ? 'p' : item.tag || 'p');
      if (item.prefix) paragraph.dataset.prefix = item.prefix;
      if (item.depth) paragraph.style.setProperty('--list-depth', Math.min(6, item.depth));
      paragraph.id = `c${index}-p${paragraphIndex}`;
      paragraph.dataset.paragraph = '';
      renderParagraph(paragraph, text, item);
      section.append(paragraph);
    }
    return section;
  });
  $('article').replaceChildren(docHeader(), ...groups);
  renderContents();
}

function contentsFromHeadings() {
  const root = { level: 0, children: [] };
  const parents = [root];
  function add(title, target, level) {
    while (parents[parents.length - 1].level >= level) parents.pop();
    const entry = { title, target, level, children: [] };
    parents[parents.length - 1].children.push(entry);
    parents.push(entry);
  }
  doc.chapters.forEach(([title, blocks, level], index) => {
    const headings = blocks.flatMap((block, i) => block.heading || /^h[1-6]$/.test(block.tag)
      ? [{ ...block, index: i }] : []);
    const start = headings[0];
    if ((doc.format === 'EPUB' || doc.format === 'TXT') && start) {
      if (doc.format === 'EPUB' && start.index > 0 && start.text !== title) add(title, `chapter-${index}`, 1);
      for (const heading of headings) {
        add(heading.heading || heading.text, `c${index}-p${heading.index}`, heading.level || Number(heading.tag[1]));
      }
    } else {
      add(title, `chapter-${index}`, level || (start && Number(start.tag[1])) || 1);
    }
  });
  return root.children;
}

function setContentsBranch(toggle, branch, open) {
  branch.hidden = !open;
  toggle.setAttribute('aria-expanded', String(open));
}

function renderContents() {
  contentsLinks = [];
  let branchIndex = 0;
  function list(entries, prefix = '') {
    const menu = element('ul', 'contents-list');
    for (const [position, { title, target, children }] of entries.entries()) {
      const number = prefix + (position + 1);
      const item = element('li', 'contents-item');
      const row = element('div', 'contents-row');
      const label = element(target ? 'button' : 'span', 'chapter-link', title);
      label.dataset.contentsNumber = number;
      row.append(label);
      item.append(row);
      menu.append(item);
      if (target) {
        const index = contentsLinks.length;
        contentsLinks.push({ button: label, target: $(target) });
        label.onclick = () => jump(target, 0, index);
      }
      if (children.length) {
        const branch = list(children, number + '.');
        branch.id = 'contents-branch-' + ++branchIndex;
        branch.hidden = position !== 0 || Boolean(prefix);
        const toggle = element('button', 'contents-toggle');
        toggle.append(icon('chevron-right'));
        toggle.setAttribute('aria-label', title + '的小节');
        toggle.setAttribute('aria-controls', branch.id);
        toggle.setAttribute('aria-expanded', String(!branch.hidden));
        toggle.onclick = () => setContentsBranch(toggle, branch, branch.hidden);
        if (!target) {
          toggle.setAttribute('aria-label', title);
          toggle.prepend(label);
          toggle.classList.add('contents-group');
        }
        row.append(toggle);
        item.append(branch);
      }
    }
    return menu;
  }
  const headings = contentsFromHeadings();
  const entries = doc.contents?.some(entry => entry.children.length) ||
    (doc.contents && !headings.some(entry => entry.children.length)) ? doc.contents : headings;
  $('contents').replaceChildren(list(entries));
  if (platform && !doc.pages) {
    // Use the same chapter boundaries for navigation and pagination.
    function chapterStarts(branch) {
      for (const entry of branch) {
        const heading = entry.target && $(entry.target);
        if (!heading) { chapterStarts(entry.children); continue; }
        const chapter = heading.closest('.chapter');
        const start = heading === chapter.firstElementChild ? chapter : heading;
        const title = heading === chapter ? chapter.firstElementChild : heading;
        if (title?.matches('h1,h2,h3,h4,h5,h6')) title.classList.add('chapter-heading');
        if (start !== $('chapter-0')) start.classList.add('chapter-page-start');
      }
    }
    chapterStarts(entries);
  }
}

function setCurrentContents(index) {
  $('contents').querySelector('[aria-current]')?.removeAttribute('aria-current');
  const button = contentsLinks[index]?.button;
  if (!button) return;
  button.setAttribute('aria-current', 'location');
  let branch = button.closest('.contents-list');
  while (branch?.id) {
    if (branch.hidden) {
      setContentsBranch(branch.previousElementSibling.querySelector('.contents-toggle'), branch, true);
    }
    branch = branch.parentElement.closest('.contents-list');
  }
}

function updatePosition() {
  if (platform || !doc || !doc.chapters.length) return;
  const limit = reader.scrollHeight - reader.clientHeight;
  const percent = limit > 0 ? Math.round(reader.scrollTop / limit * 100) : 0;
  $('reading-progress').value = percent;
  $('reading-percent').value = `${percent}%`;
  let current = 0;
  const top = reader.getBoundingClientRect().top;
  doc.chapters.forEach((_, index) => {
    if ($(`chapter-${index}`).getBoundingClientRect().top <= top + 64) current = index;
  });
  chapterIndex = current;
  $('chapter-status').textContent = `${String(current + 1).padStart(2, '0')} / ${doc.chapters[current][0]}`;
  const currentLink = contentsLinks[current]?.button;
  if (currentLink && !currentLink.hasAttribute('aria-current')) setCurrentContents(current);
  $('previous-chapter').disabled = current === 0;
  $('next-chapter').disabled = current >= doc.chapters.length - 1;
}

function openDocument(item) {
  closeNotePreview();
  clearTimeout(jumpTimer);
  dismissSelection();
  platform?.leaving(doc);
  doc = item;
  platform?.reading(item);
  $('breadcrumb-title').textContent = doc.title;
  recent();
  renderArticle();
  $('article').getAnimations().forEach(animation => animation.cancel());
  if (platform) platform.restorePosition(doc);
  else reader.scrollTop = state.positions[doc.id] || 0;
  if (!platform && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    $('article').animate([{ opacity: .5 }, { opacity: 1 }], { duration: 210, easing: 'ease-out' });
  }
  updatePosition();
  renderNotes();
  renderAi();
  setLibrary(false);
  persist();
}

function jump(id, offset = 0, contentsIndex = -1) {
  closeNotePreview();
  const target = $(id) || (doc?.pages && $(id.replace(/^c(\d+)-p\d+$/, 'chapter-$1')));
  if (!target) return;
  setLibrary(false);
  if (mobile.matches) setPanel(false);
  if (platform) platform.jump(target, offset, contentsIndex);
  else target.scrollIntoView({ block: 'start' });
  document.querySelector('.jump-target')?.classList.remove('jump-target');
  target.classList.add('jump-target');
  clearTimeout(jumpTimer);
  jumpTimer = setTimeout(() => target.classList.remove('jump-target'), 1900);
}

function setPanel(open, tab) {
  if (open && mobile.matches) setLibrary(false);
  $('side-panel').hidden = !open;
  $('side-panel').parentElement.classList.toggle('panel-open', open);
  $('ai-toggle').setAttribute('aria-expanded', String(open));
  if (tab) showTab(tab);
  updateScrim();
}

function setLibrary(open) {
  if (open && mobile.matches) setPanel(false);
  $('library').classList.toggle('open', open);
  updateScrim();
}

function updateScrim() {
  $('scrim').hidden = !mobile.matches || ($('side-panel').hidden && !$('library').classList.contains('open'));
}

function showTab(tab) {
  for (const name of ['ai', 'notes']) {
    const current = name === tab;
    $(`tab-${name}`).setAttribute('aria-selected', String(current));
    $(`${name}-view`).hidden = !current;
  }
}

function showPopover(id) {
  for (const pair of [['search-popover', 'search-toggle'], ['type-popover', 'type-toggle']]) {
    $(pair[0]).hidden = pair[0] !== id;
    $(pair[1]).setAttribute('aria-expanded', String(pair[0] === id));
  }
}

function runSearch() {
  const query = $('search-input').value.trim().toLocaleLowerCase();
  const sources = doc?.pages ? platform.pdfSearch(doc) : paragraphs();
  const matches = query ? sources.filter(({ text }) => text.toLocaleLowerCase().includes(query)) : [];
  $('search-results').replaceChildren(...matches.map(({ id, chapter, text }) => {
    const start = Math.max(0, text.toLocaleLowerCase().indexOf(query) - 45);
    const preview = platform ? (start ? '…' : '') + text.slice(start, start + 165) +
      (text.length > start + 165 ? '…' : '') : text;
    const button = element('button', 'search-result', preview);
    button.append(element('small', '', chapter));
    button.onclick = () => { showPopover(null); jump(id, text.toLocaleLowerCase().indexOf(query)); };
    return button;
  }));
  if (query && !matches.length) $('search-results').append(element('p', 'empty', '没有找到匹配的文字。'));
}

function setAppearance() {
  document.documentElement.dataset.theme = state.theme;
  document.documentElement.dataset.readerFont = state.fontFamily;
  document.documentElement.dataset.readerSpacing = state.spacing;
  document.documentElement.style.setProperty('--body-size', `${state.font}px`);
  for (const input of $('theme-options').querySelectorAll('input')) {
    input.checked = input.value === state.theme;
    input.closest('.theme-option').classList.toggle('selected', input.checked);
  }
  $('smaller').disabled = Boolean(doc?.pages) || state.font <= 13;
  $('larger').disabled = Boolean(doc?.pages) || state.font >= 24;
  $('font-family').value = state.fontFamily;
  $('font-family').disabled = !doc || Boolean(doc.pages);
  platform?.appearance();
}

function changeTypography(changes) {
  if (platform) {
    if (!doc || doc.pages) return;
    dismissSelection();
    platform.savePosition();
    Object.assign(state, changes);
    setAppearance();
    platform.restorePosition(doc);
    return;
  }
  const top = reader.getBoundingClientRect().top;
  const anchor = [...document.querySelectorAll('[data-paragraph]')].find(node => node.getBoundingClientRect().bottom > top);
  const previous = anchor?.getBoundingClientRect().top;
  Object.assign(state, changes);
  setAppearance();
  if (anchor) reader.scrollTop += anchor.getBoundingClientRect().top - previous;
  persist();
}

function dismissSelection() {
  selection = null;
  $('selection-tools').hidden = true;
  showHighlightColors(false);
  getSelection()?.removeAllRanges();
}

function inspectSelection() {
  const chosen = getSelection();
  const toolbar = $('selection-tools');
  toolbar.hidden = true;
  showHighlightColors(false);
  selection = null;
  if (!chosen.rangeCount || !chosen.toString().trim()) return;
  const range = chosen.getRangeAt(0);
  if (!$('article').contains(range.startContainer) || !$('article').contains(range.endContainer)) return;
  function offset(node, boundary, offset) {
    const prefix = document.createRange();
    prefix.selectNodeContents(node);
    prefix.setEnd(boundary, offset);
    return prefix.toString().length;
  }
  const ranges = paragraphs().flatMap(({ id, text }) => {
    const node = $(id);
    if (!node || !range.intersectsNode(node)) return [];
    const start = node.contains(range.startContainer) ? offset(node, range.startContainer, range.startOffset) : 0;
    const end = node.contains(range.endContainer)
      ? offset(node, range.endContainer, range.endOffset)
      : text.length;
    return start < end ? [{ id, start, end, ...(platform ? { text: text.slice(start, end) } : {}) }] : [];
  });
  if (!ranges.length) return;
  selection = { ranges, quote: ranges.map(({ id, start, end }) => $(id).textContent.slice(start, end)).join('\n') };
  toolbar.hidden = false;
  positionSelectionTools(range.getBoundingClientRect());
}

function positionSelectionTools(box) {
  const toolbar = $('selection-tools');
  const width = toolbar.offsetWidth;
  const height = toolbar.offsetHeight;
  const above = box.top - height - 12;
  const bottom = innerHeight - height - 12;
  const below = box.bottom + 22;
  toolbar.style.left = `${Math.max(8, Math.min(innerWidth - width - 8, box.left + (box.width - width) / 2))}px`;
  toolbar.style.top = `${Math.max(60, Math.min(bottom, above >= 60 ? above : below))}px`;
}

function showHighlightColors(open) {
  $('highlight-selection').setAttribute('aria-expanded', String(open));
  $('highlight-colors').hidden = !open;
  if (open && getSelection().rangeCount) positionSelectionTools(getSelection().getRangeAt(0).getBoundingClientRect());
}

function saveMark(mark) {
  const entries = marks();
  const previous = entries.find(item => item.id === mark.id);
  const remaining = entries.filter(item => item.id !== mark.id);
  if (mark.highlight || mark.note) remaining.push(mark);
  state.marks[doc.id] = remaining;
  persist();
  const affected = new Set([...mark.ranges, ...(previous?.ranges || [])].map(range => range.id));
  for (const { id, text, item } of paragraphs().filter(item => affected.has(item.id))) {
    const node = $(id);
    if (node) renderParagraph(node, text, item);
  }
  renderNotes();
}

function selectionMark() {
  return marks().find(item => JSON.stringify(item.ranges) === JSON.stringify(selection.ranges))
    || { ...selection, id: globalThis.crypto?.randomUUID?.() || String(Date.now()), highlight: false, note: '' };
}

function editNote(mark) {
  dismissSelection();
  if (platform?.editNote(mark)) return;
  noteDraft = mark;
  $('note-quote').textContent = mark.quote;
  $('note-text').value = mark.note;
  $('delete-note').hidden = !mark.note;
  $('note-dialog').showModal();
  $('note-text').focus();
}

function finishNote(mark, note) {
  saveMark({ ...mark, note });
  toast(note ? '笔记已保存' : '已删除笔记');
}

function closeNotePreview() {
  const preview = $('note-preview');
  const wasOpen = !preview.hidden;
  preview.hidden = true;
  return wasOpen;
}

function previewNote(mark, anchor) {
  showNotePreview('批注 ' + (marks().findIndex(entry => entry.id === mark.id) + 1), mark.note, anchor,
    () => { closeNotePreview(); editNote(mark); });
}

function showNotePreview(title, text, anchor, edit) {
  const preview = $('note-preview');
  $('note-preview-title').textContent = title;
  $('note-preview-text').textContent = text;
  $('note-preview-edit').hidden = !edit;
  $('note-preview-edit').onclick = edit || null;
  preview.hidden = false;
  const area = reader.getBoundingClientRect();
  const source = anchor.getBoundingClientRect();
  const gap = 10;
  const top = area.top + gap;
  const bottom = area.bottom - gap - preview.offsetHeight;
  const beside = area.right - source.right >= preview.offsetWidth + 2 * gap;
  const left = beside ? source.right + gap : area.right - preview.offsetWidth - gap;
  const desired = beside ? source.top : source.bottom + gap <= bottom ?
    source.bottom + gap : source.top - preview.offsetHeight - gap;
  preview.style.left = Math.max(area.left + gap, left) + 'px';
  preview.style.top = Math.max(top, Math.min(bottom, desired)) + 'px';
}

function renderNotes() {
  const entries = marks();
  $('note-count').textContent = entries.length || '';
  $('notes-list').replaceChildren(...entries.map((mark, index) => {
    const card = element('article', 'note-card');
    const head = element('header');
    const located = !platform || platform.locatedMarks([mark], doc).length > 0;
    const paragraph = located && paragraphs().find(item => item.id === mark.ranges[0].id);
    const kind = element('span', '', [mark.highlight && '高亮', mark.note && '笔记'].filter(Boolean).join(' · '));
    if (mark.highlight) kind.prepend(colorDot(mark.color || 'yellow'));
    kind.prepend(element('span', 'note-index', String(index + 1)));
    head.append(kind, element('span', '', paragraph?.chapter || ''));
    const quote = element('button', 'quote-link', mark.quote);
    quote.onclick = () => located ? jump(mark.ranges[0].id, mark.ranges[0].start) : toast('原文已变化，这条批注的原位置不可用。');
    if (!located) quote.append(element('small', 'stale-mark', '原位置不可用'));
    card.append(head, quote);
    if (mark.note) card.append(element('p', '', mark.note));
    const actions = element('div', 'note-actions');
    const edit = element('button', 'quiet-button', mark.note ? '编辑笔记' : '添加笔记');
    edit.onclick = () => editNote(mark);
    actions.append(edit);
    if (mark.highlight) {
      const recolor = element('select', 'quiet-button');
      recolor.setAttribute('aria-label', '更改高亮颜色');
      for (const [color, label] of Object.entries(colors)) recolor.add(new Option(label, color, false, color === (mark.color || 'yellow')));
      recolor.onchange = () => {
        saveMark({ ...mark, color: recolor.value });
        [...$('notes-list').querySelectorAll('.note-card')].find(node => node.dataset.annotation === mark.id)?.querySelector('select')?.focus();
      };
      card.dataset.annotation = mark.id;
      const remove = element('button', 'quiet-button', '取消高亮');
      remove.onclick = () => saveMark({ ...mark, highlight: false });
      actions.append(recolor, remove);
    }
    card.append(actions);
    return card;
  }));
  if (!entries.length) $('notes-list').append(element('p', 'empty', '选中正文，即可高亮或添加笔记。'));
}

function colorDot(color) {
  const dot = element('span', 'mark-dot');
  dot.dataset.color = color;
  dot.setAttribute('aria-hidden', 'true');
  return dot;
}

function citation(id, label) {
  const button = element('button', 'citation', label);
  button.onclick = () => jump(id);
  return button;
}

const sampleAnswer = {
  question: '作者为什么强调「慢行」？',
  text: '慢行让作者重新留意身边的细节。山里的时间由露水、苔藓和愿意停下的片刻来感受。',
  id: 'c0-p1',
};

function renderAi() {
  if (platform) { platform.renderAi(); return; }
  const summary = $('summary');
  summary.hidden = !demoMode();
  const title = element('div', 'summary-title');
  title.append(icon('sparkles'), document.createTextNode('文档摘要'));
  summary.replaceChildren(title, element('p', '', '一篇关于山中步行的随笔。作者从清晨的山雾出发，途经松林与溪流，在放慢脚步后重新看见原本忽略的细节。'), citation('c0-p0', '↗ 第 1 章 · 山路的开始'));
  const messages = demoMode() ? [sampleAnswer, ...chats()] : chats();
  $('messages').replaceChildren(...messages.flatMap(message => {
    const question = element('div', 'question-bubble', message.question);
    const answer = element('div', 'answer');
    const body = element('div');
    const source = paragraphs().find(item => item.id === message.id);
    body.append(element('p', '', message.text));
    if (source) body.append(citation(source.id, `↗ ${source.chapter} · 原文片段`));
    answer.append(icon('sparkles', 'panel-emblem'), body);
    return [question, answer];
  }));
  $('suggestions').replaceChildren(...['总结全文', ...(demoMode() ? ['关于林间停留'] : [])].map(label => {
    const button = element('button');
    button.append(icon('sparkles'), document.createTextNode(label));
    button.onclick = () => label === '总结全文' ? summarize() : answerQuestion('作者为什么在林间停下？');
    return button;
  }));
}

function appendChat(message) {
  state.chats[doc.id] = [...chats(), message];
  persist();
  setPanel(true, 'ai');
  renderAi();
  $('ai-scroll').scrollTop = $('ai-scroll').scrollHeight;
}

function summarize(selected) {
  if (platform) { platform.summarize(selected); return; }
  const excerpt = selected?.quote || paragraphs().slice(0, 3).map(item => item.text).join(' ');
  const text = demoMode() && !selected
    ? '作者从晨雾中的村口走进山野，在松林停下、听溪水穿过石头，最后沿原路返回。全文记录了慢行带来的注意力变化。'
    : `摘录预览：${excerpt.slice(0, 170)}${excerpt.length > 170 ? '…' : ''}`;
  appendChat({ question: selected ? '总结所选文字' : '总结全文', text, id: selected?.ranges[0].id || paragraphs()[0]?.id });
}

function answerQuestion(question) {
  if (platform) { platform.ask(question); return; }
  if (demoMode() && /慢行|时间/.test(question)) { appendChat({ ...sampleAnswer, question }); return; }
  if (demoMode() && /林间|停下|松林/.test(question)) {
    appendChat({ question, text: '作者把停下来当作行走的一部分。在松树下喝水和休息，让他有时间留意树叶间的明暗变化。', id: 'c1-p1' });
    return;
  }
  const phrase = question.toLocaleLowerCase().replace(/[？?。]+$/, '');
  const source = paragraphs().find(item => item.text.toLocaleLowerCase().includes(phrase));
  appendChat({ question, text: source ? `找到一段相关原文：${source.text.slice(0, 170)}` : '当前文档未找到足够依据。可以试试直接输入原文中的关键词。', id: source?.id });
}

function parseFile(file, text) {
  const markdown = /\.(md|markdown)$/i.test(file.name);
  const title = file.name.replace(/\.[^.]+$/, '');
  const chapters = [];
  let heading = '正文';
  let level = 1;
  let lines = [];
  function finish() {
    const texts = lines.join('\n').split(/\n\s*\n/).map(part => part.trim()).filter(Boolean);
    if (texts.length) chapters.push([heading, texts, level]);
    lines = [];
  }
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    const matched = markdown ? line.match(/^(#{1,6})\s+(.+)$/) : null;
    if (matched) { finish(); level = matched[1].length; heading = matched[2]; }
    else lines.push(line);
  }
  finish();
  return { id: `file:${file.name}:${file.size}:${file.lastModified}`, title, format: markdown ? 'Markdown' : 'TXT', chapters };
}

async function parseMobi(file) {
  const { MOBI, isMOBI } = window.YejianMobi;
  if (!await isMOBI(file)) throw new Error('这个文件不是可识别的 MOBI。');
  const inflate = async bytes => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  const book = await new MOBI({ unzlib: inflate }).open(file);
  const title = book.metadata?.title || file.name.replace(/\.mobi$/i, '');
  const chapters = [];
  for (const section of book.sections) {
    const parsed = await section.createDocument();
    let heading = '正文';
    let level = 1;
    let texts = [];
    let buffer = '';
    const flush = () => {
      const paragraph = buffer.trim().replace(/[^\S\n]+/g, ' ');
      if (paragraph) texts.push(paragraph);
      buffer = '';
    };
    const finish = () => {
      flush();
      if (texts.length) chapters.push([heading, texts, level]);
      texts = [];
    };
    function read(node) {
      if (node.nodeType === Node.TEXT_NODE) { buffer += node.nodeValue; return; }
      const tag = node.localName?.toLowerCase();
      if (!tag || /^(script|style|svg|iframe|object|noscript|template)$/.test(tag)) return;
      if (/^h[1-6]$/.test(tag)) {
        finish();
        level = Number(tag[1]);
        heading = node.textContent.trim() || '正文';
        return;
      }
      if (tag === 'br') { buffer += '\n'; return; }
      const block = /^(p|div|li|blockquote|section|article|pre|tr|hr)$/.test(tag);
      if (block) flush();
      node.childNodes.forEach(read);
      if (block) flush();
    }
    const body = parsed.body || parsed.querySelector('body');
    if (body) read(body);
    finish();
  }
  return { id: `file:${file.name}:${file.size}:${file.lastModified}`, title, format: 'MOBI', chapters };
}

$('file-input').onchange = async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  const sequence = ++importSequence;
  if (!/\.(txt|md|markdown|mobi)$/i.test(file.name)) { toast('Demo 支持打开 TXT、Markdown 和 MOBI。'); return; }
  const mobi = /\.mobi$/i.test(file.name);
  if (file.size > (mobi ? 20_000_000 : 1_000_000)) { toast(mobi ? '请选择不超过 20 MB 的 MOBI。' : '请选择不超过 1 MB 的文本文件。'); return; }
  try {
    const next = mobi ? await parseMobi(file) : parseFile(file, await file.text());
    if (sequence !== importSequence) return;
    if (!next.chapters.length) { toast('文件没有可读的文字。'); return; }
    state.documents = [next, ...state.documents.filter(item => item.id !== next.id)].slice(0, 4);
    openDocument(next);
  } catch (error) {
    if (sequence !== importSequence) return;
    toast(error.message === '此 MOBI 有 DRM 保护。' ? error.message : mobi ? '无法读取这个 MOBI，请确认文件完整且未加密。' : '文件读取失败，请重新选择。');
  }
};

$('home').onclick = () => mobile.matches ? setLibrary(!$('library').classList.contains('open')) : $('open-file').focus();
$('open-file').onclick = () => $('file-input').click();
$('contents-toggle').onclick = () => setLibrary(true);
$('notes-toggle').onclick = () => setPanel(true, 'notes');
$('ai-toggle').onclick = () => setPanel($('side-panel').hidden || $('ai-view').hidden, 'ai');
$('panel-close').onclick = () => setPanel(false);
$('scrim').onclick = () => { setPanel(false); setLibrary(false); };
$('tab-ai').onclick = () => showTab('ai');
$('tab-notes').onclick = () => showTab('notes');
$('previous-chapter').onclick = () => jump(`chapter-${chapterIndex - 1}`);
$('next-chapter').onclick = () => jump(`chapter-${chapterIndex + 1}`);
$('search-toggle').onclick = () => {
  const open = $('search-popover').hidden;
  showPopover(open ? 'search-popover' : null);
  if (open) { runSearch(); $('search-input').focus(); }
};
$('search-input').oninput = runSearch;
$('type-toggle').onclick = () => showPopover($('type-popover').hidden ? 'type-popover' : null);
$('smaller').onclick = () => changeTypography({ font: Math.max(13, state.font - 1) });
$('larger').onclick = () => changeTypography({ font: Math.min(24, state.font + 1) });
for (const [family, name] of Object.entries(fontFamilies)) $('font-family').add(new Option(name, family));
$('font-family').onchange = event => changeTypography({ fontFamily: event.target.value });
for (const [theme, [name, swatch]] of Object.entries(themes)) {
  const label = element('label', 'theme-option');
  const radio = element('input');
  radio.type = 'radio';
  radio.name = 'reader-theme';
  radio.value = theme;
  const chip = element('span', 'theme-chip');
  chip.style.setProperty('--theme-chip', swatch);
  radio.onchange = () => { state.theme = theme; setAppearance(); persist(); };
  label.append(radio, chip, document.createTextNode(name));
  $('theme-options').append(label);
}
$('reading-progress').oninput = event => { reader.scrollTop = (reader.scrollHeight - reader.clientHeight) * Number(event.target.value) / 100; };
let scrollSave;
reader.addEventListener('scroll', () => {
  if (platform) return;
  $('selection-tools').hidden = true;
  updatePosition();
  if (!doc) return;
  state.positions[doc.id] = reader.scrollTop;
  clearTimeout(scrollSave);
  scrollSave = setTimeout(persist, 150);
});
window.addEventListener('pagehide', persist);
window.addEventListener('resize', updatePosition);
mobile.addEventListener('change', () => { setLibrary(false); setPanel(!mobile.matches); });
document.addEventListener('selectionchange', inspectSelection);
$('selection-tools').addEventListener('pointerdown', event => event.preventDefault());
$('highlight-selection').onclick = () => { if (selection) showHighlightColors($('highlight-colors').hidden); };
for (const [color, label] of Object.entries(colors)) {
  const button = element('button');
  button.setAttribute('aria-label', `${label}高亮`);
  button.title = label;
  button.append(colorDot(color));
  button.onclick = () => {
    if (!selection) return;
    const mark = selectionMark();
    dismissSelection();
    saveMark({ ...mark, highlight: true, color });
    toast('已添加高亮');
  };
  $('highlight-colors').append(button);
}
$('note-selection').onclick = () => { if (selection) editNote(selectionMark()); };
$('summarize-selection').onclick = () => {
  if (!selection) return;
  const selected = selection;
  dismissSelection();
  summarize(selected);
};
$('close-note').onclick = () => $('note-dialog').close();
$('delete-note').onclick = () => {
  $('note-dialog').close();
  finishNote(noteDraft, '');
};
$('note-form').onsubmit = event => {
  event.preventDefault();
  const note = $('note-text').value.trim();
  if (!note) { $('note-text').focus(); return; }
  $('note-dialog').close();
  finishNote(noteDraft, note);
};
$('ask-form').onsubmit = event => {
  event.preventDefault();
  const question = $('question').value.trim();
  if (!question) return;
  $('question').value = '';
  answerQuestion(question);
};
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('#note-preview, [data-note]')) closeNotePreview();
  for (const [popover, toggle] of [['search-popover', 'search-toggle'], ['type-popover', 'type-toggle']]) {
    if (!$(popover).hidden && !$(popover).contains(event.target) && !$(toggle).contains(event.target)) showPopover(null);
  }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !$('note-dialog').open) { closeNotePreview(); showPopover(null); dismissSelection(); }
});
$('note-preview-close').onclick = closeNotePreview;
reader.addEventListener('scroll', closeNotePreview);
window.addEventListener('resize', closeNotePreview);

setAppearance();
if (platform) platform.start();
else {
  setPanel(!mobile.matches, 'ai');
  openDocument(doc);
}
