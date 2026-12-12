'use strict';

function createPagination() {
  const article = $('article');
  const progress = $('reading-progress');
  const previous = $('previous-chapter');
  const next = $('next-chapter');
  const edge = element('div', 'page-edge');
  reader.append(edge);
  let width = 0;
  let height = 0;
  let page = 0;
  let count = 1;
  let anchors = [];
  let contentsPages = [];
  let activeContents = -1;
  let jumpedContents = -1;
  let origin = 0;
  let gesture;
  let scrollFrame;
  let saveTimer;
  let pendingSave = false;

  function pageAt(rect) {
    return Math.floor((rect.left - origin + 1) / width);
  }

  function measureOrigin() {
    origin = reader.getBoundingClientRect().left - reader.scrollLeft;
  }

  function textRect(node, offset) {
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = walker.currentNode;
      if (offset < text.length) {
        const range = document.createRange();
        range.setStart(text, offset);
        range.setEnd(text, offset + 1);
        return range.getClientRects()[0];
      }
      offset -= text.length;
    }
  }

  function pageFor(node, offset = 0) {
    if (doc.pages) return Number(node.closest('.pdf-page')?.dataset.page || 1) - 1;
    const rect = (offset > 0 && textRect(node, offset)) || node.getClientRects()[0];
    return rect ? pageAt(rect) : 0;
  }

  function anchorOffset(node, pageIndex) {
    if (!node.matches('[data-paragraph]') || pageFor(node) === pageIndex) return 0;
    let start = 0;
    let end = node.textContent.length;
    while (start < end) {
      const middle = Math.floor((start + end) / 2);
      if (pageFor(node, middle) < pageIndex) start = middle + 1;
      else end = middle;
    }
    return start;
  }

  function record(location) {
    if (!doc || !width || !reader.clientWidth) return;
    const anchor = anchors[page];
    measureOrigin();
    state.positions[doc.id] = { page: page + 1, count, width, height,
      font: state.font, fontFamily: state.fontFamily,
      spacing: state.spacing, layoutVersion: 2,
      id: location?.id || anchor?.id || '',
      character: location?.character ?? (anchor ? anchorOffset(anchor, page) : 0) };
  }

  function update() {
    let current = jumpedContents;
    if (current < 0) {
      for (const entry of contentsPages) {
        if (entry.page > page) break;
        current = entry.index;
      }
    }
    if (current !== activeContents) {
      setCurrentContents(current);
      $('chapter-status').textContent = contentsLinks[current]?.button.textContent || '';
      activeContents = current;
    }
    previous.disabled = page === 0;
    next.disabled = page >= count - 1;
    progress.max = count;
    progress.value = page + 1;
    progress.disabled = count === 1;
    progress.setAttribute('aria-valuetext', '第 ' + (page + 1) + ' 页，共 ' + count + ' 页');
    $('reading-percent').value = (page + 1) + ' / ' + count;
  }

  function setLeft(left) {
    reader.scrollTo({ left, top: 0, behavior: 'instant' });
  }

  function go(index, animate = true, save = true, velocity = 0, selectedContents = -1) {
    gesture = null;
    cancelAnimationFrame(scrollFrame);
    scrollFrame = null;
    clearTimeout(saveTimer);
    const targetPage = Math.min(count - 1, Math.max(0, index));
    if (selectedContents >= 0 || targetPage !== page) jumpedContents = selectedContents;
    page = targetPage;
    const destination = page * width;
    const start = reader.scrollLeft;
    const distance = destination - start;
    pendingSave ||= save;
    if (!animate || Math.abs(distance) <= .5 ||
        document.documentElement.classList.contains('reduce-motion') ||
        matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setLeft(destination);
      finishTurn();
      return;
    }

    const duration = 140 + 160 * Math.sqrt(Math.min(1, Math.abs(distance) / width));
    // A cubic curve carries the drag velocity into the turn, then reaches the
    // target with zero velocity. Bound its initial slope so it never overshoots.
    const slope = Math.max(0, Math.min(3, velocity * duration / distance));
    const started = performance.now();
    function step(now) {
      const t = Math.max(0, Math.min(1, (now - started) / duration));
      const eased = t * (t * (3 - 2 * t) + slope * (1 - t) ** 2);
      setLeft(start + distance * eased);
      scrollFrame = t < 1 ? requestAnimationFrame(step) : null;
      if (t === 1) finishTurn();
    }
    scrollFrame = requestAnimationFrame(step);
  }

  function finishTurn() {
    // Changing footer text can reflow the entire EPUB. Wait until the page
    // has reached its destination before updating the footer and saving.
    update();
    if (pendingSave) saveTimer = setTimeout(flush, 180);
  }

  function flush() {
    if (!pendingSave) return;
    clearTimeout(saveTimer);
    pendingSave = false;
    record();
    persist();
  }

  function snapToPage() {
    if (scrollFrame || gesture?.dragging || !reader.clientWidth) return;
    const left = page * width;
    if (Math.abs(reader.scrollLeft - left) > .5 || reader.scrollTop) {
      setLeft(left);
    }
  }

  function layout(item) {
    // Saved dimensions belong to the previous layout. Keep its page as a fallback
    // and use the last committed text anchor when the viewport changes.
    const pendingPage = pendingSave && item === doc ? page : null;
    clearTimeout(saveTimer);
    pendingSave = false;
    width = reader.clientWidth;
    height = reader.clientHeight;
    if (!width || !height) return;
    article.style.setProperty('--page-height', height + 'px');
    const position = state.positions[item.id];
    const target = position && $(position.id);
    const anchor = target?.classList.contains('chapter') ? target.firstElementChild : target;
    const sameLayout = position?.width === width && position.height === height &&
      position.font === state.font && (position.fontFamily || 'original') === state.fontFamily &&
      (item.pages || (position.layoutVersion === 2 && position.spacing === state.spacing));
    count = item.pages ? item.pages.length : Math.max(1, Math.ceil(article.scrollWidth / width));
    edge.style.left = (count * width - 1) + 'px';
    measureOrigin();
    activeContents = -1;
    jumpedContents = -1;
    setCurrentContents(-1);
    contentsPages = contentsLinks.map(({ target }, index) => ({
      index, page: pageFor(contentsTarget(target)),
    })).sort((a, b) => a.page - b.page);
    anchors = [];
    const nodes = article.querySelectorAll(item.pages ? '.pdf-page' : '[data-paragraph], .chapter[id], header[id]');
    for (const node of nodes) {
      if (!item.pages && node.classList.contains('chapter')) {
        const first = node.firstElementChild;
        if (!first || first.hasAttribute('data-paragraph')) continue;
        const index = pageFor(first);
        anchors[index] ??= node;
        continue;
      }
      for (const rect of node.getClientRects()) anchors[pageAt(rect)] ??= node;
    }
    const fallback = position?.page ? position.page - 1 : 0;
    const location = anchor && (position.page || position.top) ? {
      id: position.id,
      character: position.character ??
        Math.floor(Math.max(0, Math.min(.999, position.offset || 0)) * anchor.textContent.length),
    } : null;
    go(pendingPage ?? (!sameLayout && location ? pageFor(anchor, location.character) : fallback), false, false);
    record(pendingPage === null ? location : null);
    persist();
  }

  function resize() {
    if (doc && reader.clientWidth && (reader.clientWidth !== width || reader.clientHeight !== height)) {
      layout(doc);
    }
  }

  function contentsTarget(target) {
    return target.classList.contains('chapter') ? target.firstElementChild || target : target;
  }

  function jump(target, offset, contentsIndex) {
    if (doc.pages && !target.closest('.pdf-page')) return;
    dismissSelection();
    measureOrigin();
    const destination = pageFor(contentsTarget(target), offset);
    go(destination, true, true, 0, contentsIndex);
  }

  function turn(delta) {
    if (!doc || !reader.clientWidth) return;
    dismissSelection();
    go(page + delta);
  }

  function finishGesture(event, cancelled) {
    const drag = gesture;
    gesture = null;
    if (!drag?.dragging) return;
    if (event.cancelable) event.preventDefault();
    const dx = event.changedTouches[0].clientX - drag.x;
    const threshold = Math.min(width * .24, event.timeStamp - drag.time < 330 ? 36 : 100);
    const delta = !cancelled && Math.abs(dx) >= threshold ? -Math.sign(dx) : 0;
    const velocity = !cancelled && event.timeStamp - drag.lastMove < 50 ? drag.velocity : 0;
    go(drag.page + delta, true, true, velocity);
  }

  previous.classList.remove('desktop-only');
  next.classList.remove('desktop-only');
  for (const [button, label, delta] of [[previous, '上一页', -1], [next, '下一页', 1]]) {
    button.setAttribute('aria-label', label);
    button.title = label;
    button.onclick = () => turn(delta);
  }
  progress.min = 1;
  progress.oninput = () => { dismissSelection(); go(Number(progress.value) - 1, false); };
  reader.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown'].includes(event.key) || selection) return;
    event.preventDefault();
    turn(['ArrowLeft', 'PageUp'].includes(event.key) ? -1 : 1);
  });
  reader.addEventListener('touchstart', event => {
    if (event.touches.length !== 1 || getSelection().toString()) {
      if (gesture?.dragging) go(gesture.page);
      gesture = null;
      return;
    }
    const { clientX: x, clientY: y } = event.touches[0];
    gesture = { x, y, page, time: event.timeStamp, dragging: false, velocity: 0,
      lastX: x, lastMove: event.timeStamp };
  }, { passive: true });
  reader.addEventListener('touchmove', event => {
    if (!gesture || event.touches.length !== 1) return;
    const { clientX, clientY } = event.touches[0];
    const dx = clientX - gesture.x;
    const dy = clientY - gesture.y;
    if (!gesture.dragging) {
      if (event.timeStamp - gesture.time > 280 || Math.abs(dy) > 14 && Math.abs(dy) >= Math.abs(dx)) {
        gesture = null;
        return;
      }
      if (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(dy) * 1.25 || getSelection().toString()) return;
      gesture.dragging = true;
      gesture.startLeft = reader.scrollLeft;
      cancelAnimationFrame(scrollFrame);
      scrollFrame = null;
      clearTimeout(saveTimer);
    }
    if (event.cancelable) event.preventDefault();
    const elapsed = event.timeStamp - gesture.lastMove;
    if (elapsed > 0) {
      const velocity = (gesture.lastX - clientX) / elapsed;
      gesture.velocity = (gesture.velocity + velocity) / 2;
      gesture.lastX = clientX;
      gesture.lastMove = event.timeStamp;
    }
    const left = gesture.startLeft - Math.max(-width, Math.min(width, dx));
    gesture.left = Math.min((count - 1) * width, Math.max(0, left));
    if (!scrollFrame) scrollFrame = requestAnimationFrame(() => {
      scrollFrame = null;
      setLeft(gesture.left);
    });
  }, { passive: false });
  reader.addEventListener('touchend', event => {
    const tap = gesture;
    const touch = event.changedTouches[0];
    const bounds = reader.getBoundingClientRect();
    const center = Math.abs(touch.clientX - bounds.left - bounds.width / 2) < bounds.width / 5 &&
      Math.abs(touch.clientY - bounds.top - bounds.height / 2) < bounds.height / 5;
    finishGesture(event, false);
    if (tap && !tap.dragging && event.timeStamp - tap.time < 300 && center &&
        Math.hypot(touch.clientX - tap.x, touch.clientY - tap.y) < 10 &&
        !event.target.closest('button, a, [data-note]')) {
      platform.centerTap();
    }
  }, { passive: false });
  reader.addEventListener('touchcancel', event => finishGesture(event, true));
  reader.addEventListener('scroll', snapToPage);
  new ResizeObserver(resize).observe(reader);

  return { layout, jump, turn, flush };
}
