// All treatments are rendered from the decoded original. The journal only stores
// the frame, process, texture size and strength, so changing them never flattens the photo.
const Prints = (() => {
  'use strict';
  // Side, top, and lower margins expressed as fractions of the outer width.
  const frames = {
    none: ['无框', 0, 0, 0],
    plain: ['白边', 0.03, 0.03, 0.03],
    instant: ['拍立得', 0.04, 0.04, 0.156],
    film: ['胶片', 0.033, 0.085, 0.085],
    stamp: ['邮票', 0.068, 0.068, 0.068],
    torn: ['撕纸', 0.043, 0.043, 0.043],
    slide: ['幻灯片', 0.088, 0.11, 0.104],
    round: ['圆角', 0.042, 0.042, 0.042],
    noir: ['黑卡', 0.072, 0.072, 0.072],
  };
  const styles = {
    original: '原图',
    halftone: '半调网点',
    silk: '丝网印刷',
    speckle: '斑点',
    pixel: '像素风',
    cmyk: '彩色网点',
    mono: '黑白',
    cyan: '蓝晒',
    // Keep the renderer for existing pages and imported backups.
    pencil: '铅笔素描',
  };
  // Frame, treatment and grain size match the original comparison sheet.
  const presets = [
    { style: 'original', frame: 'plain', patternSize: 1 },
    { style: 'halftone', frame: 'stamp', patternSize: 0 },
    { style: 'silk', frame: 'film', patternSize: 1 },
    { style: 'speckle', frame: 'torn', patternSize: 2 },
    { style: 'pixel', frame: 'round', patternSize: 1 },
    { style: 'cmyk', frame: 'slide', patternSize: 0 },
    { style: 'mono', frame: 'noir', patternSize: 1 },
    { style: 'cyan', frame: 'instant', patternSize: 1 },
  ];
  const patterns = { halftone: '网点', silk: '网点', cmyk: '网点', speckle: '斑点', pixel: '像素' };
  const clamp = (n) => Math.max(0, Math.min(1, n));
  const mix = (a, b, t) => a + (b - a) * t;
  const margins = (id) => (Object.hasOwn(frames, id) ? frames[id] : frames.none);
  function height(id, w, aspect) {
    const [, side, top, foot] = margins(id);
    return w * ((1 - 2 * side) * aspect + top + foot);
  }
  function surface(w, h) {
    return Object.assign(document.createElement('canvas'), {
      width: Math.max(1, Math.round(w)),
      height: Math.max(1, Math.round(h)),
    });
  }
  function random(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  // A rotated, clustered-dot screen. The threshold is the area covered by
  // a growing disc in one cell, with a short antialiasing ramp at its edge.
  function screen(angle, pitch) {
    const a = Math.cos(angle) / pitch,
      b = Math.sin(angle) / pitch;
    return (x, y, ink) => {
      let u = x * a + y * b,
        v = y * a - x * b;
      u -= Math.round(u);
      v -= Math.round(v);
      const d = u * u + v * v;
      const area = d < 0.25 ? d * Math.PI : 1 - 3.434 * (0.5 - d) * (0.5 - d);
      return clamp((ink - area) * Math.min(24, pitch) + 0.5);
    };
  }
  function pixelate(img, w, h, size) {
    const s = [95, 54, 32][size] / Math.max(w, h),
      tile = surface(w * s, h * s);
    const c = tile.getContext('2d', { willReadFrequently: true });
    c.imageSmoothingQuality = 'high';
    c.drawImage(img, 0, 0, tile.width, tile.height);
    const shot = c.getImageData(0, 0, tile.width, tile.height),
      data = shot.data;
    const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let i = 0; i < data.length; i += 4) {
      const x = (i / 4) % tile.width,
        y = Math.floor(i / 4 / tile.width);
      const jitter = (bayer[(y % 4) * 4 + (x % 4)] - 7.5) * 1.15;
      for (let ch = 0; ch < 3; ch++)
        data[i + ch] = Math.round(((data[i + ch] - 118) * 1.16 + 118 + jitter) / 28.33) * 28.33;
    }
    c.putImageData(shot, 0, 0);
    return tile;
  }
  function process(img, style, side, size) {
    const ratio = side / Math.max(img.width, img.height);
    const out = surface(img.width * ratio, img.height * ratio),
      w = out.width,
      h = out.height;
    const ctx = out.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    if (style === 'pixel') {
      const tile = pixelate(img, w, h, size);
      ctx.imageSmoothingEnabled = false;
      ctx.globalCompositeOperation = 'source-atop';
      ctx.drawImage(tile, 0, 0, w, h);
      return out;
    }
    const shot = ctx.getImageData(0, 0, w, h),
      d = shot.data;
    const rand = random(290714),
      pitch = side / (side < 400 ? [46, 31, 21][size] : [118, 72, 43][size]);
    const black = screen(Math.PI / 4, pitch),
      red = screen(Math.PI / 12, pitch),
      blue = screen((5 * Math.PI) / 12, pitch),
      yellow = screen(0, pitch);
    // Local negative for pencil highlights. A downsampled plate supplies the blur.
    let soft;
    if (style === 'pencil') {
      const small = surface(w / Math.max(3, side / 92), h / Math.max(3, side / 92));
      const low = small.getContext('2d');
      low.imageSmoothingQuality = 'high';
      low.drawImage(out, 0, 0, small.width, small.height);
      ctx.drawImage(small, 0, 0, w, h);
      soft = ctx.getImageData(0, 0, w, h).data;
    }
    for (let y = 0, i = 0; y < h; y++) {
      for (let x = 0; x < w; x++, i += 4) {
        if (!d[i + 3]) continue;
        const r = d[i],
          g = d[i + 1],
          b = d[i + 2];
        const l = (0.24 * r + 0.68 * g + 0.08 * b) / 255;
        const noise = rand() + rand() - 1;
        let R, G, B;
        switch (style) {
          case 'halftone': {
            const ink = black(x, y, clamp(0.962 - 0.965 * l + noise * 0.043));
            const v = 250 - 227 * ink + noise * 10;
            R = v;
            G = v;
            B = v - 1;
            break;
          }
          case 'silk': {
            // A vermilion screen and a slightly offset indigo key plate on paper.
            const key = clamp((0.58 - l) * 2.45 + noise * 0.102);
            const orange = clamp((0.96 - l) * 2.1 + (r - b) / 330 + noise * 0.11);
            const A = red(x + side * 0.003, y - side * 0.002, orange * 0.92);
            const K = blue(x, y, key * 0.96);
            R = mix(mix(255, 240, A), 20, K) + noise * 14;
            G = mix(mix(251, 81, A), 43, K) + noise * 12;
            B = mix(mix(242, 46, A), 71, K) + noise * 13;
            break;
          }
          case 'cmyk': {
            const k = (1 - Math.max(r, g, b) / 255) * 0.76;
            const K = black(x, y, k);
            const C = blue(x + 0.12 * pitch, y, clamp(1 - r / (255 * (1 - k))));
            const M = red(x, y + 0.07 * pitch, clamp(1 - g / (255 * (1 - k))));
            const Y = yellow(x, y, clamp(1 - b / (255 * (1 - k))));
            R = 251 * (1 - 0.86 * C) * (1 - 0.82 * K) + noise * 10;
            G = 251 * (1 - 0.83 * M) * (1 - 0.13 * C) * (1 - 0.82 * K) + noise * 10;
            B = 249 * (1 - 0.86 * Y) * (1 - 0.12 * M) * (1 - 0.82 * K) + noise * 10;
            break;
          }
          case 'speckle': {
            const grain = noise * 61 + (rand() > 0.966 ? (rand() - 0.5) * 171 : 0);
            R = r * 0.93 + 14 + grain;
            G = g * 0.93 + 14 + grain;
            B = b * 0.93 + 14 + grain;
            break;
          }
          case 'mono': {
            R = G = B = 10 + 239 * clamp((l - 0.46) * 1.18 + 0.49) + noise * 12;
            break;
          }
          case 'cyan': {
            const t = clamp((l - 0.05) * 1.11 + noise * 0.051);
            R = 12 + 237 * t * t;
            G = 38 + 213 * t ** 1.3;
            B = 84 + 170 * t ** 0.87;
            break;
          }
          case 'pencil': {
            const blur = (0.24 * soft[i] + 0.68 * soft[i + 1] + 0.08 * soft[i + 2]) / 255;
            const hatch = Math.sin(((x + y * 0.73) * 420) / side + noise * 1.15);
            const line = clamp(
              ((blur - l) * 3.3) / (blur + 0.21) + (1 - l) * (0.21 + hatch * 0.076) + noise * 0.077,
            );
            R = G = 251 - line * 232;
            B = 249 - line * 223;
            break;
          }
          default:
            return img;
        }
        d[i] = R;
        d[i + 1] = G;
        d[i + 2] = B;
      }
    }
    ctx.putImageData(shot, 0, 0);
    if (style === 'speckle') {
      ctx.globalCompositeOperation = 'source-atop';
      const factor = [0.55, 1, 1.8][size],
        density = (w * h) / (side * side * factor);
      for (let i = 0; i < 4300 * density; i++) {
        const x = rand() * w,
          y = rand() * h,
          r = ((0.45 + rand() ** 4 * 3.5) * side * factor) / 1000;
        ctx.fillStyle = rand() < 0.52 ? '#181719bd' : '#ffffffd4';
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * (0.5 + rand() * 0.6), rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return out;
  }
  // Cache plates by actual image object, not journal key. Importing a backup
  // with replaced media cannot reuse pixels from the earlier document.
  const cache = [];
  let pixels = 0;
  function plate(img, style, strength = 100, mini = false, size = 1) {
    if (!style || style === 'original' || strength <= 0 || !Object.hasOwn(styles, style)) return img;
    const side = mini ? 216 : 1200;
    if (!Object.hasOwn(patterns, style)) size = 1;
    const index = cache.findIndex(
      (e) =>
        e.img === img &&
        e.style === style &&
        e.side === side &&
        e.strength === strength &&
        e.size === size,
    );
    if (index >= 0) {
      const [entry] = cache.splice(index, 1);
      cache.push(entry);
      return entry.out;
    }
    let out;
    if (strength === 100) out = process(img, style, side, size);
    else {
      const printed = plate(img, style, 100, mini, size);
      out = surface(printed.width, printed.height);
      const c = out.getContext('2d');
      c.globalAlpha = 1 - strength / 100;
      c.drawImage(img, 0, 0, out.width, out.height);
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = strength / 100;
      c.drawImage(printed, 0, 0);
    }
    cache.push({ img, style, strength, side, size, out });
    pixels += out.width * out.height;
    while (pixels > 12000000 || cache.length > 54) {
      const old = cache.shift().out;
      pixels -= old.width * old.height;
    }
    return out;
  }
  // Build the physical edge at drawing resolution for both small thumbnails
  // and exported pages. Torn fibres use a fixed seed so they never shimmer.
  function paperEdge(c, w, h, stamp) {
    const rand = random(1647),
      unit = Math.min(w, h * 1.6);
    c.moveTo(0, 0);
    for (const [x, y, angle, len] of [
      [0, 0, 0, w],
      [w, 0, Math.PI / 2, h],
      [w, h, Math.PI, w],
      [0, h, Math.PI * 1.5, h],
    ]) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      if (stamp) {
        const count = Math.max(2, Math.min(120, Math.round(len / (unit * 0.054))));
        const step = len / count;
        for (let i = 0; i < count; i++) c.arc((i + 0.5) * step, 0, step * 0.31, Math.PI, 0, true);
      } else {
        const count = Math.min(800, Math.ceil((225 * len) / unit));
        let a = 0;
        for (let i = 1; i < count; i++) {
          a = a * 0.89 + rand() - 0.5;
          c.lineTo(
            (i * len) / count,
            unit * Math.min(0.034, Math.max(0, 0.013 + a * 0.009 + (rand() - 0.5) * 0.007)),
          );
        }
      }
      c.lineTo(len, 0);
      c.restore();
    }
    c.closePath();
  }
  function mount(c, it, src, shadow, flat, wash) {
    const { w, h, frame } = it;
    const [, side, top, foot] = margins(frame);
    const x = w * side,
      y = w * top,
      iw = w - 2 * x,
      ih = h - y - w * foot;
    if (!side) {
      if (!it.key.startsWith('pastel-')) shadow(c, 2.9, 3.7, '#49362030');
      c.drawImage(src, 0, 0, w, h);
      flat(c);
      return;
    }
    const film = frame === 'film',
      slide = frame === 'slide',
      round = frame === 'round',
      black = frame === 'noir';
    const unit = Math.min(w, h * 1.6);
    const radius = round ? unit * 0.105 : slide ? unit * 0.035 : 0;
    c.beginPath();
    if (frame === 'torn' || frame === 'stamp') paperEdge(c, w, h, frame === 'stamp');
    else if (radius) c.roundRect(0, 0, w, h, radius);
    else c.rect(0, 0, w, h);
    if (film) {
      for (let i = 0; i < 14; i++) {
        const x = ((i + 0.5) * w) / 14 - w * 0.018;
        for (const y of [w * 0.017, h - w * 0.053]) c.roundRect(x, y, w * 0.036, w * 0.036, w * 0.006);
      }
    }
    shadow(c, 7, 10, '#43331b4d');
    c.fillStyle = film ? '#201f20' : black ? '#28292a' : slide ? '#f7f7f6' : '#fff';
    c.fill('evenodd');
    flat(c);
    c.strokeStyle = film || black ? '#101012bf' : '#413c382d';
    c.lineWidth = Math.min(0.9, w * 0.0022);
    c.stroke();
    c.save();
    c.clip('evenodd');
    if (!film && !black && frame !== 'torn')
      wash(c, w, h, frame === 'plain' || frame === 'instant' ? 0.13 : 0.064);
    if (film) {
      c.fillStyle = '#ffb14e';
      c.font = 'bold ' + w * 0.022 + 'px "Courier New",monospace';
      c.textBaseline = 'middle';
      c.fillText('35  ▸', x, h - w * 0.068);
      c.fillText('400', w * 0.85, h - w * 0.068);
      c.fillText('06', w * 0.48, w * 0.067);
    }
    if (black) {
      c.lineWidth = w * 0.0027;
      c.strokeStyle = '#cfb783';
      c.strokeRect(0.038 * w, 0.038 * w, w * 0.924, h - 0.076 * w);
      c.lineWidth = w * 0.001;
      c.strokeRect(0.046 * w, 0.046 * w, w * 0.908, h - 0.092 * w);
    }
    if (slide) {
      c.fillStyle = '#353431';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = w * 0.077 + 'px "Field Hand",cursive';
      c.fillText('06', w * 0.5, w * 0.061);
      c.font = w * 0.023 + 'px "Courier New",monospace';
      c.fillStyle = '#716e6b';
      c.fillText('3 5   M M     /     C O L O R', w * 0.5, h - w * 0.052);
      c.beginPath();
      c.roundRect(0.01 * w, 0.01 * w, w * 0.98, h - 0.02 * w, 0.029 * unit);
      c.strokeStyle = '#fffffffd';
      c.lineWidth = w * 0.0045;
      c.stroke();
    }
    c.restore();
    c.save();
    c.beginPath();
    if (round || slide) c.roundRect(x, y, iw, ih, (round ? 0.069 : 0.021) * unit);
    else c.rect(x, y, iw, ih);
    c.clip();
    c.drawImage(src, x, y, iw, ih);
    if (slide || frame === 'stamp' || black) {
      c.strokeStyle = slide ? '#231c1a55' : '#241d1b66';
      c.lineWidth = w * (slide ? 0.012 : 0.004);
      c.stroke();
      if (slide) {
        c.strokeStyle = '#13121580';
        c.lineWidth = w * 0.004;
        c.stroke();
      }
    }
    c.restore();
  }
  return { frames, styles, presets, patterns, height, plate, mount };
})();
