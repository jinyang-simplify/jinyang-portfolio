(() => {
  'use strict';
  const $ = (s) => document.querySelector(s),
    all = (s) => Array.from(document.querySelectorAll(s));
  let W = Art.W,
    H = Art.H;
  const { uid, images } = Art,
    canvas = $('#paper'),
    inserts = $('#inserts'),
    collage = $('#collage'),
    ctx = collage.getContext('2d'),
    view = $('#viewport'),
    book = $('#book'),
    selection = $('#selection'),
    bubble = $('#context'),
    editor = $('#editor'),
    drawer = $('#drawer');
  const page = (pos = doc) => (pos.closed ? (pos.atBack ? doc.back : doc.cover) : doc.pages[pos.index]),
    current = () => page().items.find((it) => it.id === selected);
  const button = (action, name, tip, more = '') =>
    '<button type="button" data-action="' +
    action +
    '" aria-label="' +
    tip +
    '" title="' +
    tip +
    '" ' +
    more +
    '>' +
    icon(name) +
    '</button>';
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n)),
    fmt = (n) => String(n).padStart(2, '0');
  const makeCanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  let doc,
    db,
    selected = null,
    draft = null,
    gesture = null,
    mode = '',
    ink = Art.colors[0],
    weight = 5,
    reading = false;
  let pan = { x: 0, y: 0 },
    scale = 1,
    space = false,
    base = null,
    frame = 0,
    toastTimer,
    pencil = false;
  const undo = [],
    redo = [],
    clone = (v) => JSON.parse(JSON.stringify(v)),
    backupKey = 'fieldnotes-collage-v1.4';
  let leaf = 0,
    overview = false;
  const portrait = () => innerWidth <= 760 && innerHeight / innerWidth > 1.34;
  const single = () => !doc.closed && portrait() && !overview;
  const coverName = () => (doc.atBack ? '封底' : '封面');
  const pageLocation = (index, leaf = 0) => ({ closed: false, atBack: false, index, leaf });
  const coverLocation = (atBack) => ({
    closed: true,
    atBack,
    index: atBack ? doc.pages.length - 1 : 0,
    leaf: atBack ? 1 : 0,
  });
  // Covers sit outside the numbered leaves, including in phone single-page view.
  function adjacent(dir) {
    const one = portrait() && !overview;
    if (doc.closed) {
      if (dir === (doc.atBack ? 1 : -1)) return null;
      // The palette can be opened mid-book. Keep its return spread and phone leaf.
      return doc.atBack
        ? pageLocation(doc.pages.length - 1, one ? 1 : 0)
        : pageLocation(doc.index, leaf);
    }
    const step = (one ? 2 * doc.index + leaf : doc.index) + dir;
    if (step < 0) return coverLocation(false);
    if (step >= doc.pages.length * (one ? 2 : 1)) return coverLocation(true);
    return one ? pageLocation(Math.floor(step / 2), step % 2) : pageLocation(step);
  }
  function pageLabels() {
    const one = single(),
      total = doc.pages.length;
    const nth = one ? doc.index * 2 + leaf : doc.index;
    const count = one ? total * 2 : total;
    const label = doc.closed ? coverName() : fmt(nth + 1) + ' / ' + fmt(count);
    book.setAttribute('aria-label', label);
    $('#leafMode').hidden = doc.closed || !portrait() || reading;
    $('#leafMode').textContent = one ? '看双页' : '看单页';
    $('#pngLabel').textContent = doc.closed ? '导出' + coverName() : '导出当前跨页';
    for (const [dir, sel] of [
      [-1, '.prev'],
      [1, '.next'],
    ]) {
      const el = $(sel),
        next = adjacent(dir);
      el.disabled = !next;
      el.title = PageTurn.label(dir, doc.closed, doc.atBack, nth, count);
      el.setAttribute('aria-label', el.title);
    }
  }
  function step(dir) {
    const next = adjacent(dir);
    if (!next) return;
    if (doc.closed || next.closed) goCover(next);
    else turn(next.index, false, next.leaf);
  }
  let ready = false,
    revision = 0,
    stored = 0,
    writing = false;
  function toast(msg, ms = 2200) {
    const el = $('#toast');
    clearTimeout(toastTimer);
    el.textContent = msg;
    el.hidden = false;
    toastTimer = setTimeout(() => (el.hidden = true), ms);
  }
  function loadImage(src) {
    return new Promise((ok, no) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = () => no(new Error('图片无法打开'));
      img.src = src;
    });
  }
  function status(label, warn = false) {
    $('#saving span').textContent = label;
    $('#saving').classList.toggle('warn', warn);
    $('#saving i').innerHTML = icon(warn ? 'save' : label === '已存本机' ? 'check' : 'save');
  }
  function connect() {
    return new Promise((resolve, reject) => {
      const op = indexedDB.open(backupKey, 1);
      op.onupgradeneeded = () => op.result.createObjectStore('journal');
      op.onsuccess = () => resolve(op.result);
      op.onerror = op.onblocked = () => reject(op.error);
    });
  }
  function storage(value, previous) {
    if (!db) {
      if (value) localStorage.setItem(backupKey, JSON.stringify(value));
      else return JSON.parse(localStorage.getItem(backupKey) || 'null');
      return;
    }
    return new Promise((resolve, reject) => {
      const tx = db.transaction('journal', value ? 'readwrite' : 'readonly'),
        store = tx.objectStore('journal');
      if (previous) store.put(previous, 'before-june-trip');
      const op = value ? store.put(value, 'current') : store.get('current');
      tx.oncomplete = () => resolve(op.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  }
  function snapshot() {
    const media = {};
    for (const p of [doc.cover, ...doc.pages, doc.back])
      for (const it of p.items) if (it.key && doc.media[it.key]) media[it.key] = doc.media[it.key];
    return { ...doc, media };
  }
  async function save(previous) {
    revision++;
    status('保存中');
    if (writing) return;
    writing = true;
    try {
      while (stored < revision) {
        const rev = revision;
        await storage(snapshot(), previous);
        previous = null;
        stored = rev;
      }
      status('已存本机');
    } catch (e) {
      console.warn(e);
      status('请备份', true);
      toast('本机保存失败，请通过「导出」备份整本手帐。', 5500);
    } finally {
      writing = false;
    }
  }
  // Media strings are immutable. History only copies positions, changes and references.
  function state() {
    return {
      ...doc,
      media: { ...doc.media },
      cover: clone(doc.cover),
      back: clone(doc.back),
      pages: clone(doc.pages),
    };
  }
  function checkpoint(before) {
    undo.push(before);
    if (undo.length > 60) undo.shift();
    redo.length = 0;
    save();
    refresh();
  }
  function change(fn) {
    const before = state();
    fn();
    checkpoint(before);
  }
  function traverse(src, dest) {
    if (!src.length) return;
    dest.push(state());
    doc = src.pop();
    hideTools();
    selected = null;
    save();
    refresh();
  }
  function layout() {
    W = doc.closed ? Folder.width : Art.W;
    H = doc.closed ? Folder.height : Art.H;
    book.classList.toggle('closed', !!doc.closed);
    book.style.aspectRatio = W + '/' + H;
    // Only viewport dimensions and the single/double page layout determine paper size.
    const w = view.clientWidth,
      root = getComputedStyle(document.documentElement);
    const h = Math.max(
      80,
      document.documentElement.clientHeight -
        parseFloat(root.getPropertyValue('--bar')) -
        parseFloat(root.getPropertyValue('--foot')),
    );
    const narrow = w <= 760,
      one = single();
    // Reserve the same space for the outer cards on every spread. Moving an
    // item or turning a page must not zoom the book in or out.
    const reach = 170;
    const arrow = parseFloat(getComputedStyle($('#desk')).getPropertyValue('--arrow'));
    const room = Math.max(64, w - 2 * (arrow + 6));
    const openScale = Math.max(
      0.08,
      Math.min(
        (w * (narrow ? 0.88 : 0.78)) / Art.W,
        room / (Art.W + 2 * reach),
        (h - (narrow ? 40 : 0)) / (Art.H + 262),
        1580 / Art.W,
      ),
    );
    const singleScale = Math.max(0.08, Math.min(room / (Art.W / 2 + reach), (h - 40) / (Art.H + 262)));
    scale = portrait() && !overview ? singleScale : openScale;
    pageLabels();
    book.classList.toggle('leftLeaf', one && !leaf);
    book.classList.toggle('rightLeaf', one && !!leaf);
    // Artwork beyond the edge increases the available panning range only.
    const edge = Art.bounds(page());
    const halfSpan = (one ? W / 4 : W / 2) * scale;
    const margin = w / 2 - halfSpan;
    const outerMargin = one ? (reach * scale) / 2 : 0;
    const clearance = doc.closed ? 55 : (one ? 0 : reach * scale) + (narrow ? 4 : 15);
    const sideGap = Math.max(2, margin - outerMargin - arrow - clearance);
    $('#desk').style.setProperty('--side-gap', sideGap + 'px');
    const roomX = (w - (one ? W / 2 : W) * scale) / 2 + outerMargin - (narrow ? 12 : 48);
    const roomY = (view.clientHeight - H * scale) / 2 - (narrow && !reading ? 42 : 15);
    const overflow = (extent, room) => (extent ? Math.max(0, extent * scale - room) : 0);
    pan.x = clamp(
      pan.x,
      one && !leaf ? 0 : -overflow(edge.r, roomX),
      one && leaf ? 0 : overflow(edge.l, roomX),
    );
    pan.y = clamp(pan.y, -overflow(edge.b, roomY), overflow(edge.t, roomY));
    book.style.width = W * scale + 'px';
    book.style.height = H * scale + 'px';
    const shift = one ? (leaf ? -1 : 1) * ((W * scale) / 4 + outerMargin) : 0;
    book.style.transform = 'translate(' + (pan.x + shift) + 'px,' + pan.y + 'px)';
    updateBounds();
    if (draft) placeEditor();
  }
  function centerView(it) {
    pan = { x: 0, y: 0 };
    layout();
    if (!it) return;
    const c = center(it);
    const originX = single() ? ((leaf ? 3 : 1) * W) / 4 : W / 2;
    const dx = (c.x - originX) * scale,
      dy = (c.y - H / 2) * scale;
    if (Math.abs(dx) > view.clientWidth / 2 - 42) pan.x = -dx;
    if (Math.abs(dy) > view.clientHeight / 2 - 62) pan.y = -dy;
    if (pan.x || pan.y) layout();
  }
  function point(e) {
    const b = canvas.getBoundingClientRect();
    return { x: (e.clientX - b.left) / scale, y: (e.clientY - b.top) / scale };
  }
  function positionSurface(el, box, pw = W, ph = H) {
    Object.assign(el.style, {
      left: (-box.l / pw) * 100 + '%',
      top: (-box.t / ph) * 100 + '%',
      width: (box.w / pw) * 100 + '%',
      height: (box.h / ph) * 100 + '%',
      transformOrigin: ((box.l + pw / 2) / box.w) * 100 + '% ' + ((box.t + ph / 2) / box.h) * 100 + '%',
    });
  }
  let insertKey = '';
  function redraw() {
    const key = doc.closed ? coverName() + doc.cover.stock : page().paper + (page().bright ? '-light' : '');
    if (base !== key) {
      canvas.width = W * 1.5;
      canvas.height = H * 1.5;
      canvas.setAttribute(
        'aria-label',
        (doc.closed ? coverName() : '双页') + '拼贴画布，点选物件，可拖动、编辑、缩放和旋转',
      );
      const c = canvas.getContext('2d');
      c.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
      if (doc.closed) Folder.paper(c, doc.cover.stock, doc.atBack);
      else Art.paper(c, page().paper, page().bright);
      base = key;
    }
    const area = Art.bounds(page(), 96);
    const [w, h] = Art.dimensions(area, 1.5);
    if (collage.width !== w || collage.height !== h) {
      collage.width = w;
      collage.height = h;
    }
    positionSurface(collage, area);
    // Moving a photo on the page should not repaint the entire stack below it.
    const tucked = page().items.filter((it) => it.under);
    const signature = tucked.length ? JSON.stringify([area, tucked]) : '';
    inserts.hidden = !tucked.length;
    if (!inserts.hidden && signature !== insertKey) {
      if (inserts.width !== w || inserts.height !== h) {
        inserts.width = w;
        inserts.height = h;
      }
      positionSurface(inserts, area);
      Art.render(inserts.getContext('2d'), page(), null, area, true, true);
    }
    insertKey = signature;
    Art.render(ctx, page(), draft?.it.id, area, true);
  }
  function schedule() {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        redraw();
      });
  }
  function hardware() {
    const stock = doc.cover.stock;
    if (book.dataset.stock !== stock) {
      book.dataset.stock = stock;
      $('#stockButton .stock-chip').replaceChildren(Folder.sample(stock));
      $('#stockButton').title = '封面调色 · ' + Folder.stocks[stock][0];
    }
    if (doc.closed) return;
    const backing = $('.backboard');
    const spread = Folder.spread(doc.cover);
    if (backing.firstChild !== spread.canvas) {
      backing.replaceChildren(spread.canvas);
      positionSurface(backing, spread.box, Art.W, Art.H);
    }
  }
  function refresh(keepTurn = false) {
    if (!keepTurn) PageTurn.cancel();
    hardware();
    $('#title').textContent = doc.title;
    document.title = doc.title;
    $('[data-action=undo]').disabled = !undo.length;
    $('[data-action=redo]').disabled = !redo.length;
    const total = doc.pages.length;
    pageLabels();
    const start = clamp(doc.index - 1, 0, Math.max(0, total - 4));
    $('#tabs').innerHTML =
      doc.pages
        .slice(start, start + 4)
        .map(
          (p, i) =>
            '<button style="--tab:' +
            ['#bec198', '#d8b784', '#b2c2bd', '#dea28b'][(start + i) % 4] +
            '" class="' +
            (doc.index === i + start ? 'on' : '') +
            '" data-action="go" data-page="' +
            (i + start) +
            '" title="跨页 ' +
            (i + start + 1) +
            '">' +
            fmt(i + start + 1) +
            '</button>',
        )
        .join('') + button('add', 'plus', '新建空白跨页', 'style="--tab:#ece5cf"');
    layout();
    redraw();
    select(selected);
  }
  function coords(el, it) {
    Object.assign(el.style, {
      left: it.x * scale + 'px',
      top: it.y * scale + 'px',
      width: it.w * scale + 'px',
      height: it.h * scale + 'px',
      transform: 'rotate(' + it.r + 'deg)',
    });
  }
  function updateBounds() {
    const it = current();
    selection.hidden = !it || reading || !!draft || pencil;
    bubble.hidden = selection.hidden || !!gesture;
    if (selection.hidden) return;
    coords(selection, it);
    const rect = selection.getBoundingClientRect(),
      min = view.getBoundingClientRect().top + 3;
    selection.classList.toggle('low', rect.top < min + 50);
    if (!bubble.hidden) {
      const w = bubble.offsetWidth,
        h = bubble.offsetHeight,
        bottom = view.getBoundingClientRect().bottom - h - 4;
      const ideal =
        rect.top - min >= h + 66
          ? rect.top - h - 60
          : rect.bottom + (selection.classList.contains('low') ? 56 : 16);
      bubble.style.left = clamp((rect.left + rect.right - w) / 2, 5, innerWidth - w - 5) + 'px';
      bubble.style.top = clamp(ideal, min, bottom) + 'px';
    }
  }
  function isText(it) {
    return it && ['note', 'text'].includes(it.kind);
  }
  function crossesEdge(it) {
    const a = (it.r * Math.PI) / 180, cs = Math.abs(Math.cos(a)), sn = Math.abs(Math.sin(a));
    const { x, y } = center(it);
    return Math.min(x, W - x) < (it.w * cs + it.h * sn) / 2 - 4 ||
      Math.min(y, H - y) < (it.h * cs + it.w * sn) / 2 - 4;
  }
  function onPaper(p) {
    return p.x >= 0 && p.y >= 0 && p.x <= W && p.y <= H;
  }
  // Keep tucked cards at the start of the layer stack, underneath the paper.
  function moveToPlane(it, under, front = true) {
    const items = page().items;
    items.splice(items.indexOf(it), 1);
    if (under) it.under = true;
    else delete it.under;
    const seam = items.findIndex((other) => !other.under);
    const split = seam < 0 ? items.length : seam;
    items.splice(under ? (front ? split : 0) : (front ? items.length : split), 0, it);
  }
  function select(id) {
    selected = id;
    const it = current();
    if (it) {
      bubble.innerHTML =
        (isText(it)
          ? button('edit', 'edit', '编辑文字') +
            '<button data-action="font" title="切换字体">' +
            { pen: '手写', serif: '衬线', title: '宋体', mono: '等宽', sans: '黑体' }[it.font] +
            '</button>'
          : '') +
        (it.color
          ? '<button data-action="color" title="切换颜色"><span class="dot" style="--color:' +
            it.color +
            '"></span></button>'
          : '') +
        (it.kind === 'photo'
          ? `<button data-action="preset" title="选择照片预设、边框和风格" aria-haspopup="dialog" aria-controls="photoLab">${icon('style')}照片效果</button>` +
            button('replace', 'image', '替换照片') +
            (!doc.closed && (it.under || crossesEdge(it))
              ? '<button data-action="tuck">' + (it.under ? '移到纸面' : '夹到页下') + '</button>' : '')
          : '') +
        button('above', 'upLayer', '上移一层') +
        button('below', 'downLayer', '下移一层') +
        button('copy', 'copy', '复制一份') +
        button('delete', 'trash', '移除物件', 'class="danger"');
    }
    updateBounds();
  }
  function keep(it) {
    // Allow even the centre to leave the page. Bound only the surrounding workspace.
    it.x = clamp(it.x, -W / 2 - it.w / 2, W * 1.5 - it.w / 2);
    it.y = clamp(it.y, -H / 2 - it.h / 2, H * 1.5 - it.h / 2);
  }
  function onDesk(e) {
    const r = view.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  }
  const masks = new Map();
  function hit(it, p) {
    if (it.under && onPaper(p)) return false;
    const a = Art.relative(it, p.x, p.y),
      pad = it.kind === 'line' ? 12 : 2;
    if (a.x < -pad || a.y < -pad || a.x > it.w + pad || a.y > it.h + pad) return false;
    if (it.kind === 'line') {
      const z = it.points;
      for (let i = 2; i < z.length; i += 2) {
        const x = z[i - 2] * it.w,
          y = z[i - 1] * it.h,
          dx = z[i] * it.w - x,
          dy = z[i + 1] * it.h - y;
        const t = clamp(((a.x - x) * dx + (a.y - y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
        if (Math.hypot(x + t * dx - a.x, y + t * dy - a.y) < 12 + it.weight / 2) return true;
      }
      return false;
    }
    if (it.kind !== 'photo' || it.frame !== 'none') return true;
    if (it.key === 'clip') return true;
    // An outlined sticker should also be pickable by its hollow centre.
    if (
      (Art.pastelKeys.includes(it.key) || /^pick-(1[5-9]|20)$/.test(it.key)) &&
      Math.hypot(a.x / it.w - 0.5, a.y / it.h - 0.5) <= 0.32
    )
      return true;
    if (!masks.has(it.key)) {
      const c = makeCanvas(128, 128).getContext('2d', { willReadFrequently: true });
      c.drawImage(images[it.key], 0, 0, 128, 128);
      try {
        masks.set(it.key, c.getImageData(0, 0, 128, 128).data);
      } catch {
        return true;
      }
    }
    const x = clamp(Math.floor((128 * a.x) / it.w), 0, 127),
      y = clamp(Math.floor((128 * a.y) / it.h), 0, 127);
    for (let a = -2; a <= 2; a++)
      for (let b = -2; b <= 2; b++)
        if (masks.get(it.key)[((y + a) * 128 + x + b) * 4 + 3] > 50) return true;
    return false;
  }
  function find(p) {
    return [...page().items].reverse().find((it) => hit(it, p));
  }
  function placeEditor() {
    const it = draft.it;
    coords(editor, it);
    Object.assign(editor.style, {
      fontSize: it.size * scale + 'px',
      lineHeight: '1.45',
      fontFamily: Art.fonts[it.font],
      color: it.color,
      textAlign: it.align || 'left',
      fontWeight: it.font === 'title' ? '600' : '400',
      background: it.kind === 'note' ? Art.noteColors[it.bg] : '#fffefaad',
      padding: it.kind === 'note' ? it.w * 0.075 * scale + 'px' : '0',
    });
  }
  function edit(it, before = null) {
    if (!isText(it)) return;
    hideTools();
    selected = it.id;
    draft = { it, before: before || state(), original: it.text, added: !!before };
    editor.value = it.text;
    editor.placeholder = '写点什么…';
    editor.hidden = false;
    redraw();
    placeEditor();
    updateBounds();
    editor.focus({ preventScroll: true });
    editor.select();
  }
  editor.oninput = () => {
    if (!draft) return;
    const it = draft.it;
    it.text = editor.value;
    Art.sizeToText(ctx, it);
    it.h = Math.min(it.h, Math.max(100, H - it.y));
    placeEditor();
  };
  function finish(cancel = false) {
    if (!draft) return;
    const { it, before, original, added } = draft;
    draft = null;
    editor.hidden = true;
    if (cancel || (added && it.kind === 'text' && !it.text.trim())) {
      doc = before;
      selected = null;
      refresh();
      return;
    }
    if (!it.text.trim() && it.kind !== 'note') {
      page().items = page().items.filter((x) => x !== it);
      selected = null;
    }
    if (added || it.text !== original) checkpoint(before);
    else {
      doc = before;
      refresh();
    }
  }
  editor.onblur = () => finish();
  editor.onkeydown = (e) => {
    e.stopPropagation();
    if (e.isComposing) return;
    if (e.key === 'Escape' || ((e.metaKey || e.ctrlKey) && e.key === 'Enter')) {
      e.preventDefault();
      finish(e.key === 'Escape');
    }
  };
  function insert(it, pos, typing = false) {
    hideTools();
    const before = state();
    if (!pos && Object.hasOwn(Folder.parts, it.kind)) {
      pos = center(it);
      while (page().items.some((other) => other.kind === it.kind && dist(center(other), pos) < 16)) {
        pos.x += it.kind === 'fileTab' ? -32 : 30;
        pos.y += 16;
      }
    }
    if (!pos) {
      const r = view.getBoundingClientRect();
      pos = point({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
      if (!doc.closed && !single() && !pan.x) pos.x = doc.index % 2 ? 370 : 1020;
    }
    it.x = pos.x - it.w / 2;
    it.y = pos.y - it.h / 2;
    keep(it);
    page().items.push(it);
    selected = it.id;
    if (typing) edit(it, before);
    else checkpoint(before);
  }
  function hideTools() {
    mode = '';
    $('#stockButton').setAttribute('aria-expanded', 'false');
    $('#tools').hidden = false;
    drawer.hidden = true;
    $('#menu').hidden = true;
    pencil = false;
    canvas.classList.remove('inking');
    all('.active[data-action]').forEach((b) => b.classList.remove('active'));
  }
  function goCover(next) {
    if (doc.closed && next.closed && doc.atBack === next.atBack) return;
    PageTurn.cancel();
    hideTools();
    select(null);
    const old = doc.closed !== next.closed ? PageTurn.capture(page(), canvas, single(), leaf) : null;
    applyLocation(next);
    if (old)
      return PageTurn.fold(
        view,
        book,
        old,
        PageTurn.capture(page(), canvas, single(), leaf),
        doc.closed,
        doc.cover,
      );
  }
  function applyLocation(next, held = false) {
    doc.closed = next.closed;
    doc.atBack = next.atBack;
    doc.index = next.index;
    leaf = next.leaf;
    pan = { x: 0, y: 0 };
    refresh(held);
    save();
  }
  function turn(n, add = false, side = 0) {
    if (
      doc.closed ||
      (!add && (n < 0 || n >= doc.pages.length || (n === doc.index && (!single() || side === leaf))))
    )
      return;
    PageTurn.cancel();
    const old = doc.index,
      forward = n > old || (n === old && side > leaf);
    hideTools();
    select(null);
    const before = PageTurn.capture(page(), canvas, single(), leaf);
    leaf = side;
    pan = { x: 0, y: 0 };
    if (add)
      change(() => {
        doc.pages.splice(old + 1, 0, { id: uid(), paper: page().paper, items: [] });
        doc.index = old + 1;
      });
    else {
      doc.index = n;
      refresh();
      save();
    }
    if (before)
      PageTurn.start(
        view,
        book,
        before,
        PageTurn.capture(page(), canvas, single(), leaf),
        forward ? 1 : -1,
      );
  }

  // Each object has a single home. Filtering by origin keeps its ID and category.
  const catalog = [
    [
      'tickets',
      '票根收据',
      [
        'pick-11',
        'pick-27',
        'pick-28',
        'pick-29',
        'ticket',
        'pick-14',
        'pick-34',
        'pick-35',
        'pastel-ticket-event',
      ],
    ],
    [
      'clips',
      '夹子五金',
      ['pick-15', 'pick-16', 'clip', 'pick-17', 'pick-18', 'pin', 'pick-19', 'pick-20', 'pick-25'],
    ],
    [
      'papers',
      '纸品档案',
      ['pick-21', 'pick-23', 'pick-26', 'pick-22', 'pick-12', 'pick-36', 'pick-40', 'pick-41'],
    ],
    [
      'labels',
      '邮戳标签',
      ['pick-13', 'pick-32', 'pick-24', 'label', 'stamp', 'post', 'date', 'pastel-mail-contact'],
    ],
    [
      'photos',
      '相框胶片',
      [
        'pick-45',
        'pick-43',
        'pick-44',
        'pick-42',
        'forest',
        'moons',
        'pastel-camera-visual',
        'pastel-frame-canvas',
      ],
    ],
    ['travel', '旅行地图', ['pick-38', 'pick-39', 'pick-37', 'pick-30', 'pick-33', 'pick-31']],
    [
      'nature',
      '自然标本',
      [
        'daisy',
        'fern',
        'flower',
        'sea',
        'moon',
        'sun',
        'pastel-flower-bloom',
        'pastel-leaf-organic',
        'pastel-butterfly-change',
      ],
    ],
    [
      'decor',
      '文具装饰',
      [
        'pastel-scissors-cut',
        'pastel-brush-paint',
        'pastel-palette-brand',
        'pastel-pen-craft',
        'pastel-book-editorial',
        'pastel-calendar-date',
        'swatch',
        'pastel-heart-vitality',
        'pastel-spark-magic',
      ],
    ],
  ];
  const originOf = (key) =>
    key.startsWith('pick-') ? 'featured' : key.startsWith('pastel-') ? 'custom' : 'classic';
  const sources = { all: '全部素材', featured: '白底精选', custom: '油画棒', classic: '经典素材' };
  const keys = catalog.flatMap(([, , group]) => group);
  let source = 'all',
    category = catalog[0][0],
    visibleKeys = [];
  function stickerHeader() {
    const head = drawer.querySelector('.panel-head');
    const filter = document.createElement('label');
    filter.className = 'source-filter';
    filter.innerHTML = '<select aria-label="按素材来源筛选"></select>' + icon('down');
    const selectSource = filter.firstElementChild;
    const filtered = (list, id) => (id === 'all' ? list : list.filter((key) => originOf(key) === id));
    for (const [id, label] of Object.entries(sources)) {
      selectSource.add(new Option(label + '  ' + filtered(keys, id).length, id, false, source === id));
    }
    selectSource.onchange = () => {
      source = selectSource.value;
      panel('stickers', true);
      drawer.querySelector('select').focus({ preventScroll: true });
    };
    head.lastElementChild.before(filter);
    const tabs = document.createElement('div');
    tabs.className = 'collections';
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', '素材分类');
    const groups = catalog
      .map(([id, label, list]) => [id, label, filtered(list, source)])
      .filter((group) => group[2].length);
    if (!groups.some((group) => group[0] === category)) category = groups[0][0];
    for (const [id, label, list] of groups) {
      const btn = document.createElement('button');
      btn.dataset.action = 'collection';
      btn.dataset.category = id;
      btn.setAttribute('aria-pressed', String(id === category));
      btn.textContent = label;
      btn.title = label + ' · ' + list.length + ' 件';
      if (id === category) visibleKeys = list;
      tabs.append(btn);
    }
    drawer.append(tabs);
    drawer.scrollTop = 0;
  }
  function make(kind, v) {
    if (kind === 'stock') return Folder.piece(v);
    if (kind === 'tapes') return Art.item('tape', 0, 0, 245, 60, -7, { variant: v });
    if (kind === 'notes')
      return Art.item('note', 0, 0, 330, 207, -3, {
        bg: v,
        color: Art.colors[0],
        font: 'pen',
        text: '',
        size: 30,
      });
    const k = visibleKeys[v];
    if (Art.printWidths[k]) return Art.picture(k, 0, 0, Art.printWidths[k], 0);
    if (Art.pastelKeys.includes(k)) return Art.picture(k, 0, 0, 148, 0);
    const size = Art.sizes[k];
    if (size)
      return Art.item(
        k,
        0,
        0,
        ...size,
        k === 'sun' ? 0 : -5,
        k === 'date' ? { date: new Date().toLocaleDateString('sv-SE') } : {},
      );
    const w = { daisy: 275, stamp: 146, fern: 130, clip: 155, forest: 462, moons: 400 }[k] || 280;
    return Art.picture(k, 0, 0, w, -4, k === 'forest' ? 'plain' : 'none');
  }
  function preview(it) {
    const wide = it.kind === 'note' || it.kind === 'tape',
      c = makeCanvas(224, wide ? 96 : 224);
    const g = c.getContext('2d');
    g.translate(c.width / 2, c.height / 2);
    const s = 0.87 * Math.min(c.width / it.w, c.height / it.h);
    g.scale(s, s);
    Art.draw(g, { ...it, x: -it.w / 2, y: -it.h / 2, r: 0, text: '' });
    return c;
  }
  function panel(type, force = false) {
    if (mode === type && !force) {
      hideTools();
      return;
    }
    hideTools();
    select(null);
    mode = type;
    if (type === 'stock') $('#stockButton').setAttribute('aria-expanded', 'true');
    drawer.hidden = false;
    drawer.className = 'float ' + type;
    drawer.classList.toggle('on-back', type === 'stock' && doc.atBack);
    const titles = {
      stock: '封面调色',
      layers: doc.closed ? coverName() + '图层' : '本页图层',
      notes: '便笺',
      tapes: '和纸胶带',
      stickers: '素材盒',
      draw: '画笔',
    };
    const tab = $('[data-action="' + type + '"]');
    if (tab) tab.classList.add('active');
    drawer.innerHTML =
      '<div class="panel-head"><strong>' +
      titles[type] +
      '</strong><small>' +
      ({
        stock: '换色会保留拼贴',
        layers: '从上到下排列',
        draw: '在纸上画，完成后可以移动',
      }[type] || '点击加入，或直接拖到纸上') +
      '</small>' +
      button('close', 'close', '收起') +
      '</div>';
    if (type === 'stickers') stickerHeader();
    if (type === 'stock') {
      const list = document.createElement('div');
      list.className = 'swatches';
      for (const [id, [name, , finish]] of Object.entries(Folder.stocks)) {
        const btn = document.createElement('button');
        btn.dataset.action = 'paperStock';
        btn.dataset.stock = id;
        btn.title = name + ' · ' + finish;
        btn.setAttribute('aria-pressed', String(doc.cover.stock === id));
        btn.append(Folder.sample(id), document.createTextNode(name));
        list.append(btn);
      }
      drawer.append(list);
      drawer.insertAdjacentHTML(
        'beforeend',
        '<div class="parts-title"><strong>封面配件</strong><small>点击添加，或拖到封面</small></div>',
      );
      const shelf = document.createElement('div');
      shelf.className = 'shelf';
      Object.keys(Folder.parts).forEach((kind, i) => {
        const btn = document.createElement('button');
        btn.title = Art.names[kind];
        btn.setAttribute('aria-label', btn.title);
        btn.dataset.pick = i;
        btn.append(preview(Folder.piece(i)));
        shelf.append(btn);
      });
      drawer.append(shelf);
    } else if (type === 'layers') {
      const list = document.createElement('div');
      if (!doc.closed) {
        const settings = document.createElement('details');
        settings.className = 'sheet-options';
        settings.innerHTML =
          '<summary>纸张与跨页</summary><div class="options">' +
          Object.entries({ plain: '素纸', rule: '横线', grid: '方格', dot: '点阵' })
            .map(
              ([id, name]) =>
                '<button data-action="paper" data-type="' +
                id +
                '" aria-pressed="' +
                (page().paper === id) +
                '">' +
                name +
                '</button>',
            )
            .join('') +
          '</div><div class="options"><button data-action="add">新建跨页</button>' +
          '<button data-action="duplicatePage">复制跨页</button>' +
          '<button data-action="deletePage" class="danger">删除跨页</button></div>';
        drawer.append(settings);
      }
      list.className = 'layersList';
      drawer.append(list);
      if (!page().items.length) list.textContent = '这里还是空白的，先贴一张照片吧。';
      page()
        .items.slice()
        .reverse()
        .forEach((it, k) => {
          const i = page().items.length - 1 - k;
          const row = document.createElement('div'),
            pick = document.createElement('button'),
            label = document.createElement('span');
          pick.dataset.action = 'choose';
          pick.dataset.index = i;
          label.textContent =
            (it.under ? '页下 · ' : '') +
            (it.text?.trim().split('\n')[0] || Art.names[it.key] || Art.names[it.kind] || '物件');
          const thumb = makeCanvas(100, 82),
            g = thumb.getContext('2d'),
            s = Math.min(89 / it.w, 74 / it.h);
          g.scale(s, s);
          Art.draw(g, { ...it, r: 0, x: (100 / s - it.w) / 2, y: (82 / s - it.h) / 2 });
          pick.append(thumb, label);
          row.innerHTML =
            button(
              'front',
              'upLayer',
              '置于最上层',
              'data-index="' + i + '" ' + (!k ? 'disabled' : ''),
            ) +
            button(
              'back',
              'downLayer',
              '置于最下层',
              'data-index="' + i + '" ' + (!i || !!page().items[i - 1].under !== !!it.under ? 'disabled' : ''),
            );
          row.prepend(pick);
          list.append(row);
        });
    } else if (type === 'draw') {
      pencil = true;
      $('#tools').hidden = true;
      canvas.classList.add('inking');
      drawer.insertAdjacentHTML(
        'beforeend',
        '<div class="options">' +
          Art.colors
            .map(
              (co, i) =>
                '<button data-action="ink" aria-label="画笔颜色 ' +
                (i + 1) +
                '" data-index="' +
                i +
                '" class="' +
                (co === ink ? 'active' : '') +
                '"><span class="dot" style="--color:' +
                co +
                '"></span></button>',
            )
            .join('') +
          '<label>粗细 <input id="brush" type="range" min="2" max="35" value="' +
          weight +
          '"></label><button data-action="close">完成</button></div>',
      );
      $('#brush').oninput = (e) => (weight = Number(e.target.value));
    } else {
      const shelf = document.createElement('div');
      shelf.className = 'shelf' + (type === 'stickers' ? '' : ' wide');
      drawer.append(shelf);
      const count = {
        stickers: visibleKeys.length,
        tapes: Art.tapeColors.length,
        notes: Art.noteColors.length,
      }[type];
      for (let i = 0; i < count; i++) {
        const it = make(type, i),
          btn = document.createElement('button');
        btn.title = Art.names[it.key || it.kind] || '素材';
        btn.setAttribute('aria-label', btn.title);
        btn.dataset.pick = i;
        if (type === 'stickers') btn.dataset.key = visibleKeys[i];
        btn.append(preview(it));
        shelf.append(btn);
      }
    }
  }
  let shelfDrag = null;
  drawer.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-pick]');
    if (!b || e.button !== 0) return;
    const it = make(mode, +b.dataset.pick);
    shelfDrag = { it, x: e.clientX, y: e.clientY, id: e.pointerId, button: b };
    b.setPointerCapture(e.pointerId);
  });
  drawer.addEventListener('pointermove', (e) => {
    const d = shelfDrag;
    if (!d || e.pointerId !== d.id) return;
    if (!d.ghost && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 7) {
      d.ghost = preview(d.it);
      d.ghost.style.cssText =
        'position:fixed;width:116px;z-index:30;pointer-events:none;opacity:.8;transform:translate(-50%,-50%)';
      document.body.append(d.ghost);
      drawer.style.opacity = 0.28;
    }
    if (d.ghost) Object.assign(d.ghost.style, { left: e.clientX + 'px', top: e.clientY + 'px' });
  });
  function clearShelf() {
    shelfDrag?.ghost?.remove();
    shelfDrag = null;
    drawer.style.opacity = '';
  }
  drawer.onpointercancel = clearShelf;
  drawer.addEventListener('pointerup', (e) => {
    const d = shelfDrag;
    if (!d || d.id !== e.pointerId) return;
    clearShelf();
    const p = point(e);
    if (d.ghost && !onDesk(e)) return;
    insert(d.it, d.ghost ? p : null, d.it.kind === 'note' && !d.ghost);
  });
  drawer.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pick]');
    if (!b || e.detail || !mode) return;
    const it = make(mode, +b.dataset.pick);
    insert(it, null, it.kind === 'note');
  });
  let touch = new Map(),
    twoFingerPan = null;
  function center(it) {
    return { x: it.x + it.w / 2, y: it.y + it.h / 2 };
  }
  function reposition(it, w, h, c) {
    const f = w / it.w;
    it.w = w;
    it.h = h;
    it.x = c.x - w / 2;
    it.y = c.y - h / 2;
    if (it.size) it.size *= f;
    if (it.weight) it.weight *= f;
    keep(it);
  }
  function dist(p, q) {
    return Math.hypot(p.x - q.x, p.y - q.y);
  }
  function angle(a, b) {
    return (Math.atan2(a.y - b.y, a.x - b.x) * 180) / Math.PI;
  }
  function penLine(g, p) {
    const i = g.it;
    g.points.push(p.x, p.y);
    g.minX = Math.min(g.minX, p.x);
    g.maxX = Math.max(g.maxX, p.x);
    g.minY = Math.min(g.minY, p.y);
    g.maxY = Math.max(g.maxY, p.y);
    i.x = g.minX - weight;
    i.y = g.minY - weight;
    i.w = g.maxX - g.minX + weight * 2;
    i.h = g.maxY - g.minY + weight * 2;
    i.points = g.points.map((v, j) => (j % 2 ? (v - i.y) / i.h : (v - i.x) / i.w));
  }
  view.addEventListener('pointerdown', (e) => {
    if (!ready || e.target === editor || e.button > 1) return;
    PageTurn.cancel();
    const tabHit = e.target.closest('#tabs');
    if (tabHit) {
      const top = find(point(e));
      if (reading || pencil || !top || top.under) return;
    }
    if (draft) finish();
    if (e.pointerType === 'touch') {
      touch.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touch.size >= 2) {
        const [a, b] = [...touch.values()];
        view.setPointerCapture(e.pointerId);
        if (gesture?.before) doc = gesture.before;
        twoFingerPan = {
          a,
          b,
          px: pan.x,
          py: pan.y,
        };
        gesture = null;
        view.classList.remove('moving');
        refresh();
        return;
      }
    }
    if (gesture) return;
    const p = point(e),
      handle = e.target.closest('[data-drag]')?.dataset.drag;
    const start = { id: e.pointerId, p, cx: e.clientX, cy: e.clientY, pan: { ...pan } };
    const capture = () => {
      view.setPointerCapture(e.pointerId);
      e.preventDefault();
    };
    if (space || e.button === 1 || reading) {
      gesture = { ...start, type: 'pan', panning: space || e.button === 1 };
      capture();
      return;
    }
    if (pencil && (e.target === canvas || find(p))) {
      const it = Art.item('line', 0, 0, 1, 1, 0, { color: ink, weight, points: [] });
      gesture = {
        ...start,
        it,
        type: 'pen',
        before: state(),
        minX: p.x,
        maxX: p.x,
        minY: p.y,
        maxY: p.y,
        points: [p.x, p.y],
      };
      page().items.push(it);
      penLine(gesture, { x: p.x + 0.1, y: p.y + 0.1 });
      capture();
      schedule();
      return;
    }
    const it = handle ? current() : find(p);
    if (!handle) hideTools();
    select(it?.id || null);
    if (!it) {
      gesture = { ...start, type: 'pan' };
      capture();
      return;
    }
    const mid = center(it);
    gesture = {
      ...start,
      it,
      orig: clone(it),
      before: state(),
      type: handle || 'move',
      mid,
      offset: angle(p, mid),
      distance: Math.max(5, dist(p, mid)),
    };
    updateBounds();
    capture();
  });
  view.addEventListener('pointermove', (e) => {
    if (!ready) return;
    if (touch.has(e.pointerId)) touch.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (twoFingerPan && touch.size >= 2) {
      const [a, b] = [...touch.values()];
      const start = twoFingerPan;
      const ax = a.x - start.a.x,
        ay = a.y - start.a.y,
        bx = b.x - start.b.x,
        by = b.y - start.b.y;
      // Pan only when both fingers move together. Ignore pinches and twists on the editing desk.
      if (ax * bx + ay * by <= 0.5 * Math.hypot(ax, ay) * Math.hypot(bx, by)) return;
      pan = { x: start.px + (ax + bx) / 2, y: start.py + (ay + by) / 2 };
      layout();
      return;
    }
    const g = gesture,
      p = point(e);
    if (!g) {
      if (!pencil) view.classList.toggle('grab', !reading && !!find(p));
      return;
    }
    if (e.pointerId !== g.id) return;
    const dx = e.clientX - g.cx,
      dy = e.clientY - g.cy;
    if (g.type === 'pen') {
      penLine(g, p);
      schedule();
      return;
    }
    if (Math.hypot(dx, dy) < 2 && !g.moved) return;
    g.moved = true;
    if (
      g.type === 'pan' &&
      !g.panning &&
      !(portrait() && !overview) &&
      !pan.x &&
      !pan.y &&
      !g.scrub &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      const dir = g.p.x > W * 0.82 ? 1 : g.p.x < W * 0.18 ? -1 : 0;
      const next = dir && adjacent(dir);
      const overhang = doc.closed ? 0 : Folder.overhang;
      if (
        dir &&
        g.p.y >= 0 &&
        g.p.y <= H &&
        g.p.x >= -overhang &&
        g.p.x <= W + overhang &&
        next &&
        -dir * dx > 6 &&
        Math.abs(dx) > Math.abs(dy)
      ) {
        const old = PageTurn.capture(page(), canvas, false, 0);
        g.dir = dir;
        g.next = next;
        g.span = W * scale;
        const folding = next.closed || doc.closed;
        let targetRect;
        if (folding) {
          const w = (next.closed ? Folder.width : Art.W) * scale;
          const h = (next.closed ? Folder.height : Art.H) * scale;
          const v = view.getBoundingClientRect();
          targetRect = new DOMRect(v.x + (v.width - w) / 2, v.y + (v.height - h) / 2, w, h);
        }
        const target = PageTurn.capture(page(next), canvas, false, 0, targetRect);
        g.scrub = folding
          ? PageTurn.fold(view, book, old, target, next.closed, doc.cover, true)
          : PageTurn.start(view, book, old, target, dir, 0, true);
      }
    }
    if (g.scrub) {
      const fraction = clamp((-g.dir * dx) / g.span, 0, 1);
      g.progress = Math.acos(1 - 2 * fraction) / Math.PI;
      g.scrub.seek(g.progress);
      return;
    }
    if (g.type === 'pan') {
      // On a centred sheet a loose clip can create a few pixels of pan range.
      // Do not let that consume a one-finger page swipe.
      if (
        !g.panning &&
        !g.pan.x &&
        !g.pan.y &&
        (Math.hypot(dx, dy) < 10 || (Math.abs(dx) > Math.abs(dy) * 1.35 && adjacent(dx > 0 ? -1 : 1)))
      )
        return;
      pan = { x: g.pan.x + dx, y: g.pan.y + dy };
      layout();
      if (pan.x !== g.pan.x || pan.y !== g.pan.y) g.panning = true;
      return;
    }
    const it = g.it;
    if (g.type === 'move') {
      it.x = g.orig.x + dx / scale;
      it.y = g.orig.y + dy / scale;
      if (it.under && onPaper(p)) moveToPlane(it, false);
      view.classList.add('moving');
    }
    if (g.type === 'scale') {
      const f = clamp(
        dist(p, g.mid) / g.distance,
        27 / Math.max(g.orig.w, g.orig.h),
        1900 / Math.max(g.orig.w, g.orig.h),
      );
      reposition(it, g.orig.w * f, g.orig.h * f, g.mid);
    }
    if (g.type === 'rotate') {
      let a = (g.orig.r + angle(p, g.mid) - g.offset) % 360;
      if (e.shiftKey) a = Math.round(a / 15) * 15;
      else if (Math.abs(a % 90) < 2) a = Math.round(a / 90) * 90;
      it.r = a;
    }
    keep(it);
    if (it.under && !crossesEdge(it)) moveToPlane(it, false);
    updateBounds();
    schedule();
  });
  let lastTap = null;
  function pointerEnd(e) {
    touch.delete(e.pointerId);
    if (touch.size < 2) twoFingerPan = null;
    if (!gesture || e.pointerId !== gesture.id) return;
    const g = gesture;
    gesture = null;
    view.classList.remove('moving');
    if (e.type === 'pointercancel') {
      if (g.before) doc = g.before;
      refresh();
      return;
    }
    if (g.scrub) {
      const commit = g.progress > 0.19;
      if (commit) {
        hideTools();
        select(null);
        applyLocation(g.next, true);
      }
      g.scrub.release(commit);
      return;
    }
    if (g.type === 'pan') {
      const dx = e.clientX - g.cx;
      if (!g.panning && Math.abs(dx) > 62 && Math.abs(dx) > Math.abs(e.clientY - g.cy) * 1.8)
        step(dx > 0 ? -1 : 1);
      return;
    }
    if (g.moved || g.type === 'pen') {
      lastTap = null;
      checkpoint(g.before);
    } else if (
      g.type === 'move' &&
      isText(g.it) &&
      lastTap?.id === g.it.id &&
      Date.now() - lastTap.time < 450
    ) {
      lastTap = null;
      edit(g.it);
    } else {
      lastTap = { id: g.it.id, time: Date.now() };
      updateBounds();
    }
  }
  view.onpointerup = view.onpointercancel = pointerEnd;
  // A horizontal trackpad sweep, including its inertia, turns at most one leaf.
  let wheelX = 0,
    wheelAt = -Infinity,
    wheelTurned = false;
  view.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        return;
      }
      if (
        !ready ||
        gesture ||
        draft ||
        pencil ||
        space ||
        Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.5
      )
        return;
      e.preventDefault();
      if (e.timeStamp - wheelAt > 200) {
        wheelX = 0;
        wheelTurned = false;
      }
      wheelAt = e.timeStamp;
      if (wheelTurned) return;
      wheelX += e.deltaX * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? view.clientWidth : 1);
      if (Math.abs(wheelX) >= 64) {
        wheelTurned = true;
        step(Math.sign(wheelX));
      }
    },
    { passive: false },
  );
  for (const type of ['gesturestart', 'gesturechange'])
    view.addEventListener(type, (e) => e.preventDefault(), { passive: false });

  function ask(title, text, okay, initial) {
    const m = $('#modal'),
      input = $('#entry');
    $('#modal h2').textContent = title;
    $('#dialogContent').textContent = text;
    input.hidden = initial === undefined;
    input.value = initial ?? '';
    $('#ok').textContent = okay;
    $('#modal .confirm button').hidden = okay === '知道了';
    m.returnValue = 'cancel';
    m.showModal();
    if (!input.hidden) {
      input.focus();
      input.select();
    }
    return new Promise(
      (resolve) =>
        (m.onclose = () =>
          resolve(m.returnValue === 'ok' ? (input.hidden ? true : input.value) : false)),
    );
  }
  $('#entry').onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      $('#modal').close('ok');
    }
  };
  function download(blob, name) {
    const url = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = url;
    a.download = doc.title.replace(/[\\/:*?"<>|]/g, '-') + name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  function exportPng() {
    const { canvas: c } = Art.surface(page()),
      tag = doc.closed ? coverName() : fmt(doc.index + 1);
    c.toBlob((blob) => {
      if (blob) download(blob, '-' + tag + '.png');
      else toast('图片导出失败');
    }, 'image/png');
  }
  function verify(data) {
    const bad = () => {
      throw Error('无法识别这份手帐备份');
    };
    if (
      data?.version !== 1 ||
      typeof data.title !== 'string' ||
      data.title.length > 100 ||
      !data.media ||
      !Array.isArray(data.pages) ||
      !data.pages[data.index] ||
      !Number.isInteger(data.index)
    )
      bad();
    for (const [key, url] of Object.entries(data.media)) {
      if (
        !/^user-[a-z0-9-]+$/.test(key) ||
        !/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(url)
      )
        bad();
    }
    // Update the previous default on load and import, retaining personal titles.
    if (data.title === '拾物手帐') data.title = Art.defaultTitle;
    if (data.cover === undefined) data.cover = Folder.fresh();
    if (data.closed === undefined) data.closed = false;
    if (
      !data.cover ||
      typeof data.closed !== 'boolean' ||
      !Object.hasOwn(Folder.stocks, data.cover.stock)
    )
      bad();
    if (data.back === undefined) data.back = Folder.freshBack(data.cover.stock);
    if (data.atBack === undefined) data.atBack = false;
    if (!data.back || typeof data.atBack !== 'boolean') bad();
    data.atBack = data.closed && data.atBack;
    data.back.stock = data.cover.stock;
    data.back.reverse = true;
    delete data.cover.reverse;
    for (const p of [data.cover, ...data.pages, data.back]) {
      if (
        !(p === data.cover || p === data.back
          ? p.paper === 'cover'
          : ['plain', 'rule', 'grid', 'dot'].includes(p.paper)) ||
        !Array.isArray(p.items)
      )
        bad();
      for (const it of p.items) {
        if (
          !it ||
          (it.under != null && (typeof it.under !== 'boolean' || (it.under && p.paper === 'cover'))) ||
          typeof it.id !== 'string' ||
          !Object.hasOwn(Art.names, it.kind) ||
          ![it.x, it.y, it.w, it.h, it.r].every(Number.isFinite) ||
          it.w <= 0 ||
          it.h <= 0
        )
          bad();
        if (
          it.kind === 'photo' &&
          (!(Object.hasOwn(Art.assets, it.key) || Object.hasOwn(data.media, it.key)) ||
            (it.frame != null && !Object.hasOwn(Prints.frames, it.frame)) ||
            (it.style != null && !Object.hasOwn(Prints.styles, it.style)) ||
            (it.patternSize != null && ![0, 1, 2].includes(it.patternSize)) ||
            (it.strength != null &&
              (!Number.isFinite(it.strength) || it.strength < 0 || it.strength > 100)))
        )
          bad();
        if (
          isText(it) &&
          (!Object.hasOwn(Art.fonts, it.font) ||
            typeof it.text !== 'string' ||
            !Number.isFinite(it.size) ||
            it.size <= 0)
        )
          bad();
        if (
          it.kind === 'line' &&
          (!Array.isArray(it.points) || !it.points.every(Number.isFinite) || !Number.isFinite(it.weight))
        )
          bad();
        if (it.color && !/^#[0-9a-f]{6}$/i.test(it.color)) bad();
      }
    }
  }
  async function hydrate(data) {
    verify(data);
    insertKey = '';
    const loaded = await Promise.all(
      Object.entries(data.media).map(async ([key, url]) => [key, await loadImage(url)]),
    );
    for (const [key, img] of loaded) {
      images[key] = img;
      masks.delete(key);
    }
  }
  $('#restore').onchange = async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const value = JSON.parse(await f.text());
      verify(value);
      if (
        !(await ask(
          '打开手帐备份',
          '将用「' +
            value.title +
            '」的封面、封底和 ' +
            value.pages.length +
            ' 个跨页替换当前手帐。可用撤销恢复。',
          '打开',
        ))
      )
        return;
      await hydrate(value);
      // An explicit restore should stay exactly as imported on the next launch.
      value.juneTrip = true;
      select(null);
      change(() => {
        doc = value;
      });
      centerView();
      toast('手帐已打开');
    } catch {
      toast('无法打开，请使用本手帐导出的 JSON 备份。');
    }
  };
  let replacing = null;
  async function addFiles(list, at = null, target = null) {
    const entries = Array.from(list).filter((f) =>
      /^image\/(jpeg|png|webp|avif|gif|heic|heif)$/i.test(f.type),
    );
    if (!entries.length) {
      toast('请使用 JPG、PNG 或 WebP 等图片');
      return;
    }
    const origin = page().id;
    hideTools();
    toast('正在整理照片…', 10000);
    const added = [];
    for (const f of entries) {
      const url = URL.createObjectURL(f);
      try {
        const img = await loadImage(url),
          ratio = Math.min(1, 2500 / Math.max(img.width, img.height));
        const c = makeCanvas(
          Math.max(1, Math.round(img.width * ratio)),
          Math.max(1, Math.round(img.height * ratio)),
        );
        const g = c.getContext('2d');
        g.imageSmoothingQuality = 'high';
        g.drawImage(img, 0, 0, c.width, c.height);
        const data = c.toDataURL(f.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', 0.92),
          key = 'user-' + uid();
        images[key] = await loadImage(data);
        added.push([key, data]);
      } catch (err) {
        console.warn(err);
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    if (!added.length) {
      toast('图片没有读入，请换一张 JPG 或 PNG。');
      return;
    }
    if (page().id !== origin) {
      toast('已切换跨页，请重新选择照片。');
      return;
    }
    const original = page().items.find((i) => i.id === target);
    const before = state();
    for (const [j, [key, data]] of added.entries()) {
      doc.media[key] = data;
      if (original) {
        const fresh = Art.picture(key, 0, 0, original.w, original.r, original.frame),
          mid = center(original);
        if (fresh.h > H * 0.9) {
          fresh.w *= (H * 0.9) / fresh.h;
          fresh.h = H * 0.9;
        }
        Object.assign(original, {
          key,
          w: fresh.w,
          h: fresh.h,
          x: mid.x - fresh.w / 2,
          y: mid.y - fresh.h / 2,
        });
        selected = original.id;
        keep(original);
        if (original.under && !crossesEdge(original)) moveToPlane(original, false);
        break;
      }
      const im = images[key],
        w = Math.min(505, (520 * im.width) / im.height);
      const item = Art.picture(key, 0, 0, w, ((j % 3) - 1) * 3, 'none');
      const rect = view.getBoundingClientRect();
      const p =
        at ??
        (doc.closed || single() || pan.x || pan.y
          ? point({ clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 })
          : { x: 520, y: 425 });
      item.x = p.x - item.w / 2 + (j % 6) * 46;
      item.y = p.y - item.h / 2 + (j % 6) * 34;
      keep(item);
      page().items.push(item);
      selected = item.id;
    }
    checkpoint(before);
    toast(
      original
        ? '已替换照片'
        : '已贴入 ' +
            added.length +
            ' 张照片' +
            (entries.length > added.length ? '，部分格式无法读取' : ''),
    );
  }
  $('#files').onchange = (e) => {
    const files = Array.from(e.target.files);
    e.target.value = '';
    if (files.length) addFiles(files, null, replacing);
    replacing = null;
  };
  document.addEventListener('paste', (e) => {
    if (
      ready &&
      !draft &&
      !reading &&
      !$('#volume').open &&
      !$('#modal').open &&
      !lab.open &&
      e.clipboardData.files.length
    ) {
      e.preventDefault();
      addFiles(e.clipboardData.files);
    }
  });
  window.addEventListener('dragover', (e) => {
    e.preventDefault();
    if (!reading && ready && !lab.open && !$('#modal').open) $('#dropHint').hidden = false;
  });
  window.addEventListener('dragleave', (e) => {
    if (!e.relatedTarget) $('#dropHint').hidden = true;
  });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    $('#dropHint').hidden = true;
    if (!ready || reading || lab.open || $('#modal').open || $('#volume').open) return;
    if (draft) finish();
    const p = point(e);
    addFiles(e.dataTransfer.files, onDesk(e) ? p : null);
  });
  // A modal proof is kept separate from the journal until the user applies it.
  const lab = $('#photoLab'),
    proof = $('#proof'),
    sizeSelect = $('#patternSize'),
    strength = $('#strength');
  let trial = null,
    proofFrame = 0;
  function showPrint(canvas, frame, style, amount, mini = false, patternSize = trial.patternSize) {
    const im = images[trial.key];
    const w = 500,
      h = Prints.height(frame, w, im.height / im.width);
    const g = canvas.getContext('2d');
    g.resetTransform();
    g.clearRect(0, 0, canvas.width, canvas.height);
    const scale = (mini ? 0.9 : 0.89) * Math.min(canvas.width / w, canvas.height / h);
    g.scale(scale, scale);
    const sample = {
      kind: 'photo',
      key: trial.key,
      frame,
      style,
      patternSize,
      strength: amount,
      mini,
      w,
      h,
      r: 0,
      x: (canvas.width / scale - w) / 2,
      y: (canvas.height / scale - h) / 2,
    };
    g.imageSmoothingQuality = 'high';
    Art.draw(g, sample);
  }
  function drawProof() {
    if (!lab.open || !trial) return;
    const rect = proof.parentElement.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width * 2)),
      h = Math.max(1, Math.round(rect.height * 2));
    if (proof.width !== w || proof.height !== h) {
      proof.width = w;
      proof.height = h;
    }
    showPrint(proof, trial.frame, trial.style, trial.strength);
  }
  function scheduleProof() {
    if (!proofFrame)
      proofFrame = requestAnimationFrame(() => {
        proofFrame = 0;
        drawProof();
      });
  }
  new ResizeObserver(scheduleProof).observe(proof.parentElement);
  function markChoice() {
    const { mode, style, frame } = trial;
    const active =
      mode === 'preset'
        ? Prints.presets.find((p) => p.frame === frame && p.style === style)?.style
        : trial[mode];
    for (const b of all('#swatches button'))
      b.setAttribute('aria-pressed', String(b.dataset.choice === active));
    const showAmount = mode !== 'frame' && style !== 'original';
    $('#removeFrame').hidden = mode !== 'frame';
    $('#removeFrame').disabled = frame === 'none';
    $('#strengthRow').style.visibility = showAmount ? 'visible' : 'hidden';
    const pattern = Prints.patterns[style];
    sizeSelect.hidden = !showAmount || !pattern;
    if (!sizeSelect.hidden) {
      sizeSelect.replaceChildren(
        ...['小', '中', '大'].map((label, i) => new Option(pattern + ' · ' + label, String(i))),
      );
      sizeSelect.value = trial.patternSize;
    }
    strength.disabled = !showAmount;
    strength.value = trial.strength;
    $('#strengthRow output').value = trial.strength + '%';
    scheduleProof();
  }
  function showChoices(mode) {
    trial.mode = mode;
    for (const b of all('.photo-tabs button'))
      b.setAttribute('aria-pressed', String(mode === b.dataset.mode));
    const swatches = $('#swatches');
    swatches.replaceChildren();
    // The same eight pairs define the order of both independent pickers.
    for (const preset of Prints.presets) {
      const { frame, style, patternSize } = preset;
      const isFrame = mode === 'frame',
        paired = mode === 'preset';
      const id = isFrame ? frame : style;
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.choice = id;
      const canvas = makeCanvas(220, 152);
      const name = document.createElement('span');
      name.textContent = isFrame ? Prints.frames[frame][0] : Prints.styles[style];
      if (paired) {
        const label = document.createElement('small');
        label.textContent = Prints.frames[frame][0];
        name.append(label);
        button.setAttribute('aria-label', Prints.styles[style] + ' · ' + label.textContent);
      }
      button.append(canvas, name);
      swatches.append(button);
      showPrint(
        canvas,
        mode === 'style' ? 'none' : frame,
        isFrame ? trial.style : style,
        isFrame ? trial.strength : 100,
        true,
        paired ? patternSize : trial.patternSize,
      );
      button.onclick = () => {
        if (paired) Object.assign(trial, preset, { strength: 100 });
        else {
          if (!isFrame && trial.strength === 0) trial.strength = 100;
          trial[mode] = id;
        }
        markChoice();
      };
    }
    markChoice();
  }
  $('#removeFrame').onclick = () => {
    trial.frame = 'none';
    markChoice();
  };
  function openPhoto(it, mode) {
    if (it.kind !== 'photo') return;
    trial = {
      id: it.id,
      key: it.key,
      frame: it.frame || 'none',
      style: it.style || 'original',
      patternSize: it.patternSize ?? 1,
      strength: it.strength ?? 100,
    };
    lab.returnValue = 'cancel';
    lab.showModal();
    showChoices(mode);
    lab.querySelector('.photo-tabs [aria-pressed=true]').focus({ preventScroll: true });
  }
  for (const btn of all('.photo-tabs button')) btn.onclick = () => showChoices(btn.dataset.mode);
  sizeSelect.onchange = () => {
    trial.patternSize = Number(sizeSelect.value);
    scheduleProof();
  };
  strength.oninput = () => {
    trial.strength = +strength.value;
    $('#strengthRow output').value = strength.value + '%';
    scheduleProof();
  };
  $('#revertPhoto').onclick = () => {
    Object.assign(trial, { frame: 'none', style: 'original', patternSize: 1, strength: 100 });
    showChoices(trial.mode);
  };
  lab.onclose = () => {
    const it = current(),
      options = trial;
    trial = null;
    if (lab.returnValue !== 'apply' || !it || !options || it.id !== options.id || it.key !== options.key)
      return;
    const style = options.strength ? options.style : 'original';
    const amount = style === 'original' ? 100 : options.strength;
    const size = Prints.patterns[style] ? options.patternSize : 1;
    if (
      it.frame === options.frame &&
      (it.style || 'original') === style &&
      (it.patternSize ?? 1) === size &&
      (it.strength ?? 100) === amount
    )
      return;
    change(() => {
      if (it.frame !== options.frame) {
        const im = images[it.key];
        const h = Prints.height(options.frame, it.w, im.height / im.width);
        it.y -= (h - it.h) / 2;
        it.h = h;
        it.frame = options.frame;
        keep(it);
        if (it.under && !crossesEdge(it)) moveToPlane(it, false);
      }
      if (size === 1) delete it.patternSize;
      else it.patternSize = size;
      if (style === 'original') {
        delete it.style;
        delete it.strength;
      } else {
        it.style = style;
        it.strength = amount;
      }
    });
  };
  function itemCommand(a) {
    const it = current();
    if (!it) return;
    const items = page().items,
      i = items.indexOf(it);
    if (a === 'edit') {
      edit(it);
      return;
    }
    if (a === 'preset') {
      openPhoto(it, a);
      return;
    }
    if (a === 'replace') {
      replacing = it.id;
      $('#files').multiple = false;
      $('#files').click();
      return;
    }
    if (a === 'above' || a === 'below') {
      const next = items[i + (a === 'above' ? 1 : -1)];
      if (!next || !!next.under !== !!it.under) {
        toast(a === 'above' ? '已经在最上层' : '已经在最下层');
        return;
      }
    }
    change(() => {
      if (a === 'tuck') moveToPlane(it, !it.under);
      if (a === 'delete') {
        items.splice(i, 1);
        selected = null;
      }
      if (a === 'copy') {
        const copy = { ...clone(it), id: uid(), x: it.x + 34, y: it.y + 30 };
        delete copy.under;
        keep(copy);
        items.push(copy);
        selected = copy.id;
      }
      if (a === 'above' || a === 'below') {
        const next = i + (a === 'above' ? 1 : -1);
        [items[i], items[next]] = [items[next], items[i]];
      }
      if (a === 'font') {
        const fonts = ['pen', 'title', 'sans', 'serif', 'mono'];
        it.font = fonts[(fonts.indexOf(it.font) + 1) % fonts.length];
        Art.sizeToText(ctx, it);
      }
      if (a === 'color') it.color = Art.colors[(Art.colors.indexOf(it.color) + 1) % Art.colors.length];
    });
  }
  async function action(a, d = {}) {
    if (!ready || gesture || !a) return;
    if (draft) finish();
    if (a !== 'export') $('#menu').hidden = true;
    PageTurn.cancel();
    switch (a) {
      case 'palette':
        if (!doc.closed) goCover({ ...coverLocation(false), index: doc.index, leaf });
        panel('stock');
        break;
      case 'paperStock':
        if (doc.closed && d.stock !== doc.cover.stock && Object.hasOwn(Folder.stocks, d.stock)) {
          change(() => (doc.back.stock = doc.cover.stock = d.stock));
          for (const b of all('.swatches button'))
            b.setAttribute('aria-pressed', String(b.dataset.stock === d.stock));
        }
        break;
      case 'layers':
      case 'stickers':
      case 'tapes':
      case 'draw':
      case 'notes':
        panel(a);
        break;
      case 'collection': {
        if (d.category !== category) {
          category = d.category;
          panel('stickers', true);
          drawer.querySelector('.collections [aria-pressed=true]').focus({ preventScroll: true });
        }
        break;
      }
      case 'choose': {
        const it = page().items[Number(d.index)];
        hideTools();
        if (single()) leaf = Number(it.x + it.w / 2 > W / 2);
        centerView(it);
        select(it.id);
        break;
      }
      case 'front':
      case 'back': {
        const list = page().items,
          container = $('#drawer'),
          y = container.scrollTop;
        change(() => {
          const it = list[Number(d.index)];
          moveToPlane(it, a === 'back' && it.under, a === 'front');
        });
        panel('layers', true);
        container.scrollTop = y;
        break;
      }
      case 'ink':
        ink = Art.colors[+d.index];
        panel('draw', true);
        break;
      case 'text':
        insert(Art.lettering('', 0, 0, 408, 36), null, true);
        break;
      case 'upload':
        replacing = null;
        $('#files').multiple = true;
        $('#files').click();
        break;
      case 'undo':
        traverse(undo, redo);
        break;
      case 'redo':
        traverse(redo, undo);
        break;
      case 'prev':
      case 'next':
        step(a === 'next' ? 1 : -1);
        break;
      case 'leafMode':
        hideTools();
        select(null);
        overview = !overview;
        centerView();
        break;
      case 'add':
        turn(doc.index + 1, true);
        toast('已添加空白跨页');
        break;
      case 'go':
        hideTools();
        if (+d.page === doc.index) {
          leaf = 0;
          centerView();
        } else turn(+d.page);
        break;
      case 'paper':
        if (!doc.closed && page().paper !== d.type) {
          change(() => (page().paper = d.type));
          for (const b of all('.sheet-options [data-action=paper]'))
            b.setAttribute('aria-pressed', String(b.dataset.type === d.type));
        }
        break;
      case 'duplicatePage': {
        const p = clone(page());
        p.id = uid();
        p.items.forEach((it) => (it.id = uid()));
        hideTools();
        change(() => {
          doc.pages.splice(doc.index + 1, 0, p);
          doc.index++;
        });
        break;
      }
      case 'deletePage':
        if (
          await ask(
            '删除这个跨页？',
            '第 ' + (doc.index + 1) + ' 跨页上的内容将一起移除。可以用撤销恢复。',
            '删除',
          )
        ) {
          hideTools();
          change(() => {
            if (doc.pages.length === 1) page().items = [];
            else {
              doc.pages.splice(doc.index, 1);
              doc.index = Math.min(doc.index, doc.pages.length - 1);
            }
          });
        }
        break;
      case 'volume':
        hideTools();
        select(null);
        space = false;
        Volume.open(doc, (index, closed, atBack) => {
          if (doc.index !== index || doc.closed !== closed || doc.atBack !== atBack) {
            leaf = atBack || (doc.atBack && !closed && index === doc.pages.length - 1) ? 1 : 0;
            doc.atBack = atBack;
            doc.closed = closed;
            doc.index = index;
            pan = { x: 0, y: 0 };
            save();
          }
          if (reading) {
            reading = false;
            document.body.classList.remove('reading');
            $('#readbar').hidden = true;
          }
          refresh();
        });
        break;
      case 'read':
        hideTools();
        select(null);
        reading = !reading;
        document.body.classList.toggle('reading', reading);
        $('#readbar').hidden = !reading;
        centerView();
        break;
      case 'close':
        hideTools();
        break;
      case 'export': {
        const show = $('#menu').hidden;
        hideTools();
        select(null);
        $('#menu').hidden = !show;
        break;
      }
      case 'png':
        exportPng();
        break;
      case 'backup':
        download(new Blob([JSON.stringify(snapshot())], { type: 'application/json' }), '-手帐备份.json');
        break;
      case 'import':
        $('#restore').click();
        break;
      case 'help':
        await ask(
          '手帐用法',
          '「素材」按用途分类，可以从右上角筛选来源。单击贴入，或直接拖到纸面。选中照片，点「照片效果」选择预设，或单独调整边框与风格，再点「应用」。跨过纸边的图片可选「夹到页下」。抓住露出的部分往里拖就能抽出，也可从「图层」选取。\n点选物件，拖角点缩放，拖圆柄旋转。双击文字或便笺即可书写。按住 Shift 可按 15° 旋转。\n\n第一页点左箭头或向右滑，合到封面。最后一页点右箭头或向左滑，合到封底。反向翻页即可打开。点左下角「封面调色」选材质或添加配件，点右箭头回到刚才的内页。照片和夹子可以伸到书外，点击 3D 可旋转整本手帐。\n拖动双页外侧的空白页边，或在空白处左右滑动翻页。按住空格拖动或双指平移可查看伸出屏幕的素材。点书本两侧的箭头翻页。点「图层」里的「纸张与跨页」可换纸、新建、复制或删除跨页。\n\n⌘ / Ctrl + Z 撤销，+ D 复制，Delete 删除。\n手帐只保存在当前浏览器。更换设备、移动文件或清理浏览器前，请先导出整本备份。',
          '知道了',
        );
        break;
      default:
        if (
          ['edit', 'copy', 'delete', 'color', 'font', 'preset', 'replace', 'above', 'below', 'tuck'].includes(a)
        )
          itemCommand(a);
    }
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-action]');
    if (!b || b.disabled) return;
    action(b.dataset.action, b.dataset);
  });
  document.addEventListener('pointerdown', (e) => {
    if (!ready) return;
    if (!e.target.closest('#menu,#export')) $('#menu').hidden = true;
    if (
      !e.target.closest('#tools,#drawer,#viewport,#stockButton,[data-action=layers]') &&
      !drawer.hidden
    )
      hideTools();
  });
  $('#rename').onclick = async () => {
    if (!ready) return;
    const title = await ask('给手帐取名', '', '保存', doc.title);
    if (title && title.trim()) change(() => (doc.title = title.trim()));
  };
  $('#saving').onclick = () => action('help');
  document.addEventListener('keydown', (e) => {
    if (!ready || lab.open || $('#modal').open || $('#volume').open || draft || e.isComposing || gesture)
      return;
    // Leave the native filter's arrow and type-ahead keys to the browser.
    if (e.target.matches('.source-filter select') && e.key !== 'Escape') return;
    if (e.target.matches('.collections button') && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      const tabs = all('.collections button');
      const next = tabs.indexOf(e.target) + (e.key === 'ArrowRight' ? 1 : -1);
      tabs[(next + tabs.length) % tabs.length].click();
      return;
    }
    if (e.target.matches('input[type=range]') && e.key.startsWith('Arrow')) return;
    const key = e.key.toLowerCase(),
      mod = e.metaKey || e.ctrlKey;
    if (key === 'escape') {
      if (reading) action('read');
      else {
        hideTools();
        select(null);
      }
      return;
    }
    if (key === ' ' && e.target.tagName !== 'BUTTON') {
      space = true;
      e.preventDefault();
      return;
    }
    if (key === 'arrowleft' || key === 'arrowright' || key === 'arrowup' || key === 'arrowdown') {
      e.preventDefault();
      const it = current();
      const n = e.shiftKey ? 10 : 2;
      if (it && !reading)
        change(() => {
          it.x += key === 'arrowleft' ? -n : key === 'arrowright' ? n : 0;
          it.y += key === 'arrowup' ? -n : key === 'arrowdown' ? n : 0;
          keep(it);
          if (it.under && !crossesEdge(it)) moveToPlane(it, false);
        });
      else if (key === 'arrowleft' || key === 'arrowright')
        action(key === 'arrowleft' ? 'prev' : 'next');
      return;
    }
    if (reading) return;
    if (mod && ['z', 'y', 'd', 's'].includes(key)) {
      e.preventDefault();
      action(
        key === 'z'
          ? e.shiftKey
            ? 'redo'
            : 'undo'
          : key === 'y'
            ? 'redo'
            : key === 'd'
              ? 'copy'
              : 'backup',
      );
    } else if (key === 'delete' || key === 'backspace') {
      e.preventDefault();
      action('delete');
    } else if (key === 'enter' && isText(current()) && e.target.tagName !== 'BUTTON') {
      e.preventDefault();
      edit(current());
    }
  });
  window.onkeyup = (e) => {
    if (e.key === ' ') space = false;
  };
  window.addEventListener('blur', () => {
    space = false;
  });
  window.addEventListener('resize', () => {
    PageTurn.cancel();
    if (ready) layout();
  });
  window.addEventListener('beforeunload', (e) => {
    if (draft) finish();
    if (ready && stored !== revision) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && draft) finish();
  });
  async function start() {
    const files = window.FIELD_FILES || {};
    await Promise.all([
      ...Object.entries(Art.assets).map(
        async ([k, f]) => (images[k] = await loadImage(files[f] || 'assets/' + f)),
      ),
      document.fonts.load('32px "Field Hand"'),
      document.fonts.load('22px "Field Serif"'),
    ]);
    try {
      db = await connect();
    } catch {
      db = null;
    }
    let failed = false;
    try {
      const saved = await storage();
      if (saved) {
        await hydrate(saved);
        doc = saved;
        status('已存本机');
      }
    } catch (e) {
      console.warn(e);
      failed = true;
    }
    const previous = doc && !doc.juneTrip ? state() : null;
    if (!doc) {
      doc = { ...Art.seed(), cover: { ...Folder.fresh(), stock: 'gray' }, back: Folder.freshBack('gray') };
    }
    const installed = Trip.install(doc);
    if (previous) undo.push({ ...previous, juneTrip: true });
    ready = true;
    layout();
    refresh();
    $('#loading').hidden = true;
    if (failed) {
      status('请备份', true);
      toast('没有读到本机记录，请在「导出」中打开备份或备份本次创作。', 6000);
    } else if (installed || $('#saving span').textContent !== '已存本机') {
      save(previous);
      if (previous) toast('已加入三页拼贴，原有内容已保留。可撤销。', 3200);
    }
  }
  start().catch((e) => {
    console.error(e);
    $('#loading').textContent = '素材加载失败，请重新打开完整的手帐文件';
  });
})();
