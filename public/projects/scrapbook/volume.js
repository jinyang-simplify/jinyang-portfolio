// A hinged, textured folder. Units are shared with Art, so nothing is baked into a screen capture.
const Volume = (() => {
  const T = Journal3D,
    $ = (id) => document.getElementById(id),
    dialog = $('volume'),
    stage = $('scene');
  const pi = Math.PI,
    rad = pi / 180,
    clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
    mix = (a, b, t) => a + (b - a) * t;
  const half = Art.W / 2,
    height = Art.H,
    coverWidth = Folder.width,
    coverH = Folder.height,
    baseZ = -32,
    thickness = 6;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const euler = (x, y, z) =>
    new T.Quaternion().setFromEuler(new T.Euler(x * rad, y * rad, z * rad, 'ZXY'));
  const home = () => euler(-29, -24, -1),
    verso = () => euler(-14, 163, -5);
  // Frame the diagonal of an open book once, independently of pose, page or loose items.
  const distance = 3700;
  const pageScale = (w, h) => Math.max(1, Math.min(w, h) - 12) / 1820;
  function panel(w, h, scale = 1) {
    const c = document.createElement('canvas');
    c.width = Math.round(w * scale);
    c.height = Math.round(h * scale);
    const g = c.getContext('2d');
    g.scale(scale, scale);
    return g;
  }
  function edgeArt() {
    const g = panel(1024, 192);
    g.fillStyle = '#e3d6b6';
    g.fillRect(0, 0, 1024, 192);
    let seed = 419;
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let y = 0; y < 192; y += 1 + rand() * 4) {
      g.fillStyle = 'rgba(105,73,23,' + (0.1 + rand() * 0.36) + ')';
      g.fillRect(0, y, 1024, 1.5);
      g.fillStyle = 'rgba(255,254,244,' + (0.32 + rand() * 0.58) + ')';
      g.fillRect(0, y + 1.5, 1024, 1.4);
      g.fillStyle = '#896e4325';
      g.fillRect(rand() * 1024, y, rand() * 400, 2);
    }
    const shade = g.createLinearGradient(0, 0, 0, 192);
    shade.addColorStop(0, '#fffdf460');
    shade.addColorStop(0.85, '#fffdf400');
    shade.addColorStop(1, '#51390e72');
    g.fillStyle = shade;
    g.fillRect(0, 0, 1024, 192);
    return g.canvas;
  }
  // Die-cut covers, folded spine and double-sided paper leaves.
  function objects(page) {
    const box = Art.bounds(page);
    const g = panel(...Art.dimensions(box, 1.9));
    Art.render(g, page, null, box, true);
    return { box, canvas: g.canvas };
  }
  function webBook(stage, doc, covers, renderer) {
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(27, 1, 10, 50000);
    const orbit = new T.Group(),
      core = new T.Group(),
      left = new T.Group(),
      right = new T.Group();
    scene.add(orbit);
    orbit.add(core);
    core.add(left, right);
    const light = new T.DirectionalLight(0xfff7e6, 1.86);
    light.position.set(-350, 620, 780);
    const fill = new T.DirectionalLight(0xfffef9, 0.64);
    fill.position.set(580, -210, 390);
    scene.add(light, fill, new T.HemisphereLight(0xfffdf9, 0xf2e6d2, 1.42));
    const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    function texture(canvas) {
      const tex = new T.CanvasTexture(canvas);
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = anisotropy;
      return tex;
    }
    const surface = (canvas, extra = {}) =>
      new T.MeshStandardMaterial({ map: canvas ? texture(canvas) : null, roughness: 0.96, ...extra });
    const solid = (g, geometry, material, x = 0, y = 0, z = 0) => {
      const m = new T.Mesh(geometry, material);
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };
    function trash(ob, tex = true) {
      ob.removeFromParent();
      ob.traverse((m) => {
        if (!m.isMesh) return;
        m.geometry.dispose();
        for (const mat of [m.material].flat()) {
          if (tex) mat.map?.dispose();
          mat.dispose();
        }
      });
    }
    const coverArea = Art.bounds(doc.cover);
    const stripe = surface(edgeArt(), { side: T.DoubleSide });
    function strip(segments, at) {
      const g = new T.BufferGeometry(),
        nodes = [],
        uv = [],
        index = [];
      for (let i = 0; i <= segments; i++) {
        const u = i / segments;
        for (let k = 0; k <= 1; k++) {
          nodes.push(...at(u, k));
          uv.push(u, k);
        }
        if (i < segments) {
          const a = i * 2;
          index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }
      g.setAttribute('position', new T.Float32BufferAttribute(nodes, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      g.computeVertexNormals();
      return g;
    }
    // Keep raised hardware when unobstructed. Flatten occluded metal to honour layer order.
    const items = covers.objects.items.filter((it, i, list) => {
      if (it.kind !== 'fileWire' && it.kind !== 'fileClip') return true;
      const overlaps = list.slice(i + 1).some((next) => {
        function radii(item) {
          const a = item.r * rad,
            c = Math.abs(Math.cos(a)),
            s = Math.abs(Math.sin(a));
          return [(item.w * c + item.h * s) / 2, (item.w * s + item.h * c) / 2];
        }
        const [w, h] = radii(it),
          [x, y] = radii(next);
        return (
          Math.abs(next.x + next.w / 2 - it.x - it.w / 2) < w + x &&
          Math.abs(next.y + next.h / 2 - it.y - it.h / 2) < h + y
        );
      });
      if (overlaps) return true;
      Folder.clasp(left, baseZ, thickness, solid, surface, it);
      return false;
    });
    for (const [group, sheet, offset] of [
      [left, { ...covers.objects, items }, 0],
      [right, doc.back, Folder.width],
    ]) {
      if (!sheet.items.length) continue;
      const { box: b, canvas } = objects(sheet);
      const layer = solid(
        group,
        new T.PlaneGeometry(b.w, b.h),
        surface(canvas, { side: T.DoubleSide, transparent: true, alphaTest: 0.02 }),
        offset + b.l - b.w / 2,
        coverH / 2 + b.t - b.h / 2,
        baseZ - thickness - 1,
      );
      layer.rotation.y = pi;
      layer.renderOrder = 2;
    }
    // Full inward fold seals with a small air gap at the edges of the paper stack.
    const relief = (u) =>
      -3.5 - 18 * Math.exp(-Math.max(u, 0) / 45) - 7 * Math.pow(Math.min(1, u / half), 2);
    const decks = [];
    for (const [group, sign] of [
      [left, -1],
      [right, 1],
    ]) {
      Folder.board(group, sign, covers, baseZ, thickness, solid, surface);
      // Head, tail, outer fore-edge, inner hinge.
      const edges = [];
      for (const v of [-1, 1])
        edges.push(
          strip(96, (u, t) => [sign * u * half, (v * height) / 2, mix(baseZ, relief(u * half), t)]),
        );
      for (const x of [0, half])
        edges.push(strip(2, (u, t) => [sign * x, (u - 0.5) * height, mix(baseZ, relief(x), t)]));
      for (const edge of edges) {
        solid(group, edge, stripe);
        decks.push(edge);
      }
      const endPaper = solid(
        group,
        new T.PlaneGeometry(half, height, 96, 1),
        new T.MeshStandardMaterial({ color: 0xefe4c8, side: T.DoubleSide }),
      );
      const points = endPaper.geometry.attributes.position;
      for (let i = 0; i < points.count; i++) {
        const x = points.getX(i) + (sign * half) / 2;
        points.setXYZ(i, x, points.getY(i), relief(Math.abs(x)) - 0.24);
      }
      endPaper.geometry.computeVertexNormals();
      decks.push(endPaper.geometry);
    }
    const bound = solid(
      core,
      strip(64, (u, k) => [0, (k - 0.5) * coverH, 0]),
      surface(covers.spine, { side: T.DoubleSide }),
    );
    bound.frustumCulled = false;
    const capMat = new T.MeshStandardMaterial({ color: covers.color, side: T.DoubleSide });
    const caps = [-1, 1].map((sign) =>
      solid(
        core,
        strip(64, (u, k) => [0, sign * (coverH / 2 - 1), 0]),
        capMat,
      ),
    );
    let pageTex = null,
      turning = null,
      activeSheets = [],
      previousFold = null,
      extents = null;
    function pageSheet(group, sign, record, face = T.DoubleSide) {
      // The transparent part outside the paper rectangle remains visible from both sides.
      const { box: b, tex } = record,
        span = half + (sign > 0 ? b.r : b.l),
        startX = sign > 0 ? 0 : -span;
      const grid = new T.PlaneGeometry(span, b.h, 112, 10),
        pos = grid.attributes.position,
        uv = grid.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i) + span / 2 + startX;
        // World Y points up. Asymmetric card overhangs must not move the paper off its deck.
        pos.setXYZ(i, x, pos.getY(i) + (b.t - b.b) / 2, relief(Math.abs(x)) + 0.17);
        uv.setX(i, (b.l + half + x) / b.w);
      }
      grid.computeVertexNormals();
      grid.setAttribute(
        'color',
        new T.Float32BufferAttribute(new Float32Array(pos.count * 3).fill(1), 3),
      );
      const mesh = solid(
        group,
        grid,
        new T.MeshStandardMaterial({
          map: tex,
          vertexColors: true,
          roughness: 1,
          side: face,
          alphaTest: 0.018,
          transparent: true,
          depthWrite: true,
        }),
      );
      mesh.renderOrder = 1;
      mesh.frustumCulled = false;
      return mesh;
    }
    function updateSheetZ(geo, f, edge = false) {
      const pos = geo.attributes.position;
      for (let j = edge ? 1 : 0; j < pos.count; j += edge ? 2 : 1) {
        const x = Math.abs(pos.getX(j));
        pos.setZ(j, mix(relief(x), -1.9, f) + (edge ? 0 : -0.24));
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    }
    function updateFold(f, reverse) {
      const angle = reverse ? -f : f;
      if (previousFold === angle) return;
      previousFold = angle;
      left.rotation.y = reverse ? 0 : f * pi;
      right.rotation.y = reverse ? -f * pi : 0;
      bound.rotation.y = right.rotation.y;
      for (const cap of caps) cap.rotation.y = right.rotation.y;
      for (const g of decks) updateSheetZ(g, f, g.type !== 'PlaneGeometry');
      for (const m of activeSheets) {
        const geo = m.geometry,
          pts = geo.attributes.position;
        for (let j = 0; j < pts.count; j++)
          pts.setZ(j, mix(relief(Math.abs(pts.getX(j))), -1.9, f) + 0.17);
        pts.needsUpdate = true;
        geo.computeVertexNormals();
      }
      bound.visible = f > 0.001;
      caps.forEach((cap) => {
        cap.visible = bound.visible;
        cap.frustumCulled = false;
      });
      if (f <= 0.001) return;
      for (let j = 0; j <= 64; j++) {
        const a = (f * pi * j) / 64,
          r = thickness - baseZ + 0.4 + 2 * Math.sin((pi * j) / 64) * f,
          x = -r * Math.sin(a),
          z = -r * Math.cos(a);
        for (const k of [0, 1])
          bound.geometry.attributes.position.setXYZ(j * 2 + k, x, (k - 0.5) * coverH, z);
        caps.forEach((m, i) => {
          m.geometry.attributes.position.setXYZ(j * 2 + 1, x, (i - 0.5) * (coverH - 2), z);
        });
      }
      for (const m of [bound, ...caps]) {
        m.geometry.attributes.position.needsUpdate = true;
        m.geometry.computeVertexNormals();
      }
    }
    function clearTurn() {
      if (!turning) return;
      trash(turning.pivot, false);
      turning.hidden.visible = true;
      for (const m of activeSheets) {
        const color = m.geometry.attributes.color;
        color.array.fill(1);
        color.needsUpdate = true;
      }
      turning.old.tex.dispose();
      turning = null;
    }
    function setPage(index, direction = 0) {
      clearTurn();
      const old = pageTex,
        { canvas, box } = Art.surface(doc.pages[index], 1.5);
      pageTex = { box, tex: texture(canvas) };
      for (const mesh of activeSheets) trash(mesh, false);
      activeSheets = [pageSheet(left, -1, pageTex), pageSheet(right, 1, pageTex)];
      if (old && direction) {
        const pivot = new T.Group();
        core.add(pivot);
        const hidden = activeSheets[direction > 0 ? 0 : 1];
        hidden.visible = false;
        const stay = pageSheet(pivot, -direction, old);
        const front = pageSheet(pivot, direction, old, T.FrontSide);
        const back = pageSheet(pivot, -direction, pageTex, T.FrontSide);
        front.position.z = 0.65;
        back.position.z = 0.65;
        turning = { old, pivot, stay, hidden, direction, front, back };
      } else old?.tex.dispose();
      extents = box;

      previousFold = null;
    }
    function flipPage(progress) {
      if (!turning) return;
      if (progress >= 1) {
        clearTurn();
        return;
      }
      const { front, back, direction } = turning;
      // Darken the stationary paper under the curling leaf, along its moving edge.
      const lift = Math.sin(pi * progress),
        tip = PageTurn.curve(1, progress);
      const shadeX = direction * tip.x * half - lift * 72;
      for (const mesh of [turning.stay, activeSheets[direction > 0 ? 1 : 0]]) {
        const { position, color } = mesh.geometry.attributes;
        for (let i = 0; i < position.count; i++) {
          const x = position.getX(i);
          const falloff = Math.exp(-Math.abs(x - shadeX) / (35 + 140 * lift));
          const shadow = lift * (0.22 * Math.exp(-Math.abs(x) / 158) + 0.39 * falloff);
          color.setXYZ(i, 1 - shadow * 0.92, 1 - shadow, 1 - shadow * 1.07);
        }
        color.needsUpdate = true;
      }

      for (const [m, reverse] of [
        [front, false],
        [back, true],
      ]) {
        const geo = m.geometry,
          attr = geo.attributes.position;
        if (!m.userData.rest) m.userData.rest = attr.array.slice();
        const data = m.userData.rest;
        for (let i = 0; i < attr.count; i++) {
          const x = data[i * 3],
            y = data[i * 3 + 1],
            span = Math.abs(x);
          const { x: dx, z, angle } = PageTurn.curve(span / half, progress, y / height);
          attr.setXYZ(
            i,
            direction * dx * half,
            y,
            z * half + data[i * 3 + 2] + (reverse ? -0.35 : 0.35) * Math.cos(angle),
          );
        }
        attr.needsUpdate = true;
        geo.computeVertexNormals();
      }
    }
    function draw(state) {
      const { q, fold, flip, reverse } = state;
      updateFold(fold, reverse);
      flipPage(flip);
      const w = stage.clientWidth,
        h = stage.clientHeight;
      if (!w || !h) return;
      const tx = fold > 0.5 ? (1 - Math.cos(pi * (fold - 0.5) * 2)) * 0.25 * coverWidth : 0;
      core.position.set(reverse ? tx : -tx, 0, 19 * (1 - fold));
      orbit.quaternion.copy(q);
      orbit.updateMatrixWorld(true);
      const world = [];
      for (const [side, sign] of [
        [left, -1],
        [right, 1],
      ]) {
        const maxX = Math.max(coverWidth + 3, half + (sign > 0 ? extents.r : extents.l));
        for (const x of [0, sign * maxX])
          for (const y of [
            -Math.max(485, height / 2 + extents.b),
            Math.max(485, height / 2 + extents.t),
          ])
            for (const z of [baseZ - thickness, 0])
              world.push(v3(x, y, z).applyMatrix4(side.matrixWorld));
      }
      world.push(
        ...[-Folder.width - coverArea.r, coverArea.l].flatMap((x) =>
          [coverH / 2 + coverArea.t, -coverH / 2 - coverArea.b].map((y) =>
            v3(x, y, baseZ).applyMatrix4(left.matrixWorld),
          ),
        ),
        v3(Folder.width, 470, baseZ).applyMatrix4(right.matrixWorld),
        v3(Folder.width, 25, baseZ).applyMatrix4(right.matrixWorld),
      );
      if (fold > 0.01)
        world.push(
          v3(-41, 477, 0).applyMatrix4(core.matrixWorld),
          v3(-41, -477, 0).applyMatrix4(core.matrixWorld),
        );
      renderer.render(scene, camera);
      const projected = world.map((v) => v.project(camera)),
        xs = projected.map((v) => v.x),
        ys = projected.map((v) => v.y);
      let shade = $('vShadow');
      shade.style.width = (Math.max(...xs) - Math.min(...xs)) * w * 0.49 + 'px';
      shade.style.top = Math.min(0.976, 0.515 - Math.min(...ys) * 0.5) * h + 'px';
    }
    function resize() {
      const w = stage.clientWidth,
        h = stage.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.position.z = distance;
      camera.fov = (2 * Math.atan(h / (2 * distance * pageScale(w, h)))) / rad;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
      renderer.setSize(stage.clientWidth, stage.clientHeight, false);
    }
    function dispose() {
      clearTurn();
      trash(orbit);
      renderer.renderLists.dispose();
    }
    return { draw, resize, dispose, setPage };
  }

  // Without WebGL, keep the two rigid halves and their six faces in CSS perspective.
  function cssBook(stage, doc, covers) {
    function node(parent, className) {
      const el = document.createElement('div');
      el.className = className;
      parent.append(el);
      return el;
    }
    const frame = node(stage, 'paper-camera'),
      model = node(frame, 'paper-model'),
      center = node(model, 'paper-model');
    function plane(group, w, h, trans, image, color) {
      const face = node(group, 'paper-face');
      Object.assign(face.style, {
        width: w + 'px',
        height: h + 'px',
        left: -w / 2 + 'px',
        top: -h / 2 + 'px',
        transform: trans,
        background: color || '',
      });
      if (image) {
        const clone = panel(image.width, image.height);
        clone.drawImage(image, 0, 0);
        face.append(clone.canvas);
      }
      return face;
    }
    const heightTransform = (x, y, z) => 'translate3d(' + x + 'px,' + y + 'px,' + z + 'px)';
    const sides = [-1, 1].map((sign, i) => {
      const halfBook = node(center, 'paper-model'),
        x = sign * 350;
      const stock = covers.color,
        span = coverWidth;
      const paper = 'repeating-linear-gradient(to bottom,#f9f2e8,#e9e0d2 2px,#bfae9c 3px)';
      for (const outside of [false, true]) {
        const img = i ? (outside ? covers.back : covers.right) : outside ? covers.front : covers.left;
        plane(
          halfBook,
          span,
          coverH,
          'translate3d(' +
            (sign * span) / 2 +
            'px,0,' +
            (outside ? baseZ - thickness : baseZ) +
            'px) scaleX(' +
            sign +
            ')',
          img,
        );
      }
      if (!i || doc.back.items.length) {
        const { box: b, canvas } = objects(i ? doc.back : covers.objects);
        plane(
          halfBook,
          b.w,
          b.h,
          heightTransform(
            (i ? Folder.width : 0) + b.l - b.w / 2,
            b.h / 2 - b.t - coverH / 2,
            baseZ - thickness - 1,
          ) + ' rotateY(180deg)',
          canvas,
        );
      }
      for (const s of [-1, 1]) {
        const rimWidth = s === -sign ? Folder.width : Folder.bodyWidth;
        plane(
          halfBook,
          half,
          -baseZ,
          heightTransform(x, (s * height) / 2, baseZ / 2) + ' rotateX(90deg)',
          null,
          paper,
        );
        plane(
          halfBook,
          rimWidth,
          thickness,
          heightTransform((sign * rimWidth) / 2, (s * coverH) / 2, baseZ - thickness / 2) +
            ' rotateX(90deg)',
          null,
          stock,
        );
        const edge = s < 0 ? 0 : sign * half;
        plane(
          halfBook,
          -baseZ,
          height,
          heightTransform(edge, 0, baseZ / 2) + ' rotateY(90deg)',
          null,
          'repeating-linear-gradient(to right,#f1e7d2,#d2c7a8 3px,#fff7e2 4px)',
        );
        plane(
          halfBook,
          thickness,
          423,
          heightTransform(sign * rimWidth, s * 239, baseZ - thickness / 2) + ' rotateY(90deg)',
          null,
          stock,
        );
      }
      return halfBook;
    });
    const spine = plane(
      center,
      2 * (thickness - baseZ),
      coverH,
      'translate3d(-5px,0,0) rotateY(-90deg)',
      covers.spine,
    );
    let faces = [],
      turning = null;
    function finishFlip() {
      if (!turning) return;
      turning.pivot.remove();
      turning.stay.remove();
      turning.landing.style.visibility = '';
      turning = null;
    }
    function setPage(index, direction = 0) {
      finishFlip();
      const prior = faces;
      const { canvas: c, box: b } = Art.surface(doc.pages[index], 1.25);
      const leftCut = Math.round(((b.l + half) * c.width) / b.w);
      faces = sides.map((g, i) => {
        const w = half + (i ? b.r : b.l),
          width = i ? c.width - leftCut : leftCut;
        const paper = panel(width, c.height);
        paper.drawImage(c, i ? leftCut : 0, 0, width, c.height, 0, 0, width, c.height);
        return plane(
          g,
          w,
          b.h,
          'translate3d(' + ((i ? 1 : -1) * w) / 2 + 'px,' + (b.b - b.t) / 2 + 'px,-1px)',
          paper.canvas,
        );
      });
      if (prior.length && direction) {
        const i = direction > 0 ? 1 : 0;
        const pivot = node(center, 'paper-model'),
          stay = prior[1 - i],
          front = prior[i],
          landing = faces[1 - i];
        const back = landing.cloneNode(false),
          img = landing.querySelector('canvas');
        const g = panel(img.width, img.height);
        g.drawImage(img, 0, 0);
        back.append(g.canvas);
        const reverse = node(pivot, 'paper-model');
        reverse.style.transform = 'rotateY(180deg)';
        reverse.append(back);
        pivot.append(front);
        landing.style.visibility = 'hidden';
        stay.style.transform += ' translateZ(-.2px)';
        front.style.backfaceVisibility = back.style.backfaceVisibility = 'hidden';
        turning = { pivot, direction, landing, stay };
      } else prior.forEach((f) => f.remove());
    }
    function resize() {
      const scale = pageScale(stage.clientWidth, stage.clientHeight);
      frame.style.perspective = scale * distance + 'px';
      model.style.scale = [scale, scale, scale].join(' ');
    }
    function draw({ q, fold, flip, reverse }) {
      if (turning) {
        if (flip >= 1) finishFlip();
        else
          turning.pivot.style.transform =
            'translateZ(1.2px) rotateY(' + -turning.direction * flip * 180 + 'deg)';
      }
      const { x, y, z, w: a } = q;
      const theta = 2 * Math.acos(clamp(a, -1, 1));
      model.style.transform = 'rotate3d(' + [-x, y, -z].join(',') + ',' + theta + 'rad)';
      sides[0].style.transform = 'rotateY(' + (reverse ? 0 : -fold * 180) + 'deg)';
      sides[1].style.transform = 'rotateY(' + (reverse ? fold * 180 : 0) + 'deg)';
      center.style.transform = 'translateX(' + (reverse ? 1 : -1) * (coverWidth / 2) * fold + 'px)';
      spine.hidden = fold < 0.995;
      $('vShadow').style.cssText = 'top:89%;width:55%';
    }
    return {
      draw,
      setPage,
      resize,
      dispose() {
        frame.remove();
      },
    };
  }

  let renderer = null;
  function open(doc, onExit) {
    if (dialog.open) return;
    $('volumeName').textContent = doc.title;
    dialog.showModal();
    stage.focus({ preventScroll: true });
    const covers = Folder.sheets(doc.cover);
    let engine;
    try {
      if (!renderer) {
        const surface = document.createElement('canvas');
        const gl = surface.getContext('webgl2', {
          alpha: true,
          antialias: true,
          preserveDrawingBuffer: true,
          powerPreference: 'low-power',
        });
        if (gl)
          renderer = new T.WebGLRenderer({ canvas: surface, context: gl, alpha: true, antialias: true });
      }
      if (renderer) {
        stage.append(renderer.domElement);
        engine = webBook(stage, doc, covers, renderer);
      }
    } catch (e) {
      console.warn('3D canvas unavailable', e);
      renderer?.domElement.remove();
    }
    if (!engine) engine = cssBook(stage, doc, covers);
    let frontIndex = doc.closed && !doc.atBack ? doc.index : 0,
      index = doc.index,
      closed = !!doc.closed,
      playing = 0,
      tween = null,
      coast = null,
      hinge = null,
      pageTurn = 0;
    const state = {
        q: closed ? euler(-9, -12, 0) : home(),
        fold: closed ? 1 : 0,
        flip: 1,
        reverse: !!doc.atBack,
      },
      pointers = new Map(),
      listeners = new AbortController();
    const listen = (el, type, fn) =>
      el.addEventListener(type, fn, { signal: listeners.signal, passive: false });
    const facing = () => 1 - 2 * (state.q.x ** 2 + state.q.y ** 2) > 0;
    const atBack = () => closed && (hinge ? state.reverse : state.reverse === facing());
    function labels() {
      const back = atBack(),
        busy = !!(pageTurn || hinge);
      $('vCounter').textContent = closed
        ? back
          ? '封底'
          : '封面'
        : String(index + 1).padStart(2, '0') + ' / ' + String(doc.pages.length).padStart(2, '0');
      for (const [id, dir] of [
        ['vPrev', -1],
        ['vNext', 1],
      ]) {
        const el = $(id);
        el.disabled = busy || (closed && dir === (back ? 1 : -1));
        const title = PageTurn.label(dir, closed, back, index, doc.pages.length);
        el.title = title + (dir < 0 ? ' (Page Up)' : ' (Page Down)');
        el.setAttribute('aria-label', title);
      }
      $('vBack').disabled = busy;
      $('vBack').querySelector('span').textContent = (closed ? back : !facing())
        ? '翻回正面'
        : '翻到背面';
    }
    function request() {
      if (!playing) playing = requestAnimationFrame(tick);
    }
    function spin(dx, dy, dz) {
      const axis = v3(dx, dy, dz),
        len = axis.length();
      if (len < 1e-8) return;
      state.q.premultiply(new T.Quaternion().setFromAxisAngle(axis.normalize(), len)).normalize();
    }
    function tick(now) {
      playing = 0;
      const ease = (t) => t * t * (3 - 2 * t);
      if (tween) {
        const p = clamp((now - tween.start) / tween.duration, 0, 1);
        state.q.slerpQuaternions(tween.from, tween.to, ease(p));
        if (p >= 1) tween = null;
      }
      if (coast) {
        const dt = Math.max(0, now - coast.time);
        coast.time = now;
        const d = 96 * (1 - Math.exp(-dt / 96));
        spin(...coast.v.map((a) => a * d));
        coast.v = coast.v.map((a) => a * Math.exp(-dt / 96));
        if (Math.hypot(...coast.v) < 0.00007) coast = null;
      }
      if (hinge) {
        const t = clamp((now - hinge.start) / 770, 0, 1);
        state.fold = mix(hinge.from, hinge.to, ease(t));
        if (t >= 1) hinge = null;
      }
      if (pageTurn) {
        const t = clamp((now - pageTurn) / 800, 0, 1);
        state.flip = ease(t);
        if (t >= 1) pageTurn = 0;
      }
      labels();
      const w = stage.clientWidth,
        h = stage.clientHeight;
      const radius = coverWidth * (1 - state.fold / 2) * pageScale(w, h);
      const size = parseFloat(getComputedStyle(dialog).getPropertyValue('--arrow'));
      dialog.style.setProperty('--nav-center', stage.offsetTop + h / 2 + 'px');
      dialog.style.setProperty('--side-gap', Math.max(3, w / 2 - radius - size - 38) + 'px');
      engine.draw(state);
      if (tween || coast || hinge || pageTurn) request();
    }
    function orient(to, duration = 540) {
      coast = null;
      tween = null;
      if (reduced.matches) state.q.copy(to);
      else tween = { from: state.q.clone(), to, duration, start: performance.now() };
      request();
    }
    function reset() {
      orient(closed ? euler(-9, -12, 0) : home(), 420);
    }
    function flip() {
      orient(facing() ? verso() : closed ? euler(-9, -12, 0) : home(), 690);
    }
    function turn(step) {
      if (pageTurn || hinge) return;
      const next = index + step;
      if (closed || next < 0 || next >= doc.pages.length) {
        const back = closed ? atBack() : next >= doc.pages.length;
        if (closed && step === (back ? 1 : -1)) return;
        stage.focus({ preventScroll: true });
        if (closed && back !== state.reverse) state.q.multiply(euler(0, 180, 0)).normalize();
        state.reverse = back;
        closed = !closed;
        const edge = back ? doc.pages.length - 1 : frontIndex;
        frontIndex = 0;
        if (edge !== index) {
          index = edge;
          engine.setPage(index);
        }
        orient(closed ? euler(-9, -12, 0) : home(), 690);
        if (reduced.matches) state.fold = closed ? 1 : 0;
        else hinge = { start: performance.now(), from: state.fold, to: closed ? 1 : 0 };
        labels();
        request();
        return;
      }
      index = next;
      stage.focus({ preventScroll: true });
      engine.setPage(index, reduced.matches ? 0 : step);
      if (!reduced.matches) {
        pageTurn = performance.now();
        state.flip = 0;
      }
      request();
    }
    function pointer(e) {
      return { x: e.clientX, y: e.clientY, time: e.timeStamp };
    }
    let velocity = [0, 0, 0];
    listen(stage, 'pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      stage.focus({ preventScroll: true });
      stage.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, pointer(e));
      coast = tween = null;
      velocity = [0, 0, 0];
      stage.classList.add('grabbing');
    });
    listen(stage, 'pointermove', (e) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      const q = pointer(e);
      if (pointers.size === 2) {
        const other = [...pointers.entries()].find(([id]) => id !== e.pointerId)[1];
        const len = (u) => Math.hypot(u.x - other.x, u.y - other.y),
          a = (u) => Math.atan2(u.y - other.y, u.x - other.x);
        if (len(p) > 10 && len(q) > 10) {
          spin(0, 0, a(p) - a(q));
        }
        velocity = [0, 0, 0];
      } else {
        const dx = q.x - p.x,
          dy = q.y - p.y,
          b = stage.getBoundingClientRect();
        const mx = (p.x + q.x) / 2 - b.left - b.width / 2,
          my = (p.y + q.y) / 2 - b.top - b.height / 2;
        const reach = Math.max(1, Math.hypot(mx, my)),
          nx = mx / reach,
          ny = my / reach;
        const tw = e.shiftKey
          ? 1
          : clamp((Math.hypot(mx / (b.width * 0.36), my / (b.height * 0.42)) - 0.63) / 0.42, 0, 1);
        const tangential = (ny * dx - nx * dy) * tw;
        const rate = pi / Math.max(174, Math.min(b.width * 0.47, b.height * 0.91));
        const d = [
          (dy + nx * tangential) * rate,
          (dx - ny * tangential) * rate,
          tangential / Math.max(60, reach),
        ];
        if (e.shiftKey) {
          d[0] = d[1] = 0;
          d[2] = -dx * rate;
        }
        spin(...d);
        const t = Math.max(7, q.time - p.time);
        velocity = d.map((n, i) => clamp(0.55 * velocity[i] + (0.45 * n) / t, -0.005, 0.005));
      }
      pointers.set(e.pointerId, q);
      request();
    });
    function release(e) {
      const last = pointers.get(e.pointerId);
      if (!last) return;
      pointers.delete(e.pointerId);
      if (!pointers.size) {
        stage.classList.remove('grabbing');
        if (
          !reduced.matches &&
          e.type === 'pointerup' &&
          e.timeStamp - last.time < 80 &&
          Math.hypot(...velocity) > 0.00055
        ) {
          coast = { time: performance.now(), v: velocity };
          request();
        }
      }
    }
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      listen(stage, type, release);
    listen(stage, 'dblclick', reset);
    listen(stage, 'wheel', (e) => {
      if (e.ctrlKey || e.metaKey) e.preventDefault();
    });
    for (const type of ['gesturestart', 'gesturechange']) listen(stage, type, (e) => e.preventDefault());
    const actions = {
      vExit: () => dialog.close(),
      vBack: flip,
      vReset: reset,
      vPrev: () => turn(-1),
      vNext: () => turn(1),
    };
    for (const [name, fn] of Object.entries(actions)) listen($(name), 'click', fn);
    listen(document, 'keydown', (e) => {
      if (!dialog.open || e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase(),
        step = (e.shiftKey ? 32 : 12) * rad;
      const delta = {
        arrowleft: [0, -step, 0],
        arrowright: [0, step, 0],
        arrowup: [-step, 0, 0],
        arrowdown: [step, 0, 0],
        q: [0, 0, step],
        e: [0, 0, -step],
      };
      if (delta[key]) {
        tween = coast = null;
        spin(...delta[key]);
        request();
      } else if (key === 'pageup' || key === 'pagedown') turn(key === 'pageup' ? -1 : 1);
      else if (key === 'home') reset();
      else if (key === 'escape') dialog.close();
      else return;
      e.preventDefault();
      e.stopPropagation();
    });
    listen(window, 'resize', () => {
      engine.resize();
      request();
    });
    listen(dialog, 'close', () => {
      listeners.abort();
      cancelAnimationFrame(playing);
      engine.dispose();
      renderer?.domElement.remove();
      stage.classList.remove('grabbing');
      const back = atBack();
      onExit(closed ? (back ? doc.pages.length - 1 : frontIndex) : index, closed, back);
    });
    engine.resize();
    engine.setPage(index);
    labels();
    request();
  }
  return { open };
})();
