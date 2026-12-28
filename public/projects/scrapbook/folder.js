// Flat stock, die-cut outlines and hardware for the two leaves of the folder.
const Folder = (() => {
  const W = 720,
    H = 956,
    tab = 76,
    width = W + tab,
    overhang = width - Art.W / 2,
    insetY = (H - Art.H) / 2;
  const T = Journal3D,
    pi = Math.PI;
  // Upper-left origin in paper space. Both renderers follow the same cut line.
  function trace(p, back) {
    const right = back ? width : W;
    p.moveTo(0, 0);
    p.lineTo(right - 24, 0);
    p.quadraticCurveTo(right, 0, right, 24);
    if (back) {
      p.lineTo(width, 434);
      p.quadraticCurveTo(width, 448, width - 14, 455);
      p.lineTo(W + 14, 478);
      p.quadraticCurveTo(W, 485, W, 501);
    }
    // Viewed open, the front board is reflected to the left of the spine.
    // Its lower tab mates with the upper tab on the rear board.
    if (!back) {
      p.lineTo(W, H - 501);
      p.quadraticCurveTo(W, H - 485, W + 14, H - 478);
      p.lineTo(width - 14, H - 455);
      p.quadraticCurveTo(width, H - 448, width, H - 434);
    }
    const bottom = back ? W : width;
    p.lineTo(bottom, H - 30);
    p.quadraticCurveTo(bottom, H, bottom - 30, H);
    p.lineTo(0, H);
    p.closePath();
  }
  function canvas(w, h, d = 1) {
    const el = document.createElement('canvas');
    el.width = w * d;
    el.height = h * d;
    const c = el.getContext('2d');
    c.scale(d, d);
    return c;
  }
  let seed = 6819;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  // Fine pulp, wider patches of stock, and a few long fibres, in three scales.
  const stocks = {
    kraft: ['牛皮纸', '#c58a58', '原浆纸'],
    gray: ['岩灰', '#989793', '再生纸'],
    black: ['炭黑', '#303033', '细纹布'],
    blue: ['靛蓝', '#334f78', '亚麻布'],
    green: ['松绿', '#40584d', '棉麻布'],
    wine: ['酒红', '#783842', '压纹纸'],
  };
  const tiles = new Map();
  function tile(id) {
    if (tiles.has(id)) return tiles.get(id);
    const n = 288,
      d = n * 2,
      c = canvas(n, n, 2),
      raw = c.createImageData(d, d);
    const rgb = stocks[id][1]
      .slice(1)
      .match(/../g)
      .map((v) => parseInt(v, 16));
    const cloth = ['blue', 'green', 'black'].includes(id);
    const freq = id === 'black' ? 6 : id === 'green' ? 9 : 8;
    seed = 6819 + Object.keys(stocks).indexOf(id) * 718;
    // Vary the thread tension and lightness along each warp and weft.
    const strands = Array.from({ length: d * 2 }, () => rand() * 2 - 1);
    const wave = (i) => Math.sin((i * 2 * pi) / freq);
    for (let y = 0; y < d; y++)
      for (let x = 0; x < d; x++) {
        const a = y * d + x;
        let v = (rand() + rand() - 1) * (cloth ? 24 : 33);
        if (cloth) {
          const wx = wave(x + strands[Math.floor(y / 6)] * 0.56),
            wy = wave(y + strands[d + Math.floor(x / 7)] * 0.56);
          const weave = (Math.floor(x / freq) + Math.floor(y / freq)) % 2 === 0;
          v += (weave ? wx : wy) * 13 + (weave ? wy : wx) * 3 + 5 * (strands[x] + strands[y + d]);
        } else if (id === 'wine') {
          v += wave(x + y) * 6 + wave(x - y) * 4;
        }
        for (let k = 0; k < 3; k++) raw.data[4 * a + k] = rgb[k] + v;
        raw.data[4 * a + 3] = 255;
      }
    c.putImageData(raw, 0, 0);
    for (const [scale, weight] of [
      [3, 0.123],
      [9, 0.072],
      [28, 0.047],
      [77, 0.036],
    ]) {
      const z = Math.ceil(d / scale),
        low = canvas(z, z),
        pix = low.createImageData(z, z);
      for (let i = 0; i < pix.data.length; i += 4) {
        const v = rand() * 228 + 14;
        pix.data[i] = pix.data[i + 1] = pix.data[i + 2] = v;
        pix.data[i + 3] = 255;
      }
      low.putImageData(pix, 0, 0);
      c.globalAlpha = weight;
      c.globalCompositeOperation = 'overlay';
      c.drawImage(low.canvas, 0, 0, n, n);
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    for (let i = 0; i < (cloth ? 1100 : 2500); i++) {
      const x = rand() * n,
        y = rand() * n,
        a = cloth ? (rand() < 0.5 ? 0 : pi / 2) + 0.04 * rand() : rand() * pi * 2,
        len = rand() ** 3 * 6 + 0.5;
      rule(
        c,
        x,
        y,
        x + Math.cos(a) * len,
        y + Math.sin(a) * len,
        rand() > 0.5 ? '#fffaf046' : '#2019144a',
        0.15 + rand() * 0.84,
      );
    }
    if (id === 'gray')
      for (let i = 0; i < 250; i++) {
        c.fillStyle = rand() > 0.44 ? '#36332b5a' : '#fffef677';
        c.fillRect(rand() * n, rand() * n, rand() * 3 + 0.6, rand() * 1.5 + 0.4);
      }
    tiles.set(id, c.canvas);
    return c.canvas;
  }
  function stock(id) {
    seed = 43286;
    const c = canvas(width, H, 2);
    const tileImage = tile(id);
    for (let x = 0; x < width; x += 288)
      for (let y = 0; y < H; y += 288) c.drawImage(tileImage, x, y, 288, 288);
    const light = c.createLinearGradient(0, 0, width, H);
    light.addColorStop(0, '#fff9eb1c');
    light.addColorStop(0.56, '#fffffa00');
    light.addColorStop(1, '#15111a1b');
    c.fillStyle = light;
    c.fillRect(0, 0, width, H);
    return c.canvas;
  }
  function sample(id) {
    const c = canvas(100, 64, 2);
    c.drawImage(tile(id), 0, 0, 150, 96, 0, 0, 100, 64);
    const shade = c.createLinearGradient(0, 0, 0, 64);
    shade.addColorStop(0, '#ffffff24');
    shade.addColorStop(0.45, '#ffffff00');
    shade.addColorStop(1, '#00000022');
    c.fillStyle = shade;
    c.fillRect(0, 0, 100, 64);
    return c.canvas;
  }
  function box(g, x, y, w, h, r, fill) {
    g.fillStyle = fill;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  }
  function rule(g, x, y, X, Y, ink, width = 1) {
    g.strokeStyle = ink;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(X, Y);
    g.stroke();
  }
  function text(g, s, x, y, size, color = '#2a241e', font = 'Georgia', bold = false) {
    g.fillStyle = color;
    g.font = (bold ? 'bold ' : '') + size + 'px ' + font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(s, x, y);
  }
  function lift(g) {
    g.shadowColor = '#32150469';
    g.shadowBlur = 5;
    g.shadowOffsetY = 3;
    g.shadowOffsetX = 1;
  }
  function label(g) {
    const ink = '#312b25',
      paper = '#fffdf3';
    g.save();

    g.save();
    lift(g);
    box(g, 0, 0, 356, 249, 15, paper);
    g.restore();
    g.lineWidth = 1.4;
    g.strokeStyle = '#342d27';
    g.strokeRect(18, 73, 320, 157);
    rule(g, 18, 111, 338, 111, ink, 1.15);
    rule(g, 18, 183, 338, 183, ink, 1.3);
    rule(g, 175, 183, 175, 230, ink, 1);
    for (const x of [80, 276]) {
      g.save();
      g.translate(x, 40);
      g.beginPath();
      for (let k = 0; k < 16; k++) {
        const l = k % 2 ? 3 : k % 4 ? 7 : 12;
        g.lineTo(Math.cos((pi * k) / 8) * l, Math.sin((pi * k) / 8) * l);
      }
      g.closePath();
      g.fillStyle = ink;
      g.fill();
      g.restore();
    }
    text(g, 'F I E L D', 178, 29, 16, ink, 'Georgia', true);
    text(g, 'A R C H I V E', 178, 49, 16, ink, 'Georgia', true);
    text(g, 'P E R S O N A L    R E C O R D S', 178, 93, 11.8, ink, 'Georgia');
    text(g, 'COLLECTION    N°  01', 178, 148, 23, ink, 'Georgia', true);
    text(g, 'REF.  001 – A', 96, 207, 14, ink, '"Courier New"', true);
    text(g, 'FILE   /   01', 257, 207, 14, ink, '"Courier New"', true);
    g.restore();
  }
  function seal(g) {
    seed = 15276;
    g.save();
    g.save();
    lift(g);
    box(g, 0, 0, 476, 119, 2, '#ce3029');
    g.restore();
    box(g, 20, 15, 436, 60, 1, '#241f22');
    text(g, 'C L A S S I F I E D', 238, 47, 34, '#dc4841', 'Georgia', true);
    text(g, 'Private access only', 238, 96, 18, '#42191a', 'Georgia');
    for (let i = 0; i < 2200; i++) {
      g.fillStyle = rand() < 0.5 ? '#fac18d44' : '#190e1026';
      g.fillRect(rand() * 476, rand() * 119, rand() * 3.1, 0.5 + rand());
    }
    g.restore();
  }
  function silver(g) {
    lift(g);
    g.drawImage(Art.images['pick-16'], 0, 0, 128, 120);
  }
  function wireArt(g) {
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(3.5, 98);
    g.lineTo(3.5, 19);
    g.bezierCurveTo(3.5, -2, 27.5, -2, 27.5, 19);
    g.lineTo(27.5, 69);
    lift(g);
    g.lineWidth = 6;
    g.strokeStyle = '#611818';
    g.stroke();
    g.shadowColor = 'transparent';
    g.lineWidth = 4;
    g.strokeStyle = '#ad2420';
    g.stroke();
    g.translate(-0.9, 0);
    g.lineWidth = 1;
    g.strokeStyle = '#ec8078';
    g.stroke();
  }
  const parts = {
    fileLabel: [166, 139, 356, 249, -0.34, label],
    fileSeal: [117, 721, 476, 119, -0.5, seal],
    fileTab: [582, 206, 348, 44, 90, indexLabel],
    fileClip: [129, -78, 128, 120, 0, silver],
    fileWire: [138, 859, 31, 101, 15, wireArt],
  };
  function piece(index) {
    const kind = Object.keys(parts)[index];
    return Art.item(kind, ...parts[kind].slice(0, 5));
  }
  function fresh() {
    return {
      id: Art.uid(),
      paper: 'cover',
      stock: 'kraft',
      items: Object.keys(parts).map((_, i) => piece(i)),
    };
  }
  function drawPiece(g, it) {
    const [, , w, h, , paint] = parts[it.kind];
    g.scale(it.w / w, it.h / h);
    paint(g);
  }
  function indexLabel(g) {
    g.save();
    g.translate(174, 22);
    g.save();
    lift(g);
    box(g, -174, -22, 348, 44, 2, '#acd0b1');
    g.restore();
    text(g, 'A R C H I V E     /     N°   0 1', 0, 1, 17, '#273c34', 'Georgia', true);
    g.restore();
  }
  function coverSheet(base, side) {
    const back = side === 'back' || side === 'right';
    const g = canvas(width, H, 2);
    g.beginPath();
    trace(g, back);
    g.clip();
    g.drawImage(base, 0, 0, width, H);
    const crease = g.createLinearGradient(0, 0, 64, 0);
    for (const [x, col] of [
      [0, '#0a080741'],
      [0.12, '#18131308'],
      [0.47, '#28242210'],
      [0.55, '#140e083a'],
      [0.62, '#fdfaf329'],
      [1, '#fff0db00'],
    ])
      crease.addColorStop(x, col);
    g.fillStyle = crease;
    g.fillRect(0, 0, 64, H);
    for (const x of [19, 35, 52]) {
      rule(g, x, 0, x, H, '#13131335', 1);
      rule(g, x + 1, 0, x + 1, H, '#fffffa40', 1);
    }

    if (side === 'right' || side === 'left') {
      const start = back ? 0 : H - 477,
        end = back ? 477 : H;
      rule(g, W, start, W, end, '#15121252', 1.4);
      rule(g, W + 2, start, W + 2, end, '#f8f7ee66', 1);
    }
    if (side === 'back') {
      g.save();
      g.translate(W - 67, H - 80);
      g.scale(-1, 1);
      for (let x = 0; x < 122; x += 2 + Math.floor(rand() * 4)) {
        g.fillStyle = '#40231199';
        g.fillRect(x, 0, 1 + Math.floor(rand() * 2), 24);
      }
      text(g, 'A  0 0 1   /   0 1', 61, 37, 11, '#482710c4', 'monospace');
      g.restore();
    }
    g.beginPath();
    trace(g, back);
    g.lineWidth = 3;
    g.strokeStyle = '#100f0e69';
    g.stroke();
    return g.canvas;
  }
  let papers;
  function art(id) {
    if (papers?.id === id) return papers;
    const base = stock(id);
    const spine = canvas(134, H, 2);
    spine.drawImage(base, 0, 0, width, H);
    for (const x of [3, 10, 124, 131]) {
      rule(spine, x, 0, x, H, '#17171570', 1);
      rule(spine, x + 2, 0, x + 2, H, '#ffffff66', 1);
    }
    papers = { id, color: stocks[id][1], spine: spine.canvas };
    for (const side of ['front', 'back', 'left', 'right']) papers[side] = coverSheet(base, side);
    return papers;
  }
  function freshBack(stock) {
    return { id: Art.uid(), stock, reverse: true, paper: 'cover', items: [] };
  }
  function paper(g, id, reverse = false) {
    const s = art(id);
    g.save();
    if (reverse) {
      g.translate(width, 0);
      g.scale(-1, 1);
    }
    g.drawImage(reverse ? s.left : s.right, 0, 0, width, H);
    g.shadowColor = '#0006';
    g.shadowBlur = 7;
    g.shadowOffsetX = reverse ? -2 : 2;
    g.drawImage(reverse ? s.back : s.front, 0, 0, width, H);
    g.restore();
  }
  // The exposed index travels with the back board until moved off its tab.
  function sheets(cover) {
    const s = art(cover.stock),
      g = canvas(width, H, 2),
      items = [];
    g.drawImage(s.right, 0, 0, width, H);
    for (const it of cover.items) {
      if (
        it.kind === 'fileTab' &&
        it.x + it.w / 2 >= W &&
        it.y + it.h / 2 < 460 &&
        it.y + it.h / 2 > 0 &&
        it.x + it.w / 2 <= width &&
        it.w <= 420 &&
        it.h < 69 &&
        Math.abs(Math.cos((it.r * pi) / 180)) < 0.02 &&
        it.y + it.h / 2 - it.w / 2 >= 0 &&
        it.y + it.h / 2 + it.w / 2 <= 440 &&
        it.x + it.w / 2 - it.h / 2 >= W &&
        it.x + it.w / 2 + it.h / 2 <= width
      )
        Art.draw(g, it);
      else items.push(it);
    }
    return { ...s, right: g.canvas, objects: { ...cover, items } };
  }
  // The editor and the animated fold use the same backing, in page coordinates.
  let lining;
  function spread(cover) {
    const fittings = cover.items.filter((it) => it.kind === 'fileClip' || it.kind === 'fileTab');
    const key = JSON.stringify([cover.stock, fittings]);
    if (lining?.key === key) return lining;
    const s = sheets(cover);
    const clips = fittings.filter((it) => it.kind === 'fileClip');
    const half = Art.W / 2;
    const box = Art.bounds({
      items: clips.map((it) => ({
        ...it,
        x: half - it.x - it.w,
        y: it.y - insetY,
        r: -it.r,
      })),
    });
    box.l = Math.max(overhang, box.l);
    box.r = Math.max(overhang, box.r);
    box.t = Math.max(insetY, box.t);
    box.b = Math.max(insetY, box.b);
    box.w = Art.W + box.l + box.r;
    box.h = Art.H + box.t + box.b;
    const [w, h] = Art.dimensions(box, 1.75);
    const g = canvas(w, h);
    g.scale(w / box.w, h / box.h);
    g.translate(box.l + half, box.t - insetY);
    g.drawImage(s.right, 0, 0, width, H);
    g.scale(-1, 1);
    g.drawImage(s.left, 0, 0, width, H);
    for (const it of clips) Art.draw(g, it);
    lining = { key, canvas: g.canvas, box };
    return lining;
  }
  function board(group, sign, sheets, z, t, solid, surface) {
    const shape = new T.Shape();
    trace(shape, sign > 0);
    const panel = new T.Group();
    panel.position.set(0, H / 2, z - t);
    panel.scale.set(sign, -1, 1);
    group.add(panel);
    solid(
      panel,
      new T.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: 10 }),
      surface(null, { color: sheets.color }),
    );
    const span = width;
    for (const outer of [true, false]) {
      const img = sign < 0 ? (outer ? sheets.front : sheets.left) : outer ? sheets.back : sheets.right;
      const face = new T.ShapeGeometry(shape, 10);
      const { position, uv } = face.attributes;
      for (let i = 0; i < position.count; i++)
        uv.setXY(i, position.getX(i) / span, 1 - position.getY(i) / H);
      solid(panel, face, surface(img, { side: T.DoubleSide }), 0, 0, outer ? -0.28 : t + 0.28);
    }
  }
  function clasp(parent, z, t, solid, surface, it) {
    const group = new T.Group(),
      [, , w, h] = parts[it.kind];
    group.position.set(-it.x - it.w / 2, H / 2 - it.y - it.h / 2, 0);
    group.rotation.z = (it.r * pi) / 180;
    group.scale.set(it.w / w, it.h / h, 1);
    parent.add(group);
    const steel = (color, metalness = 0.42) =>
      surface(null, { color, metalness, roughness: 0.28, side: T.DoubleSide });
    if (it.kind === 'fileClip') {
      const lip = steel(0xeae6dd),
        rim = steel(0x77746d),
        dark = steel(0x3b3630);
      const finish = canvas(128, 128, 2);
      const grad = finish.createLinearGradient(0, 0, 38, 128);
      for (const [at, col] of [
        [0, '#484844'],
        [0.15, '#f9f6e6'],
        [0.33, '#817e7a'],
        [0.56, '#484746'],
        [0.72, '#dbd7cf'],
        [0.84, '#fff'],
        [1, '#4f4842'],
      ])
        grad.addColorStop(at, col);
      finish.fillStyle = grad;
      finish.fillRect(0, 0, 128, 128);
      for (let y = 0; y < 128; y += 0.5) {
        finish.fillStyle = 'rgba(50,43,32,' + (0.08 + Math.sin(y * 73.71) * 0.077) + ')';
        finish.fillRect(0, y, 128, 0.5);
      }
      const silver = surface(finish.canvas, { metalness: 0.19, roughness: 0.27, side: T.DoubleSide });
      const body = new T.Shape();
      body.moveTo(-62, -36);
      body.lineTo(-62, -19);
      body.quadraticCurveTo(-62, -9, -50, -9);
      body.lineTo(-28, -9);
      body.quadraticCurveTo(-7, -9, -18, 29);
      body.absarc(0, 50, 27, -pi * 0.73, -pi * 2.27, true);
      body.quadraticCurveTo(7, -9, 28, -9);
      body.lineTo(50, -9);
      body.quadraticCurveTo(62, -9, 62, -19);
      body.lineTo(62, -36);
      body.closePath();
      const hole = new T.Shape();
      hole.absarc(0, 50, 11, 0, pi * 2, false);
      body.holes.push(hole);
      const channel = (g, r, l, y, z, mat) => {
        const cylinder = solid(g, new T.CylinderGeometry(r, r, l, 24), mat, 0, y, z);
        cylinder.rotation.z = pi / 2;
      };
      const clip = new T.Group();
      clip.position.set(0, -18, z - t / 2);
      group.add(clip);
      for (const d of [-1, 1]) {
        const part = new T.Group();
        part.position.z = d * (t / 2 + 8);
        part.rotation.x = d * 0.14;
        clip.add(part);
        const geo = new T.ExtrudeGeometry(body, {
          depth: 2.5,
          bevelThickness: 1.3,
          bevelSize: 1.3,
          bevelSegments: 3,
          curveSegments: 24,
        });
        const { position, uv } = geo.attributes;
        for (let i = 0; i < position.count; i++)
          uv.setXY(i, (position.getX(i) + 64) / 128, (position.getY(i) + 42) / 128);
        solid(part, geo, silver, 0, 0, -1.25);
        solid(part, new T.TorusGeometry(12.3, 1.9, 10, 48), lip, 0, 50, d * 1.6);
        solid(part, new T.TorusGeometry(26, 1.2, 8, 64), rim, 0, 50, d * 1.5);
        channel(part, 8.8, 126, -28, d * 7, lip);
        channel(part, 2.8, 120, -39, d * 4, rim);
        channel(part, 1.2, 119, -39, d * 6, lip);
      }
      channel(clip, 6.6, 60, 9, 0, dark);
      for (let i = -4; i <= 4; i++)
        solid(clip, new T.TorusGeometry(7.9, 1.4, 8, 24), lip, i * 3.4, 9, 0).rotation.y = pi / 2;
      return;
    }
    const a = -t - 2.9,
      b = 2.9;
    const line = [
      [24, 27, a],
      [24, 80, a],
      [21, 90, a],
      [12, 94, a],
      [3, 90, a],
      [0, 80, a],
      [0, 0, a],
      [0, -4, -t / 2],
      [0, 0, b],
      [0, 62, b],
      [4, 74, b],
      [15, 79, b],
      [27, 74, b],
      [31, 62, b],
      [31, 13, b],
    ];
    const curve = new T.CatmullRomCurve3(line.map(([x, y, d]) => new T.Vector3(-x, y, d)));
    solid(group, new T.TubeGeometry(curve, 100, 2.55, 10, false), steel(0xad1712, 0.2), 12, -47, z);
  }
  return {
    art,
    board,
    clasp,
    width,
    bodyWidth: W,
    overhang,
    insetY,
    spread,
    height: H,
    paper,
    sheets,
    parts,
    drawPiece,
    piece,
    fresh,
    freshBack,
    sample,
    stocks,
    tile,
  };
})();
