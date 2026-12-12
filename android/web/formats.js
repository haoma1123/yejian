'use strict';

window.YejianFormats = (() => {
  const strip = name => name.replace(/\.[^.]+$/, '');
  const error = message => { throw new Error(message); };
  const parseXml = text => {
    const document = new DOMParser().parseFromString(text, 'application/xml');
    if (document.querySelector('parsererror')) error('文档内部结构已损坏。');
    return document;
  };
  const descendants = (node, name) => Array.from(node.getElementsByTagNameNS('*', name));
  const attr = (node, name) => Array.from(node?.attributes || []).find(item => item.localName === name)?.value;
  const normalize = text => text.trim().replace(/\s+/g, ' ');
  const block = (tag, text) => ({ tag, text });
  const imageType = /\.(png|jpe?g|gif|webp|avif|bmp|svg)$/i;
  const inlineImage = /^data:image\/(?:png|jpeg|gif|webp|avif|bmp|svg\+xml);base64,[a-z0-9+/=\s]+$/i;

  function attachImages(blocks, images) {
    if (!images.length) return;
    const last = blocks.at(-1) || block('p', '');
    if (!blocks.length) blocks.push(last);
    (last.images ||= []).push(...images.map(image => ({ ...image, offset: last.text.length })));
  }

  function decoratedBlock(tag, raw, spans, images = [], preserveSpace = false) {
    const leading = raw.length - raw.trimStart().length;
    const trimmed = raw.trim();
    const clean = value => preserveSpace ? value : value.replace(/[^\S\n]+/g, ' ');
    const item = block(tag, clean(trimmed));
    const offsets = new Map();
    const offset = index => {
      if (!offsets.has(index)) offsets.set(index, clean(trimmed.slice(0, Math.max(0, index - leading))).length);
      return offsets.get(index);
    };
    if (spans.length) item.styles = spans.map(span =>
      ({ ...span, start: offset(span.start), end: offset(span.end) })).filter(span => span.end > span.start);
    if (images.length) item.images = images.map(image => ({ ...image, offset: offset(image.offset) }));
    return item;
  }

  function decode(bytes) {
    for (const encoding of ['utf-8', 'gb18030']) {
      try {
        const name = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' :
          bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : encoding;
        return new TextDecoder(name, { fatal: true }).decode(bytes);
      } catch {}
    }
    return new TextDecoder().decode(bytes);
  }

  function fromText(bytes, name, markdown) {
    const text = decode(bytes).replace(/\r\n?/g, '\n');
    if (markdown) {
      const output = chaptersFromHtml(marked.parse(text));
      return { chapters: output, title: strip(name), format: 'Markdown' };
    }
    const heading = /^第[\d０-９一二三四五六七八九十百千万零〇两]+([部卷篇章节回])(?:[\s、：:.-]*[^\n]{0,42})$/;
    const levels = { 部: 1, 卷: 1, 篇: 1, 章: 2, 回: 2, 节: 3 };
    const texts = text.split(/\n\s*\n/).map(part => part.trim()).filter(Boolean).map(part => {
      const first = part.split('\n', 1)[0];
      const match = heading.exec(first);
      if (!match) return part;
      const level = levels[match[1]];
      return { tag: part === first ? 'h' + level : 'p', text: part, heading: first, level };
    });
    return { chapters: [['正文', texts]], title: strip(name), format: 'TXT' };
  }

  function readBlocks(root, anchors, imageSource = src => inlineImage.test(src) ? src : '', bookNote = () => '') {
    const blocks = [];
    let pending = '';
    let spans = [];
    let images = [];
    let waitingImages = [];
    let depth = 0;
    function locate(node) {
      const id = node.id || (node.localName === 'a' && node.getAttribute('name'));
      if (id && anchors?.has(id) && anchors.get(id) === null) anchors.set(id, blocks.length);
    }
    const flush = (tag = 'p') => {
      if (pending.trim()) {
        const item = decoratedBlock(tag, pending, spans, images, tag === 'pre');
        if (waitingImages.length) item.images = [...waitingImages, ...item.images || []];
        blocks.push(item);
        waitingImages = [];
      } else {
        waitingImages.push(...images.map(image => ({ ...image, offset: 0 })));
      }
      pending = '';
      spans = [];
      images = [];
    };
    function read(node) {
      if (node.nodeType === Node.TEXT_NODE) { pending += node.nodeValue; return; }
      const tag = node.localName?.toLowerCase();
      if (!tag || /^(script|style|svg|iframe|object|embed|audio|video|noscript|template|head|form)$/.test(tag)) return;
      const boundary = /^(p|div|blockquote|section|article|tr|td|th|hr|figure|figcaption|dl|dt|dd)$/.test(tag);
      if (boundary || /^(h[1-6]|pre|li)$/.test(tag)) flush();
      locate(node);
      if (tag === 'br') { pending += '\n'; return; }
      if (tag === 'a') {
        const note = bookNote(node);
        if (note) {
          const start = pending.length;
          pending += node.textContent.trim() || '※';
          spans.push({ tag: 'book-note', start, end: pending.length, note });
          return;
        }
      }
      if (tag === 'img' || tag === 'image') {
        const alt = node.getAttribute('alt') || '';
        const src = imageSource(node.getAttribute('src') || node.getAttribute('href') || attr(node, 'href') || '');
        if (src) images.push({ src, alt, offset: pending.length });
        pending += alt;
        return;
      }
      if (/^(strong|b|em|i)$/.test(tag)) {
        const start = pending.length;
        const currentSpans = spans;
        node.childNodes.forEach(read);
        if (spans === currentSpans && pending.length > start) {
          spans.push({ tag: /^(strong|b)$/.test(tag) ? 'strong' : 'em', start, end: pending.length });
        }
        return;
      }
      if (/^h[1-6]$/.test(tag)) {
        if (anchors) node.querySelectorAll('[id], a[name]').forEach(locate);
        const text = normalize(node.textContent);
        if (text) {
          const item = block(tag, text);
          if (waitingImages.length) item.images = waitingImages;
          waitingImages = [];
          blocks.push(item);
        }
        return;
      }
      if (tag === 'pre') {
        if (anchors) node.querySelectorAll('[id], a[name]').forEach(locate);
        pending = node.textContent;
        flush('pre');
        return;
      }
      if (tag === 'li') {
        const start = blocks.length;
        const list = node.parentElement;
        const level = depth++;
        node.childNodes.forEach(child => {
          if (/^(ol|ul)$/.test(child.localName || '')) {
            flush('li');
            read(child);
          } else if (child.localName === 'p') {
            locate(child);
            child.childNodes.forEach(read);
            pending += '\n';
          } else read(child);
        });
        flush('li');
        depth--;
        if (blocks[start]?.tag === 'li' && !blocks[start].prefix) {
          blocks[start].depth = level;
          blocks[start].prefix = list?.localName === 'ol'
            ? String((Number(list.getAttribute('start')) || 1) + Array.from(list.children).indexOf(node)) + '.'
            : '•';
        }
        return;
      }
      node.childNodes.forEach(read);
      if (boundary) flush(tag === 'blockquote' ? tag : 'p');
    }
    locate(root);
    root.childNodes.forEach(read);
    flush();
    attachImages(blocks, waitingImages);
    return blocks;
  }

  function chaptersFromBlocks(blocks, fallback = '正文', split = true) {
    let heading = fallback;
    let body = [];
    const chapters = [];
    for (const item of blocks) {
      if (split && /^h[1-6]$/.test(item.tag)) {
        if (body.length) chapters.push([heading, body]);
        heading = item.text;
        body = [];
      }
      body.push(item);
    }
    if (body.length) chapters.push([heading, body]);
    return chapters;
  }

  function chaptersFromHtml(html, title, split) {
    const parsed = new DOMParser().parseFromString(html, 'text/html');
    return chaptersFromBlocks(readBlocks(parsed.body), title, split);
  }

  function zipReader(bytes) {
    let total = 0;
    const files = fflate.unzipSync(bytes, { filter(file) {
      if (file.name.endsWith('/') || !(/\.(xml|rels|opf|ncx|x?html?)$/i.test(file.name) || imageType.test(file.name))) return false;
      total += file.originalSize;
      if (total > 75 * 1024 * 1024) error('解压后的文档过大。');
      return true;
    } });
    const get = path => {
      if (!Object.prototype.hasOwnProperty.call(files, path)) return '';
      return decode(files[path]);
    };
    const urls = new Map();
    get.image = path => {
      if (!imageType.test(path) || !Object.prototype.hasOwnProperty.call(files, path)) return '';
      if (!urls.has(path)) {
        const extension = path.match(imageType)[1].toLowerCase();
        const type = ({ jpg: 'jpeg', svg: 'svg+xml' })[extension] || extension;
        urls.set(path, URL.createObjectURL(new Blob([files[path]], { type: 'image/' + type })));
      }
      return urls.get(path);
    };
    get.dispose = () => { for (const url of urls.values()) URL.revokeObjectURL(url); };
    return get;
  }

  function resolvePath(base, href) {
    if (!href) return '';
    try {
      const resolved = new URL(href, 'https://epub.invalid/' + base);
      return resolved.hostname === 'epub.invalid' ? decodeURIComponent(resolved.pathname.slice(1)) : '';
    } catch { return ''; }
  }

  function epubNavigation(get, path, items, spine) {
    const navItem = Array.from(items.values()).find(node => (attr(node, 'properties') || '').split(/\s+/).includes('nav'));
    if (navItem) {
      const navPath = resolvePath(path, attr(navItem, 'href'));
      const nav = new DOMParser().parseFromString(get(navPath), 'text/html');
      const toc = Array.from(nav.querySelectorAll('nav')).find(node =>
        (node.getAttribute('epub:type') || '').split(/\s+/).includes('toc') ||
        node.getAttribute('role') === 'doc-toc' || node.id === 'toc');
      function entries(list) {
        return Array.from(list?.children || []).filter(node => node.localName === 'li').map(node => {
          const label = Array.from(node.children).find(child => /^(a|span)$/.test(child.localName));
          return { title: normalize(label?.textContent || ''), href: label?.getAttribute('href'),
            children: entries(Array.from(node.children).find(child => /^(ol|ul)$/.test(child.localName))) };
        });
      }
      const tree = entries(toc?.querySelector('ol, ul'));
      if (tree.length) return { base: navPath, tree };
    }
    const ncx = items.get(attr(spine, 'toc')) ||
      Array.from(items.values()).find(node => attr(node, 'media-type') === 'application/x-dtbncx+xml');
    const base = resolvePath(path, attr(ncx, 'href'));
    const nav = new DOMParser().parseFromString(get(base), 'application/xml');
    function entries(map) {
      return Array.from(map?.children || []).filter(node => node.localName === 'navPoint').map(node => {
        const children = Array.from(node.children);
        return { title: normalize(children.find(child => child.localName === 'navLabel')?.textContent || ''),
          href: attr(children.find(child => child.localName === 'content'), 'src'), children: entries(node) };
      });
    }
    return { base, tree: entries(descendants(nav, 'navMap')[0]) };
  }

  function epub(bytes, name) {
    const get = zipReader(bytes);
    const root = descendants(parseXml(get('META-INF/container.xml')), 'rootfile')[0];
    const path = attr(root, 'full-path');
    if (!path) error('EPUB 缺少书籍清单。');
    const packageDoc = parseXml(get(path));
    const title = descendants(packageDoc, 'title')[0]?.textContent.trim() || strip(name);
    const items = new Map(descendants(packageDoc, 'item').map(node => [attr(node, 'id'), node]));
    const spine = descendants(packageDoc, 'spine')[0];
    const { base, tree } = epubNavigation(get, path, items, spine);
    const documents = new Map();
    function documentAt(file) {
      if (!documents.has(file)) {
        const html = get(file);
        documents.set(file, html ? new DOMParser().parseFromString(html, 'text/html') : null);
      }
      return documents.get(file);
    }
    function noteAt(file, link) {
      const noteSelector = '[epub\\:type~="footnote"], [epub\\:type~="endnote"], [role="doc-footnote"], [role="doc-endnote"], .fnote';
      if (link.closest(noteSelector)) return '';
      const href = link.getAttribute('href') || '';
      const separator = href.indexOf('#');
      if (separator < 0 || separator === href.length - 1) return '';
      const destination = separator ? resolvePath(file, href) : file;
      if (!destination) return '';
      let id = href.slice(separator + 1);
      try { id = decodeURIComponent(id); } catch {}
      const target = documentAt(destination)?.getElementById(id);
      if (!target || target === link || target.contains(link)) return '';
      const container = target.closest(noteSelector);
      const explicit = (link.getAttribute('epub:type') || '').split(/\s+/).includes('noteref') ||
        link.getAttribute('role') === 'doc-noteref';
      const marker = link.closest('sup') || link.querySelector('sup') ||
        /^[\[［【(（]\s*\d+\s*[\]］】)）]$/.test(link.textContent.trim());
      if (!explicit && !container && !marker) return '';
      return normalize((container || target.closest('p, li, aside') || target).textContent);
    }
    const sections = new Map();
    function collect(entries) {
      for (const entry of entries) {
        const file = resolvePath(base, entry.href);
        if (file) {
          if (!sections.has(file)) sections.set(file, { anchors: new Map() });
          entry.section = sections.get(file);
          const fragment = entry.href.split('#').slice(1).join('#');
          try { entry.fragment = decodeURIComponent(fragment); } catch { entry.fragment = fragment; }
          if (entry.fragment) entry.section.anchors.set(entry.fragment, null);
          if (entry.title) entry.section.title ||= entry.title;
        }
        collect(entry.children);
      }
    }
    collect(tree);
    const chapters = [];
    for (const item of descendants(packageDoc, 'itemref')) {
      const entry = items.get(attr(item, 'idref'));
      if (!entry) continue;
      const sectionPath = resolvePath(path, attr(entry, 'href'));
      const parsed = documentAt(sectionPath);
      if (!parsed) continue;
      const section = sections.get(sectionPath);
      const blocks = readBlocks(parsed.body, section?.anchors, src =>
        inlineImage.test(src) ? src : get.image(resolvePath(sectionPath, src)), link => noteAt(sectionPath, link));
      if (blocks.length) {
        const sectionTitle = section?.title || blocks.find(item => /^h[1-6]$/.test(item.tag))?.text ||
          '章节 ' + (chapters.length + 1);
        if (section && section.index === undefined) {
          section.index = chapters.length;
          section.count = blocks.length;
        }
        chapters.push([sectionTitle, blocks]);
      }
    }
    function link(entries) {
      return entries.flatMap(({ title, section, fragment, children }) => {
        const nested = link(children);
        const offset = section?.anchors.get(fragment);
        const target = section?.index === undefined ? null : !fragment ? 'chapter-' + section.index :
          offset == null ? null : 'c' + section.index + '-p' + Math.min(offset, section.count - 1);
        return title && (target || nested.length) ? [{ title, target, children: nested }] : nested;
      });
    }
    const contents = link(tree);
    return { chapters, title, format: 'EPUB', contents: contents.length ? contents : undefined, dispose: get.dispose };
  }

  function docx(bytes, name) {
    const get = zipReader(bytes);
    const doc = parseXml(get('word/document.xml'));
    const imageLinks = new Map();
    const relationships = get('word/_rels/document.xml.rels');
    if (relationships) for (const relation of descendants(parseXml(relationships), 'Relationship')) {
      if (attr(relation, 'Type')?.endsWith('/image') && attr(relation, 'TargetMode') !== 'External') {
        imageLinks.set(attr(relation, 'Id'), resolvePath('word/document.xml', attr(relation, 'Target')));
      }
    }
    const styles = new Map();
    const styleFile = get('word/styles.xml');
    if (styleFile) for (const node of descendants(parseXml(styleFile), 'style')) {
      const name = attr(descendants(node, 'name')[0], 'val') || '';
      const level = attr(descendants(node, 'outlineLvl')[0], 'val');
      const named = name.match(/(?:heading|标题)\s*([1-6])/i)?.[1];
      if (level !== undefined || named) styles.set(attr(node, 'styleId'), Math.min(6, Number(named || Number(level) + 1)));
    }
    const abstractLists = new Map();
    const lists = new Map();
    const numbering = get('word/numbering.xml');
    if (numbering) {
      const numbers = parseXml(numbering);
      for (const node of descendants(numbers, 'abstractNum')) {
        const levels = new Map();
        for (const level of descendants(node, 'lvl')) levels.set(attr(level, 'ilvl'), {
          type: attr(descendants(level, 'numFmt')[0], 'val'),
          start: Number(attr(descendants(level, 'start')[0], 'val')) || 1,
        });
        abstractLists.set(attr(node, 'abstractNumId'), levels);
      }
      for (const node of descendants(numbers, 'num')) {
        lists.set(attr(node, 'numId'), abstractLists.get(attr(descendants(node, 'abstractNumId')[0], 'val')));
      }
    }
    const counters = new Map();
    const blocks = [];
    let waitingImages = [];
    for (const p of descendants(doc, 'p')) {
      let raw = '';
      const spans = [];
      const images = [];
      for (const node of p.getElementsByTagName('*')) {
        if (node.localName === 't') {
          const start = raw.length;
          raw += node.textContent;
          const properties = Array.from(node.parentElement.children).find(child => child.localName === 'rPr');
          for (const [name, tag] of [['b', 'strong'], ['i', 'em']]) {
            const style = properties && Array.from(properties.children).find(child => child.localName === name);
            if (style && !/^(0|false|off)$/i.test(attr(style, 'val') || '')) spans.push({ tag, start, end: raw.length });
          }
        } else if (node.localName === 'tab') raw += '\t';
        else if (node.localName === 'br') raw += '\n';
        else if (node.localName === 'blip' || node.localName === 'imagedata') {
          const src = get.image(imageLinks.get(attr(node, 'embed') || attr(node, 'id')) || '');
          if (src) images.push({ src, alt: '', offset: raw.length });
        }
      }
      if (!raw.trim()) {
        waitingImages.push(...images.map(image => ({ ...image, offset: 0 })));
        continue;
      }
      const style = attr(descendants(p, 'pStyle')[0], 'val') || '';
      const outline = attr(descendants(p, 'outlineLvl')[0], 'val');
      const heading = styles.get(style) || style.match(/^Heading([1-6])$/i)?.[1] ||
        (outline !== undefined && Number(outline) < 6 ? Number(outline) + 1 : null);
      const num = attr(descendants(p, 'numId')[0], 'val');
      const depth = attr(descendants(p, 'ilvl')[0], 'val') || '0';
      const item = decoratedBlock(heading ? 'h' + heading : num && num !== '0' ? 'li' : 'p', raw, spans, images, true);
      if (waitingImages.length) item.images = [...waitingImages, ...item.images || []];
      waitingImages = [];
      if (item.tag === 'li') {
        item.depth = Number(depth);
        const level = lists.get(num)?.get(depth);
        const key = num + '/' + depth;
        const next = counters.get(key) || level?.start || 1;
        item.prefix = level && level.type !== 'bullet' ? next + '.' : '•';
        counters.set(key, next + 1);
      }
      blocks.push(item);
    }
    attachImages(blocks, waitingImages);
    return { chapters: chaptersFromBlocks(blocks), title: strip(name), format: 'DOCX', dispose: get.dispose };
  }

  async function pdf(bytes, name) {
    const pdfjs = await import('./vendor/pdf/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf/pdf.worker.min.mjs', location.href).href;
    const task = pdfjs.getDocument({
      data: bytes, isEvalSupported: false,
      cMapUrl: new URL('./vendor/pdf/cmaps/', location.href).href, cMapPacked: true,
      standardFontDataUrl: new URL('./vendor/pdf/standard_fonts/', location.href).href,
    });
    try {
      const book = await task.promise;
      const pages = [];
      for (let number = 1; number <= book.numPages; number++) {
        const page = await book.getPage(number);
        const viewport = page.getViewport({ scale: 1 });
        const content = await page.getTextContent();
        const items = content.items.filter(item => typeof item.str === 'string');
        const text = items.map(item => item.str + (item.hasEOL ? '\n' : ' ')).join('').trim();
        pages.push({ viewport, content, items, text });
      }
      async function outline(entries) {
        return (await Promise.all(entries.map(async entry => {
          const children = await outline(entry.items || []);
          let target = null;
          try {
            const dest = typeof entry.dest === 'string' ? await book.getDestination(entry.dest) : entry.dest;
            const ref = dest?.[0];
            const index = Number.isInteger(ref) ? ref : ref ? await book.getPageIndex(ref) : -1;
            if (index >= 0 && index < pages.length) target = 'chapter-' + index;
          } catch { /* Keep reachable children when a bookmark destination is invalid. */ }
          return entry.title && (target || children.length) ? [{ title: entry.title, target, children }] : children;
        }))).flat();
      }
      const contents = await outline(await book.getOutline().catch(() => null) || []);
      return { title: strip(name), format: 'PDF', pages, book, pdfjs, contents: contents.length ? contents : undefined,
        chapters: pages.map((page, i) => ['第 ' + (i + 1) + ' 页', []]) };
    } catch (failure) {
      await task.destroy().catch(() => {});
      if (failure.name === 'PasswordException') error('此 PDF 有密码保护。');
      if (failure.name === 'InvalidPDFException') error('PDF 文件已损坏或格式不正确。');
      throw failure;
    }
  }

  async function mobi(bytes, name) {
    const { MOBI, isMOBI } = window.YejianMobi;
    const file = new File([bytes], name);
    if (!await isMOBI(file)) error('这个文件不是可识别的 MOBI。');
    const book = await new MOBI({ unzlib: fflate.unzlibSync }).open(file);
    const chapters = [];
    try {
      for (const section of book.sections) {
        const parsed = await section.createDocument();
        const body = parsed.body || parsed.querySelector('body');
        if (!body) continue;
        const sources = new Map();
        for (const img of body.querySelectorAll('img, image')) {
          const source = img.getAttribute('src') || attr(img, 'href') || '';
          const record = img.getAttribute('recindex');
          try {
            if (record && book.loadRecindex) {
              const url = await book.loadRecindex(record);
              img.setAttribute('src', url);
              sources.set(url, url);
            } else if (book.loadResourceBlob && /^kindle:embed:[a-z0-9]+(?:\?mime=image\/[a-z0-9+.-]+)?$/i.test(source)) {
              const url = await book.loadResource(source);
              if (url.startsWith('blob:')) sources.set(source, url);
              else {
                const [, wrapper] = await book.loadResourceBlob(source);
                const nested = wrapper?.querySelector('image');
                const href = nested && attr(nested, 'href');
                if (href?.startsWith('blob:')) sources.set(source, href);
              }
            }
          } catch { /* Keep the alternative text when the resource is damaged. */ }
        }
        chapters.push(...chaptersFromBlocks(readBlocks(body, null, src =>
          inlineImage.test(src) ? src : sources.get(src) || '')));
      }
    } catch (failure) {
      book.destroy();
      throw failure;
    }
    return { title: book.metadata?.title || strip(name), format: 'MOBI', chapters, dispose: () => book.destroy() };
  }

  async function read(bytes, name) {
    const extension = name.toLowerCase().split('.').pop();
    const methods = { txt: () => fromText(bytes, name, false), md: () => fromText(bytes, name, true),
      markdown: () => fromText(bytes, name, true), pdf: () => pdf(bytes, name),
      epub: () => epub(bytes, name), docx: () => docx(bytes, name), mobi: () => mobi(bytes, name) };
    if (!Object.prototype.hasOwnProperty.call(methods, extension)) error('支持 TXT、Markdown、PDF、EPUB、DOCX 和 MOBI 文件。');
    const document = await methods[extension]();
    const images = document.chapters.flatMap(([, blocks]) => blocks.flatMap(item => item.images || []));
    const sizes = new Map();
    // Resolve intrinsic sizes before pagination so late decodes cannot move a reading position.
    for (let index = 0; index < images.length; index += 8) {
      await Promise.all(images.slice(index, index + 8).map(async image => {
        if (!sizes.has(image.src)) sizes.set(image.src, new Promise(resolve => {
          const probe = new Image();
          probe.onload = () => resolve({ width: probe.naturalWidth, height: probe.naturalHeight });
          probe.onerror = () => resolve(null);
          probe.src = image.src;
        }));
        Object.assign(image, await sizes.get(image.src));
      }));
    }
    for (const [, blocks] of document.chapters) {
      for (const item of blocks) if (item.images) item.images = item.images.filter(image => image.width && image.height);
    }
    if (!document.pages && !document.chapters.some(([, blocks]) =>
      blocks.some(item => typeof item === 'string' || item.text || item.images?.length))) {
      document.dispose?.();
      error('文件没有可读的文字或图片。');
    }
    return document;
  }

  return { read };
})();
