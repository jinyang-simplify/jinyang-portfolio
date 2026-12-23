(() => {
  "use strict";

  const edges = ["left", "right", "head", "tail"];
  const inserts = [".index-peek", ".sample-peek", ".bookmark", ".loose-marker", ".tabs"];

  function element(className) {
    const node = document.createElement("div");
    node.className = className;
    return node;
  }

  // The inspection surface is a passive impression of the current reading spread.
  // Keep the original DOM in the reader so focus, page state and handlers survive.
  function impression(source) {
    const copy = source.cloneNode(true);
    for (const node of [copy, ...copy.querySelectorAll("[id],[data-action],button,a,[tabindex]")]) {
      node.removeAttribute("id");
      node.removeAttribute("data-action");
      if (node.matches("button,a,[tabindex]")) node.tabIndex = -1;
      if (node.matches("a[data-card]")) node.draggable = false;
    }
    return copy;
  }

  function coverSkin(book, closedFront) {
    const frame = element("volume-cover-frame");
    if (closedFront) frame.classList.add("volume-single-cover");
    const cover = impression(book.querySelector(".front-cover"));
    cover.inert = true;
    frame.append(cover);
    return frame;
  }

  function panel(kind, exteriorClass = "") {
    const solid = element("volume-layer volume-" + kind);
    const top = element("volume-plane volume-up");
    const bottom = element("volume-plane volume-down " + exteriorClass);
    solid.append(top, bottom);
    for (const side of edges) solid.append(element("volume-edge volume-edge-" + side));
    return {solid, top, bottom};
  }

  function paperSkin(book) {
    const skin = element("volume-skin");
    for (const node of book.children) {
      if (!node.matches(".under-sheet,.page-stack,.leaf,.gutter,.binder")) continue;
      const print = impression(node);
      print.removeAttribute("inert");
      skin.append(print);
    }
    return skin;
  }

  function insertSkin(book, closed, reverse) {
    const plane = element("volume-inserts " + (reverse ? "volume-insert-back" : "volume-insert-front"));
    const skin = element("volume-skin volume-accessories");
    skin.inert = true;
    const selections = closed ? [".bookmark", ".tabs"] : inserts;
    for (const selector of selections) {
      const node = book.querySelector(selector);
      if (node) skin.append(impression(node));
    }
    // The metal handle overhangs the fore-edge; its underside is visible beyond the cloth.
    if (reverse && !closed) skin.append(impression(book.querySelector(".binder")));
    plane.append(skin);
    return plane;
  }

  function mount(model, book) {
    const closed = book.classList.contains("closed");
    model.classList.toggle("is-closed", closed);
    const rear = panel("lower-case", "volume-exterior");
    rear.bottom.append(element("volume-case-seam"), element("volume-case-mark"));
    const cutting = element("rear-paper-file");
    cutting.innerHTML = `<span class="rear-bookbinders-cut">
      <small>THE BINDERY COLUMN</small><b>Saving the deckle</b>
      <span>Hold a sheet to the light and the fibres show at its margin. Fold the proof along the grain. Leave the uneven edge long enough to turn again.</span>
    </span><span class="rear-pencil-slip">Keep this edge.</span><i class="rear-proof-clip"></i>`;
    rear.bottom.append(cutting);
    if (!closed) rear.bottom.append(coverSkin(book, false));

    const paper = panel("paper");
    const structure = [rear.solid, paper.solid, insertSkin(book, closed, false), insertSkin(book, closed, true)];
    if (closed) {
      const upper = panel("upper-case");
      upper.top.append(coverSkin(book, true));
      const spine = element("volume-bound-spine");
      const title = document.createElement("span");
      title.textContent = book.querySelector(".cover-label strong").textContent.trim();
      spine.append(title);
      structure.push(upper.solid, spine);
    } else {
      const printing = element("volume-printing");
      printing.append(paperSkin(book));
      structure.push(printing);
    }
    structure.forEach(part => part.setAttribute("aria-hidden", "true"));
    model.replaceChildren(...structure);
  }

  function turn(model, previous, direction) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !Element.prototype.animate) return;
    const current = model.querySelector(".volume-printing > .volume-skin");
    if (!current) return;
    const forward = direction > 0;
    const turningSide = forward ? ".right-page" : ".left-page";
    const receivingSide = forward ? ".left-page" : ".right-page";

    function printFace(className, source, side) {
      const face = element(className);
      const skin = element("volume-skin");
      skin.append(impression(source.querySelector(side)));
      face.append(skin);
      face.inert = true;
      face.setAttribute("aria-hidden", "true");
      return face;
    }
    const stationary = printFace("volume-stationary", previous, receivingSide);
    const sheet = element("volume-turn-sheet");
    sheet.inert = true;
    sheet.append(printFace("volume-turn-front", previous, turningSide),
                 printFace("volume-turn-back", current, receivingSide));
    model.append(stationary, sheet);
    const lift = "translateZ(calc(var(--volume-half) + .7px)) ";
    const animation = sheet.animate([
      {transform: lift + "rotateY(0deg)"},
      {transform: lift + "rotateY(" + (forward ? -180 : 180) + "deg)"}
    ], {duration: 590, easing: "cubic-bezier(.36,.06,.26,1)", fill: "forwards"});
    animation.onfinish = () => { stationary.remove(); sheet.remove(); animation.cancel(); };
  }

  function light(model, orientation) {
    // Transform each local normal into view coordinates and dot it with the desk lamp.
    const coefficients = orientation.m11 === undefined ? orientation : [
      orientation.m11, orientation.m12, orientation.m13, 0,
      orientation.m21, orientation.m22, orientation.m23, 0,
      orientation.m31, orientation.m32, orientation.m33
    ];
    const pairs = [["right","left"], ["tail","head"], ["front","back"]];
    pairs.forEach(([positive, negative], axis) => {
      const index = axis * 4;
      const x = coefficients[index], y = coefficients[index + 1], z = coefficients[index + 2];
      const length = Math.hypot(x, y, z) || 1;
      const lambert = (-.36 * x - .49 * y + .793 * z) / length;
      model.style.setProperty("--volume-light-" + positive, (.86 + .16 * lambert).toFixed(3));
      model.style.setProperty("--volume-light-" + negative, (.86 - .16 * lambert).toFixed(3));
    });
  }

  function unmount(model) {
    model.replaceChildren();
    model.classList.remove("is-closed");
  }

  window.FolioVolume = {mount, turn, light, unmount};
})();
