// All dimensions use paper coordinates, independent of zoom, DPI and screen size.
const Art = (() => {
  const defaultTitle = '电子手帐';
  const W = 1400,
    H = 920,
    pi = Math.PI,
    rad = pi / 180;
  const fonts = {
    title: '"Songti SC","STSong","Noto Serif CJK SC",SimSun,serif',
    pen: '"Field Hand","Kaiti SC",STKaiti,KaiTi,"Songti SC",serif',
    serif: '"Field Serif","Songti SC",STSong,serif',
    sans: '"PingFang SC","Microsoft YaHei",sans-serif',
    mono: '"Courier New",monospace',
  };
  // The same IDs drive the material shelf, layers, and restored journal pages.
  const pastels = {
    'scissors-cut': '剪刀',
    'brush-paint': '画笔',
    'palette-brand': '调色盘',
    'pen-craft': '钢笔尖',
    'book-editorial': '摊开的手帐',
    'calendar-date': '日历',
    'camera-visual': '相机',
    'frame-canvas': '照片框',
    'mail-contact': '信封',
    'ticket-event': '票根',
    'flower-bloom': '小花',
    'leaf-organic': '叶片',
    'butterfly-change': '蝴蝶',
    'heart-vitality': '爱心',
    'spark-magic': '星光',
  };
  const pastelKeys = Object.keys(pastels).map((id) => 'pastel-' + id);
  // IDs match the individual transparent prints in the white-paper collection.
  const featured = [
    { key: 'pick-11', name: '远洋船票', width: 295 },
    { key: 'pick-12', name: '图书馆借阅卡', width: 245 },
    { key: 'pick-13', name: '码头行李牌', width: 145 },
    { key: 'pick-14', name: '船具店收据', width: 190 },
    { key: 'pick-15', name: '黑色长尾夹', width: 128 },
    { key: 'pick-16', name: '银色票夹', width: 136 },
    { key: 'pick-17', name: '直放回形针', width: 55 },
    { key: 'pick-18', name: '斜放回形针', width: 145 },
    { key: 'pick-19', name: '银色别针', width: 134 },
    { key: 'pick-20', name: '银色鸡眼扣', width: 65 },
    { key: 'pick-21', name: '白色档案夹', width: 490 },
    { key: 'pick-22', name: '馆藏索引卡', width: 300 },
    { key: 'pick-23', name: '绕线档案袋', width: 235 },
    { key: 'pick-24', name: '田野记录标签', width: 234 },
    { key: 'pick-25', name: '银色抽屉拉手', width: 238 },
    { key: 'pick-26', name: '磨砂文件套', width: 275 },
    { key: 'pick-36', name: '工程方格纸', width: 467 },
    { key: 'pick-27', name: '夜场演出票', width: 280 },
    { key: 'pick-28', name: '爵士乐票根', width: 137 },
    { key: 'pick-29', name: '周六现场票', width: 275 },
    { key: 'pick-30', name: '复古驾照样卡', width: 245 },
    { key: 'pick-31', name: '仙人掌火柴本', width: 139 },
    { key: 'pick-32', name: '旅行箱吊牌', width: 150 },
    { key: 'pick-33', name: '汽车旅馆钥匙牌', width: 108 },
    { key: 'pick-34', name: '咖啡店收据', width: 190 },
    { key: 'pick-35', name: '加油站收据', width: 240 },
    { key: 'pick-37', name: '山谷悬索桥蓝图', width: 500 },
    { key: 'pick-38', name: '珊瑚群岛地图', width: 370 },
    { key: 'pick-39', name: '无人岛勘测图', width: 370 },
    { key: 'pick-40', name: '飞碟事件剪报', width: 370 },
    { key: 'pick-41', name: '目击报告', width: 370 },
    { key: 'pick-42', name: '35毫米胶卷', width: 155 },
    { key: 'pick-43', name: '海岸胶片条', width: 470 },
    { key: 'pick-44', name: '雪山幻灯片', width: 285 },
    { key: 'pick-45', name: '拍立得空相框', width: 330 },
  ];
  const assets = {
    ...Object.fromEntries(featured.map(({ key }) => [key, 'picks/' + key.slice(5) + '.webp'])),
    ...Object.fromEntries(Object.keys(pastels).map((id) => ['pastel-' + id, 'pastel/' + id + '.svg'])),
    forest: 'forest.webp',
    daisy: 'daisy.webp',
    fern: 'fern.webp',
    stamp: 'stamp.webp',
    clip: 'clip.webp',
    flower: 'erica.webp',
    sea: 'algae.webp',
    moon: 'moon.webp',
    moons: 'moons.webp',
    paper: 'paper-ivory.webp',
    cloth: 'linen-olive.webp',
  };
  const images = {},
    colors = ['#353f32', '#8c4837', '#2b4b69', '#92723a', '#6e7058', '#fffef5'];
  const names = {
    fileLabel: '档案标签',
    fileSeal: '红色标记',
    fileTab: '索引签',
    fileClip: '银色票夹',
    fileWire: '红色回形针',
    ...Object.fromEntries(featured.map(({ key, name }) => [key, name])),
    ...Object.fromEntries(Object.entries(pastels).map(([id, name]) => ['pastel-' + id, name])),
    forest: '林间照片',
    daisy: '雏菊标本',
    fern: '蕨叶',
    stamp: '山间邮票',
    clip: '长尾夹',
    flower: '石南花',
    sea: '海藻蓝晒',
    moon: '月球',
    moons: '月相',
    ticket: '入场券',
    label: '采集标签',
    post: '邮戳',
    sun: '晴天',
    swatch: '色样',
    pin: '回形针',
    tape: '和纸胶带',
    text: '文字',
    note: '便笺',
    photo: '照片',
    line: '笔迹',
    stroke: '笔触',
    date: '日期章',
    paperclip: '回形针',
  };
  const uid = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 11);
  const tapeColors = ['#929966', '#ddbd86', '#9ba9b3', '#c58a73', '#b5a4b6', '#858b70'];
  const noteColors = ['#f8e6af', '#e2e5cc', '#f1cfc2', '#f6f0db', '#d8e5e9'];
  const item = (kind, x, y, w, h, r = 0, props = {}) => ({ id: uid(), kind, x, y, w, h, r, ...props });
  function picture(key, x, y, w, r = 0, frame = 'none') {
    const im = images[key];
    return item('photo', x, y, w, Prints.height(frame, w, im.height / im.width), r, { key, frame });
  }
  function lettering(text, x, y, w, size, font = 'pen', r = 0, color = colors[0], align = 'left') {
    return item('text', x, y, w, size * 1.45 * text.split('\n').length, r, {
      text,
      size,
      font,
      color,
      align,
    });
  }
  function seed() {
    return {
      version: 1,
      title: defaultTitle,
      index: 0,
      media: {},
      pages: [
        {
          id: uid(),
          paper: 'plain',
          items: [
            lettering('06 / 08    SAT.', 99, 62, 260, 21, 'mono', 0, '#686d53'),
            item('sun', 310, 54, 45, 45, 0),
            item('stroke', 94, 176, 249, 18, -2, { color: '#bac18b' }),
            lettering('林间拾光', 87, 92, 417, 65, 'title', -1, '#283d32'),
            lettering('a walk in the woods', 363, 143, 283, 29, 'pen', -5, '#72694e'),
            picture('forest', 92, 252, 508, -4, 'instant'),
            picture('clip', -86, 388, 164, -4),
            item('tape', 227, 227, 212, 55, -10, { variant: 0 }),
            lettering('June light,  10:26 am', 174, 610, 312, 31, 'pen', -4, '#4a5145', 'center'),
            picture('fern', 490, 470, 119, 11),
            item('tape', 490, 654, 111, 34, 15, { variant: 1 }),
            lettering(
              '走进林子，脚步也慢了下来。\n把漏过树叶的光，夹进这一页。',
              99,
              722,
              506,
              29,
              'pen',
              -1,
              '#39483d',
            ),
            item('label', 773, 79, 245, 112, -4),
            picture('stamp', 1164, 65, 137, 8),
            item('post', 1048, 80, 213, 120, -8),
            picture('daisy', 868, 211, 387, 12),
            item('tape', 916, 712, 208, 48, -14, { variant: 1 }),
            lettering('Oxeye daisy', 1110, 757, 235, 38, 'pen', -6, '#494e3e'),
            lettering('Leucanthemum vulgare', 1107, 812, 235, 19, 'serif', -5, '#685f4d'),
            item('note', 757, 490, 267, 175, -7, {
              text: '小径拐弯处，\n捡到白色的夏天。',
              font: 'pen',
              size: 23,
              color: '#455247',
              bg: 0,
            }),
            item('tape', 817, 473, 115, 32, 3, { variant: 2 }),
          ],
        },
        { id: uid(), paper: 'plain', items: [] },
      ],
    };
  }
  function shadow(c, y = 4, blur = 8, ink = 'rgba(55,41,18,.25)') {
    const s = c.getTransform().a || 1;
    c.shadowColor = ink;
    c.shadowBlur = Math.abs(blur * s);
    c.shadowOffsetY = y * Math.abs(s);
    c.shadowOffsetX = 0.8;
  }
  function flat(c) {
    c.shadowColor = 'transparent';
    c.shadowBlur = 0;
    c.shadowOffsetX = c.shadowOffsetY = 0;
  }
  function line(c, x, y, X, Y, color, width = 1) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.stroke();
  }
  function grad(c, w, stops) {
    const g = c.createLinearGradient(0, 0, w, 0);
    for (const [p, col] of stops) g.addColorStop(p, col);
    return g;
  }
  function paper(c, type = 'plain', bright = false) {
    c.save();
    c.fillStyle = '#faf7eb';
    c.fillRect(0, 0, W, H);
    c.globalAlpha = 0.49;
    c.fillStyle = c.createPattern(images.paper, 'repeat');
    c.fillRect(0, 0, W, H);
    c.globalAlpha = 1;
    if (type === 'grid') {
      for (let j = 0; j < W; j += 34) line(c, j + 20, 0, j + 20, H, '#7a897632');
      for (let j = 0; j < H; j += 34) line(c, 0, j + 18, W, j + 18, '#7a897632');
    } else if (type === 'rule') {
      for (let j = 86; j < H - 55; j += 47) line(c, 43, j, W - 43, j, '#73887750');
    } else if (type === 'dot') {
      c.fillStyle = '#6f7b6352';
      for (let y = 26; y < H; y += 28) for (let x = 14; x < W; x += 28) c.fillRect(x, y, 1.9, 1.9);
    }
    c.fillStyle = grad(c, W, [
      [0, '#51361515'],
      [0.009, '#fffef80e'],
      [0.12, '#ffffff29'],
      [0.34, '#ffffff05'],
      [0.5, '#97744817'],
      [0.66, '#fff7e911'],
      [0.85, '#ffffff1f'],
      [0.99, '#786a4520'],
      [1, '#4d381d2e'],
    ]);
    c.fillRect(0, 0, W, H);
    if (bright) {
      c.fillStyle = '#ffffff36';
      c.fillRect(0, 0, W, H);
    }
    c.restore();
  }
  function seam(c) {
    c.save();
    c.translate(585, 0);
    c.fillStyle = grad(c, 230, [
      [0, '#fffdf400'],
      [0.12, '#ffffff25'],
      [0.26, '#cab89802'],
      [0.41, '#6c523316'],
      [0.48, '#38281935'],
      [0.497, '#2317056a'],
      [0.501, '#49371d23'],
      [0.51, '#251a0925'],
      [0.55, '#31210017'],
      [0.72, '#faefe614'],
      [0.88, '#fffdfb35'],
      [1, '#fffdf200'],
    ]);
    c.fillRect(0, 0, 230, H);
    c.restore();
  }
  function drawText(
    c,
    t,
    x,
    y,
    size,
    font = 'serif',
    ink = '#3b4038',
    align = 'left',
    weight = 400,
    max = 1800,
  ) {
    c.font = weight + ' ' + size + 'px ' + fonts[font];
    c.fillStyle = ink;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(t, x, y, max);
  }
  function wash(c, w, h, alpha = 0.25) {
    c.save();
    c.globalAlpha *= alpha;
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = c.createPattern(images.paper, 'repeat');
    c.fillRect(0, 0, w, h);
    c.restore();
  }
  function strip(c, w, h, a) {
    c.save();
    c.beginPath();
    c.moveTo(0, 0);
    for (let k = 1; k <= 19; k++)
      c.lineTo((w * k) / 19, (Math.sin(k * 7.7) + Math.cos(k * 2)) * h * 0.016);
    for (let k = 1; k <= 22; k++) c.lineTo(w - (1 + Math.sin(k * 8.7)) * h * 0.056, (h * k) / 22);
    for (let k = 19; k >= 0; k--) c.lineTo((w * k) / 19, h - Math.cos(k * 8) * h * 0.013);
    for (let k = 22; k >= 0; k--) c.lineTo((1 + Math.cos(k * 9.6)) * h * 0.048, (h * k) / 22);
    c.closePath();
    c.clip();
    c.globalAlpha = 0.75;
    c.fillStyle = tapeColors[a];
    c.fillRect(0, 0, w, h);
    c.globalAlpha = 0.42;
    c.fillStyle = '#fffbeb';
    if (a === 0 || a === 3) {
      for (let x = 0; x < w; x += h * 0.36) c.fillRect(x, 0, h * 0.16, h);
      for (let y = 0; y < h; y += h * 0.36) c.fillRect(0, y, w, h * 0.16);
    } else if (a === 2 || a === 4) {
      for (let x = 0; x < w; x += h * 0.44)
        for (let y = 0; y < 2; y++) {
          c.beginPath();
          c.arc(x + y * h * 0.22, h * (0.25 + y * 0.5), h * 0.055, 0, pi * 2);
          c.fill();
        }
    } else if (a === 5) {
      for (let x = -h; x < w; x += h * 0.34) line(c, x, 0, x + h * 0.65, h, '#fffcea', h * 0.12);
    }
    c.globalAlpha = 0.65;
    wash(c, w, h, 0.9);
    c.restore();
  }
  function rows(ctx, it) {
    const lines = [];
    ctx.font = it.size + 'px ' + fonts[it.font];
    const span = it.kind === 'note' ? it.w * 0.85 : it.w;
    for (const s of it.text.split('\n')) {
      let r = '';
      for (const ch of s) {
        if (r && ctx.measureText(r + ch).width > span + 0.5) {
          lines.push(r);
          r = '';
        }
        r += ch;
      }
      lines.push(r);
    }
    return lines;
  }
  function sizeToText(c, it) {
    const note = it.kind === 'note',
      needed = it.size * 1.45 * rows(c, it).length + (note ? it.w * 0.16 : 0);
    it.h = note ? Math.max(it.w * 0.61, needed) : needed;
  }
  function print(c, it) {
    const { w, h, size, font, color } = it,
      n = it.kind === 'note';
    if (n) {
      shadow(c, 7, 11);
      c.fillStyle = noteColors[it.bg];
      c.fillRect(0, 0, w, h);
      flat(c);
      wash(c, w, h, 0.55);
      c.fillStyle = '#a3824412';
      c.fillRect(0, 0, w, h * 0.14);
      for (let y = w * 0.08 + size * 1.38; y < h - w * 0.06; y += size * 1.45)
        line(c, w * 0.055, y, w * 0.945, y, '#8a7e563e');
      c.fillStyle = '#fffff355';
      c.beginPath();
      c.moveTo(w, h);
      c.lineTo(w - w * 0.094, h);
      c.lineTo(w, h - w * 0.076);
      c.fill();
    }
    const a = it.align || 'left',
      pad = n ? w * 0.075 : 0;
    const lines = rows(c, it);
    for (let k = 0; k < lines.length; k++)
      drawText(
        c,
        lines[k],
        a === 'center' ? w / 2 : pad,
        (n ? w * 0.08 : 0) + size * (0.73 + 1.45 * k),
        size,
        font,
        color,
        a,
        font === 'title' ? 600 : 400,
        w - pad * 2,
      );
  }
  function drawPhoto(c, it) {
    const img = images[it.key];
    if (!img) return;
    const print = Prints.plate(img, it.style, it.strength, it.mini, it.patternSize);
    Prints.mount(c, it, print, shadow, flat, wash);
  }
  const sizes = {
    label: [245, 112],
    ticket: [300, 127],
    post: [233, 131],
    sun: [63, 63],
    swatch: [200, 60],
    date: [224, 60],
    pin: [56, 150],
  };
  function printObject(c, it) {
    const { kind, w, h } = it;
    const [a, b] = sizes[kind];
    c.scale(w / a, h / b);
    if (kind === 'label') {
      shadow(c, 4, 6);
      c.fillStyle = '#e3d4af';
      c.fillRect(0, 0, a, b);
      flat(c);
      wash(c, a, b, 0.54);
      c.strokeStyle = '#756742';
      c.lineWidth = 1.2;
      c.strokeRect(6, 6, 233, 100);
      drawText(c, 'HERBARIUM', 16, 30, 25, 'serif', '#45472c', 'left', 600);
      drawText(c, 'Nº 08', 223, 30, 17, 'mono', '#8a4e31', 'right');
      line(c, 15, 47, 230, 47, '#756742');
      line(c, 16, 84, 229, 84, '#75674299');
      drawText(c, 'Field collection', 20, 73, 24, 'pen', '#5e5f3b');
    } else if (kind === 'ticket') {
      shadow(c);
      c.fillStyle = '#d7a177';
      c.fillRect(0, 0, a, b);
      flat(c);
      wash(c, a, b, 0.65);
      c.strokeStyle = '#704026';
      c.strokeRect(7, 7, a - 14, b - 14);
      drawText(c, 'BOTANIC GARDEN', 22, 36, 21, 'serif', '#4f3924', 'left', 600);
      line(c, 22, 54, 218, 54, '#704026');
      drawText(c, 'ADMIT   ONE', 22, 85, 27, 'mono', '#4f3924');
      c.setLineDash([4, 4]);
      line(c, 235, 0, 235, b, '#704026', 2);
      c.translate(263, 106);
      c.rotate(-pi / 2);
      drawText(c, '031583', 0, 0, 23, 'mono', '#673f2e');
    } else if (kind === 'post') {
      const ink = '#5c563ffd';
      c.globalAlpha = 0.76;
      c.strokeStyle = ink;
      c.lineWidth = 2;
      c.translate(65, 66);
      for (const radius of [60, 54, 38]) {
        c.beginPath();
        c.arc(0, 0, radius, 0, 2 * pi);
        c.stroke();
      }
      for (const i of [-1, 1]) line(c, -39, i * 14, 39, i * 14, ink, 1.5);
      drawText(c, '08 JUN', 0, 1, 17, 'mono', ink, 'center');
      drawText(c, '✧', 0, -26, 20, 'serif', ink, 'center');
      drawText(c, '24', 0, 26, 14, 'mono', ink, 'center');
      const ring = (s, sign) => {
        [...s].forEach((ch, i) => {
          c.save();
          c.rotate(sign * (i - (s.length - 1) / 2) * 0.229);
          drawText(c, ch, 0, -sign * 46, 12, 'mono', ink, 'center');
          c.restore();
        });
      };
      ring('FIELD NOTES', 1);
      ring('FOREST', -1);
      for (let i = -2; i <= 2; i++) {
        const y = i * 12;
        c.beginPath();
        c.moveTo(66, y);
        c.bezierCurveTo(102, y + 18, 125, y - 18, 166, y);
        c.stroke();
      }
    } else if (kind === 'sun') {
      c.strokeStyle = '#aa782d';
      c.lineWidth = 2.4;
      c.lineCap = 'round';
      c.translate(31, 31);
      c.beginPath();
      c.arc(0, 0, 14.5, 0, pi * 2);
      c.stroke();
      for (let k = 0; k < 12; k++) {
        c.rotate(pi / 6);
        line(c, 0, 21, 0, 27 + 2 * Math.sin(k), '#ad7b34', 2.6);
      }
    } else if (kind === 'swatch') {
      ['#a6ae7b', '#576144', '#dcc790', '#ca825f'].forEach((co, i) => {
        c.fillStyle = co;
        c.beginPath();
        c.arc(25 + 50 * i, 30, 21, 0, pi * 2);
        c.fill();
      });
    } else if (kind === 'date') {
      c.strokeStyle = '#a04f3b';
      c.lineWidth = 2.5;
      c.strokeRect(1, 1, a - 2, b - 2);
      drawText(c, it.date, 112, 31, 30, 'mono', '#a24a38', 'center', 600);
    } else if (kind === 'pin') {
      shadow(c, 3, 3);
      c.lineWidth = 6;
      c.strokeStyle = grad(c, a, [
        [0, '#725838'],
        [0.34, '#ead39c'],
        [0.56, '#bc9451'],
        [1, '#6b4f23'],
      ]);
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(5, 53);
      c.lineTo(5, 125);
      c.bezierCurveTo(5, 153, 51, 153, 51, 125);
      c.lineTo(51, 22);
      c.bezierCurveTo(51, -3, 14, -3, 14, 22);
      c.lineTo(14, 101);
      c.bezierCurveTo(14, 121, 40, 121, 40, 101);
      c.lineTo(40, 45);
      c.stroke();
    }
  }
  function draw(c, it) {
    const { kind, x, y, w, h, r } = it;
    c.save();
    c.translate(x + w / 2, y + h / 2);
    c.rotate(r * rad);
    c.translate(-w / 2, -h / 2);
    if (Object.hasOwn(Folder.parts, kind)) Folder.drawPiece(c, it);
    else if (kind === 'photo') drawPhoto(c, it);
    else if (kind === 'text' || kind === 'note') print(c, it);
    else if (kind === 'tape') strip(c, w, h, it.variant);
    else if (kind === 'stroke') {
      c.fillStyle = it.color;
      c.globalAlpha = 0.7;
      c.beginPath();
      c.moveTo(0, h * 0.2);
      c.bezierCurveTo(w * 0.2, -h * 0.35, w * 0.7, h * 0.12, w, h * 0.2);
      c.lineTo(w * 0.99, h);
      c.quadraticCurveTo(w * 0.3, h * 0.6, 0, h * 0.92);
      c.fill();
    } else if (kind === 'line') {
      c.lineCap = c.lineJoin = 'round';
      c.lineWidth = it.weight;
      c.strokeStyle = it.color;
      c.beginPath();
      const p = it.points;
      c.moveTo(p[0] * w, p[1] * h);
      for (let i = 2; i < p.length; i += 2) c.lineTo(p[i] * w, p[i + 1] * h);
      c.stroke();
    } else if (sizes[kind]) printObject(c, it);
    c.restore();
  }
  // Paper coordinates do not change when the artwork extends onto the desk.
  function bounds(page, quantum = 1) {
    const { width: pw, height: ph } = page.paper === 'cover' ? Folder : { width: W, height: H };
    let left = 0,
      top = 0,
      right = pw,
      bottom = ph;
    for (const it of page.items) {
      const angle = it.r * rad,
        cs = Math.abs(Math.cos(angle)),
        sn = Math.abs(Math.sin(angle));
      const cx = it.x + it.w / 2,
        cy = it.y + it.h / 2;
      const rx = (it.w * cs + it.h * sn) / 2,
        ry = (it.w * sn + it.h * cs) / 2;
      const margin = Math.ceil(24 + Math.max(0, Math.max(it.w, it.h) - 480) * 0.04);
      if (cx - rx < -0.001) left = Math.min(left, cx - rx - margin);
      if (cy - ry < -0.001) top = Math.min(top, cy - ry - margin);
      if (cx + rx > pw + 0.001) right = Math.max(right, cx + rx + margin);
      if (cy + ry > ph + 0.001) bottom = Math.max(bottom, cy + ry + margin);
    }
    const up = (n) => Math.ceil(n / quantum) * quantum;
    const l = up(-left),
      r = up(right - pw),
      t = up(-top),
      b = up(bottom - ph);
    return { l, r, t, b, w: pw + l + r, h: ph + t + b };
  }
  function dimensions(b, quality = 2) {
    // Cap backing stores on mobile while retaining the entire composition.
    const s = Math.min(quality, 4096 / Math.max(b.w, b.h), Math.sqrt(14500000 / b.w / b.h));
    return [Math.max(1, Math.floor(b.w * s)), Math.max(1, Math.floor(b.h * s))];
  }
  function render(c, page, omit = null, extent = bounds(page), onlyObjects = false, inserts = false) {
    c.save();
    c.resetTransform();
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    const sx = c.canvas.width / extent.w,
      sy = c.canvas.height / extent.h;
    const fit = Math.min(sx, sy);
    const ax = onlyObjects ? sx : fit,
      ay = onlyObjects ? sy : fit;
    c.setTransform(
      ax,
      0,
      0,
      ay,
      (c.canvas.width - extent.w * ax) / 2 + extent.l * ax,
      (c.canvas.height - extent.h * ay) / 2 + extent.t * ay,
    );
    // On the desk, inserts sit on a separate canvas below the page tabs. Turn,
    // 3D and PNG surfaces composite the same layers around opaque paper here.
    if (inserts || !onlyObjects) {
      for (const it of page.items) if (it.under && it.id !== omit) draw(c, it);
    }
    if (!onlyObjects) {
      if (page.paper === 'cover') Folder.paper(c, page.stock, page.reverse);
      else paper(c, page.paper, page.bright);
    }
    if (!inserts) {
      for (const it of page.items) if (!it.under && it.id !== omit) draw(c, it);
      if (page.paper !== 'cover') seam(c);
    }
    c.restore();
  }
  function surface(page, quality = 2) {
    const box = bounds(page);
    const c = document.createElement('canvas');
    [c.width, c.height] = dimensions(box, quality);
    render(c.getContext('2d'), page, null, box);
    return { canvas: c, box };
  }
  function relative(it, x, y) {
    const dx = x - it.x - it.w / 2,
      dy = y - it.y - it.h / 2,
      cos = Math.cos(-it.r * rad),
      sin = Math.sin(-it.r * rad);
    return { x: dx * cos - dy * sin + it.w / 2, y: dx * sin + dy * cos + it.h / 2 };
  }
  return {
    defaultTitle,
    seed,
    draw,
    render,
    bounds,
    dimensions,
    surface,
    paper,
    relative,
    picture,
    item,
    lettering,
    sizeToText,
    W,
    H,
    uid,
    fonts,
    sizes,
    names,
    assets,
    pastelKeys,
    printWidths: Object.fromEntries(featured.map(({ key, width }) => [key, width])),
    images,
    colors,
    tapeColors,
    noteColors,
  };
})();
