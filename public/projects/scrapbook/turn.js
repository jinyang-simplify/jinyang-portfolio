// Paper geometry in spine coordinates. Integrate a turning tangent so the leaf
// keeps its arc length as it bends. The lower corner leads the upper one.
const PageTurn = (() => {
  const half = Art.W / 2,
    H = Art.H,
    pi = Math.PI;
  let stop = null;
  function cancel() {
    stop?.();
  }
  function curve(u, t, y = 0) {
    const a = t * pi,
      lift = Math.sin(a),
      bend = 1.72 * lift;
    if (bend < 0.0001) return { x: Math.cos(a) * u, z: 0, angle: a };
    const start = a - bend * 0.54 - y * 0.18 * lift;
    // The paper ends at u=1. A protruding object follows its edge tangent.
    const angle = start + bend * Math.min(1, u),
      extra = Math.max(0, u - 1);
    return {
      x: (Math.sin(angle) - Math.sin(start)) / bend + extra * Math.cos(angle),
      z: (Math.cos(start) - Math.cos(angle)) / bend + extra * Math.sin(angle),
      angle,
    };
  }
  function capture(page, canvas, single, leaf, targetRect) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
    const rect = targetRect || canvas.getBoundingClientRect(),
      cover = page.paper === 'cover';
    const scale = rect.height / (cover ? Folder.height : H);
    const quality = Math.max(0.8, Math.min(1.35, scale * devicePixelRatio));
    const props = { rect, scale, single, leaf, cover };
    if (!cover) return { ...props, ...Art.surface(page, quality) };
    // Only the outside of the moving board goes on this surface. The
    // opposite board and its exposed tab remain with the stationary stack.
    const art = page.reverse ? Folder.art(page.stock) : Folder.sheets(page);
    const objects = page.reverse ? page : art.objects;
    const box = Art.bounds(objects),
      img = document.createElement('canvas');
    [img.width, img.height] = Art.dimensions(box, quality);
    const g = img.getContext('2d');
    g.scale(img.width / box.w, img.height / box.h);
    g.translate(box.l, box.t);
    g.save();
    if (page.reverse) {
      g.translate(Folder.width, 0);
      g.scale(-1, 1);
    }
    g.drawImage(page.reverse ? art.back : art.front, 0, 0, Folder.width, Folder.height);
    g.restore();
    for (const it of objects.items) Art.draw(g, it);
    return { ...props, canvas: img, box, reverse: !!page.reverse };
  }
  function withBoards(open, cover) {
    const lining = Folder.spread(cover),
      box = {};
    for (const k of ['l', 'r', 't', 'b']) box[k] = Math.max(open.box[k], lining.box[k]);
    box.w = Art.W + box.l + box.r;
    box.h = H + box.t + box.b;
    const img = document.createElement('canvas');
    [img.width, img.height] = Art.dimensions(box, open.canvas.width / open.box.w);
    const g = img.getContext('2d');
    g.scale(img.width / box.w, img.height / box.h);
    g.translate(box.l, box.t);
    for (const layer of [lining, open]) {
      const b = layer.box;
      g.drawImage(layer.canvas, -b.l, -b.t, b.w, b.h);
    }
    return { ...open, box, canvas: img };
  }
  function animate(view, book, mode, duration, paint, from = 0, hold = false) {
    cancel();
    const el = document.createElement('canvas'),
      rect = view.getBoundingClientRect();
    const res = Math.min(1.5, devicePixelRatio, 2300 / rect.width);
    el.className = 'pageMotion';
    el.setAttribute('aria-hidden', 'true');
    el.width = Math.ceil(rect.width * res);
    el.height = Math.ceil(rect.height * res);
    el.style.width = rect.width + 'px';
    el.style.height = rect.height + 'px';
    const g = el.getContext('2d');
    view.append(el);
    book.classList.add(mode);
    let frame, begin;
    stop = () => {
      cancelAnimationFrame(frame);
      el.remove();
      book.classList.remove(mode);
      stop = null;
    };
    const show = (t) => {
      g.setTransform(res, 0, 0, res, -rect.left * res, -rect.top * res);
      g.clearRect(rect.left, rect.top, rect.width + 1, rect.height + 1);
      g.save();
      paint(g, t);
      g.restore();
    };
    let target = 1;
    const loop = (now) => {
      if (begin == null) begin = now;
      const t = Math.min(1, Math.max(0, (now - begin) / duration));
      if (t >= 1) {
        cancel();
        return;
      }
      show(from + (target - from) * t * t * (3 - 2 * t));
      frame = requestAnimationFrame(loop);
    };
    if (hold)
      return {
        seek(t) {
          from = t;
          show(t);
        },
        release(commit) {
          target = commit ? 1 : 0;
          duration = 200 + Math.abs(target - from) * 370;
          loop(performance.now());
        },
      };
    loop(performance.now());
  }
  // Shade each texture once, before projection. This avoids accumulating dark
  // seams where adjacent anti-aliased strips overlap at fractional zoom ratios.
  function lightMap(source) {
    const canvas = document.createElement('canvas'),
      b = source.box;
    canvas.width = source.canvas.width;
    canvas.height = source.canvas.height;
    const g = canvas.getContext('2d');
    return (anchor, sign, light) => {
      g.globalCompositeOperation = 'copy';
      g.drawImage(source.canvas, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      const ratio = canvas.width / b.w,
        x = (anchor + b.l) * ratio;
      const grad = g.createLinearGradient(x, 0, x + sign * half * ratio, 0);
      for (let i = 0; i <= 16; i++) {
        const lum = light(i / 16);
        grad.addColorStop(
          i / 16,
          lum > 0 ? 'rgba(255,255,245,' + lum + ')' : 'rgba(38,25,16,' + -lum + ')',
        );
      }
      g.fillStyle = grad;
      g.fillRect(0, 0, canvas.width, canvas.height);
      return { canvas, box: b };
    };
  }
  function slice(g, source, left, right, x, y, w, h) {
    if (w < 0.001 || right <= left) return;
    const { box, canvas } = source;
    const ratio = canvas.width / box.w;
    g.drawImage(canvas, (left + box.l) * ratio, 0, (right - left) * ratio, canvas.height, x, y, w, h);
  }
  function shade(g, from, to, y, h, alpha) {
    if (Math.abs(from - to) < 0.01) return;
    const s = g.createLinearGradient(from, 0, to, 0);
    s.addColorStop(0, 'rgba(43,28,16,' + alpha + ')');
    s.addColorStop(1, 'rgba(48,29,10,0)');
    g.fillStyle = s;
    g.fillRect(from, y, to - from, h);
  }
  function stationary(g, source, sign) {
    const { box: b } = source,
      w = half + (sign > 0 ? b.r : b.l);
    const x = sign > 0 ? half : -b.l;
    slice(g, source, x, x + w, x - half, -b.t, w, b.h);
  }
  function start(view, book, before, after, dir, from = 0, hold = false) {
    if (!after) return;
    const single = before.single,
      rect = after.rect,
      s = after.scale;
    const frontTex = lightMap(before),
      backTex = lightMap(after);
    const frontAnchor = single ? (before.leaf + (dir < 0 ? 1 : 0)) * half : half;
    const backAnchor = single ? (after.leaf + (dir > 0 ? 1 : 0)) * half : half;
    return animate(
      view,
      book,
      'turning',
      790,
      (g, t) => {
        const lift = Math.sin(pi * t),
          src = before.box,
          dst = after.box;
        const spine = rect.left + (single ? (after.leaf + (dir < 0 ? 1 : 0)) * half : half) * s;
        g.translate(spine, rect.top);
        g.scale(s, s);
        if (single) {
          g.drawImage(
            after.canvas,
            (dir === 1 ? 0 : -half) - half * after.leaf - dst.l,
            -dst.t,
            dst.w,
            dst.h,
          );
        } else {
          g.save();
          if (t > 0.74) {
            const bleed = ((dir > 0 ? src.l : src.r) * (1 - t)) / 0.26;
            g.beginPath();
            g.rect(
              -half - bleed,
              (-src.t * (1 - t)) / 0.26,
              2 * (half + bleed),
              H + ((src.t + src.b) * (1 - t)) / 0.26,
            );
            g.clip();
          }
          stationary(g, before, -dir);
          g.restore();
          stationary(g, after, dir);
        }
        const span = single ? half : half + Math.max(dir > 0 ? src.r : src.l, dir > 0 ? dst.l : dst.r);
        const count = Math.min(300, Math.ceil(span / 4.5));
        function project(u) {
          const p = curve(u, t),
            perspective = 1 / (1 - Math.min(1100, p.z * half) / 4160);
          return {
            x: dir * p.x * half * perspective,
            k: perspective,
            angle: p.angle,
            skew: dir * lift * 0.125 * Math.min(1, u) * Math.sin(p.angle),
          };
        }
        const edge = project(1);
        shade(g, 0, dir * 190, 0, H, 0.21 * lift);
        shade(g, 0, -dir * 130, 0, H, 0.17 * lift);
        const contact = Math.min(half, Math.abs(edge.x));
        const side = Math.sign(edge.x) || dir;
        shade(g, side * contact, side * Math.min(half, contact + lift * 119), 0, H, 0.27 * lift);
        shade(g, side * contact, 0, 0, H, 0.17 * lift);
        const light = (u) => {
          const angle = curve(u, t).angle;
          return (0.14 * Math.sin(angle * 2.15) - 0.22 * (1 - Math.abs(Math.cos(angle)))) * lift;
        };
        const imageA = frontTex(frontAnchor, dir, light);
        const imageB = single ? null : backTex(backAnchor, -dir, light);
        const pad = 1.12 / g.getTransform().a;
        let last = project(0);
        // Each successive strip is nearer to the eye than the previous one.
        // When the tangent turns away, show the new sheet's reverse face.
        for (let i = 1; i <= count; i++) {
          const l = ((i - 1) * span) / count,
            r = (i * span) / count,
            p = project(r / half);
          const dx = p.x - last.x,
            front = dx * dir > 0;
          const source = front ? imageA : imageB;
          const orient = front ? dir : -dir;
          const anchor = front ? frontAnchor : backAnchor;
          const from = anchor + (orient > 0 ? l : -r),
            to = from + r - l;
          const k = (p.k + last.k) / 2,
            width = Math.abs(dx) + pad + Math.abs(last.skew - p.skew) * H * 0.52,
            left = Math.min(last.x, p.x);
          const sk = (last.skew + p.skew) / 2;
          g.save();
          g.translate(left, H / 2);
          g.transform(1, 0, sk, 1, 0, 0);
          if (!single || front) {
            slice(g, source, from, to, 0, -(H / 2 + source.box.t) * k, width, source.box.h * k);
          } else {
            g.fillStyle = '#f4efde';
            g.fillRect(0, (-H * k) / 2, width, H * k);
          }
          if (l < half) {
            g.fillStyle = 'rgba(91,75,55,.29)';
            g.fillRect(0, (H * k) / 2 - 0.3, width, 1.5);
          }
          g.restore();
          last = p;
        }
      },
      from,
      hold,
    );
  }
  // Work spine-outwards. Mirror both the source and projection for a rear hinge,
  // so the artwork and lettering read normally throughout the fold.
  function mirror(src) {
    const img = document.createElement('canvas');
    img.width = src.canvas.width;
    img.height = src.canvas.height;
    const g = img.getContext('2d');
    g.translate(img.width, 0);
    g.scale(-1, 1);
    g.drawImage(src.canvas, 0, 0);
    return { ...src, canvas: img, box: { ...src.box, l: src.box.r, r: src.box.l } };
  }
  function fold(view, book, before, after, closing, frontCover, hold = false) {
    if (!after) return;
    let cover = closing ? after : before,
      open = withBoards(closing ? before : after, frontCover);
    const reverse = cover.reverse;
    if (reverse) {
      cover = mirror(cover);
      open = mirror(open);
    }
    const cr = cover.rect,
      pr = open.rect,
      cs = cover.scale,
      ps = open.scale;
    const frontLight = lightMap(cover),
      backLight = lightMap(open);
    return animate(
      view,
      book,
      'folding',
      675,
      (g, f) => {
        const t = closing ? 1 - f : f,
          theta = t * pi,
          sign = Math.cos(theta),
          lift = Math.sin(theta);
        const sx = (reverse ? cr.right : cr.left) * (1 - t) + (pr.left + half * ps) * t;
        const sy = (cr.top + cr.height / 2) * (1 - t) + (pr.top + pr.height / 2) * t;
        const scale = cs * (1 - t) + ps * t;
        g.translate(sx, sy + lift * 14 * scale);
        g.scale(reverse ? -scale : scale, scale);
        g.translate(0, -H / 2);
        g.save();
        g.shadowColor = '#35281755';
        g.shadowBlur = 12;
        g.shadowOffsetY = 6;
        stationary(g, open, 1);
        g.restore();
        shade(g, 0, half, 0, H, 0.32 * lift);
        const shadow = (u) => -lift * (0.11 + 0.14 * u);
        const src = sign >= 0 ? frontLight(0, 1, shadow) : backLight(half, -1, shadow);
        const pad = 1.1 / Math.abs(g.getTransform().a);
        const extent = sign >= 0 ? Folder.width + src.box.r : half + src.box.l;
        const n = 100,
          cy = sign >= 0 ? Folder.height / 2 : H / 2;
        for (let i = 0; i < n; i++) {
          const l = (i * extent) / n,
            r = ((i + 1) * extent) / n;
          const k = 1 / (1 - Math.min(1200, l * lift) / 9000),
            k2 = 1 / (1 - Math.min(1200, r * lift) / 9000);
          const a = l * k * sign,
            b = r * k2 * sign,
            x = Math.min(a, b),
            w = Math.abs(a - b) + pad;
          const y = H / 2 - (cy + src.box.t) * k;
          const from = sign >= 0 ? l : half - r;
          slice(g, src, from, from + r - l, x, y, w, src.box.h * k);
        }
        if (sign > 0 && src.box.l)
          slice(
            g,
            src,
            -src.box.l,
            0,
            -src.box.l * sign,
            -Folder.insetY - src.box.t,
            src.box.l * sign,
            src.box.h,
          );
      },
      0,
      hold,
    );
  }
  function label(dir, closed, back, index, count) {
    if (closed) {
      if (dir !== (back ? 1 : -1)) return '打开手帐';
      return back ? '已到封底' : '已到封面';
    }
    if (dir < 0) return index === 0 ? '翻至封面' : '上一页';
    return index === count - 1 ? '翻至封底' : '下一页';
  }
  return { start, fold, cancel, capture, curve, label };
})();
