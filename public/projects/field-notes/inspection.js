(() => {
  "use strict";

  const viewer = document.getElementById("inspection");
  const stage = document.getElementById("inspectionStage");
  const model = document.getElementById("folioSolid");
  const fit = document.getElementById("modelFit");
  const book = document.getElementById("book");
  const trigger = document.getElementById("inspectToggle");
  const coverButton = document.getElementById("inspectCase");
  const previousPage = document.getElementById("inspectPrev");
  const nextPage = document.getElementById("inspectNext");
  const position = document.getElementById("inspectPosition");
  const reverseButton = document.getElementById("inspectReverse");
  const shadow = stage.querySelector(".table-shadow");
  let orbit = null;
  let latestFrame = null;
  let layout = null;

  function measure() {
    if (!viewer.open) return;
    layout = {
      camera: parseFloat(getComputedStyle(stage).perspective),
      halfWidth: stage.clientWidth * .48,
      halfHeight: stage.clientHeight * .48,
      // Include the clip, paper tabs and the ribbon projecting past the boards.
      x: model.offsetWidth * .565,
      y: model.offsetHeight * .575,
      z: model.offsetWidth * (model.classList.contains("is-closed") ? .052 : .02)
    };
    if (latestFrame) updateView(latestFrame);
  }

  function updateView(frame) {
    latestFrame = frame;
    if (!layout) return;
    const m = frame.matrix;
    const {camera, halfWidth, halfHeight, x, y, z} = layout;
    // Fit the projected bounding box even when the spread is rolled upright.
    // In perspective, screenX = scale * x / (1 - scale * z / camera).
    let scale = 1;
    for (const cx of [-x, x]) {
      for (const cy of [-y, y]) {
        for (const cz of [-z, z]) {
          const px = cx * m[0] + cy * m[4] + cz * m[8];
          const py = cx * m[1] + cy * m[5] + cz * m[9];
          const pz = cx * m[2] + cy * m[6] + cz * m[10];
          const xLimit = Math.abs(px) / halfWidth + pz / camera;
          const yLimit = Math.abs(py) / halfHeight + pz / camera;
          scale = Math.min(scale, 1 / Math.max(1, xLimit, yLimit));
        }
      }
    }
    fit.style.transform = "scale3d(" + [scale, scale, scale].join(",") + ")";
    window.FolioVolume.light(model, m);
    const narrowing = .32 + .68 * Math.abs(frame.frontFacing);
    const closed = model.classList.contains("is-closed");
    shadow.style.transform = "translateX(-50%) scaleX(" + (narrowing * (closed ? .64 : 1)) + ")";
    const targetLabel = frame.frontFacing < -.1 ? "Show front" : "Show back";
    if (reverseButton.textContent !== targetLabel) reverseButton.textContent = targetLabel;
  }

  function mountBook() {
    window.FolioVolume.mount(model, book);
    const closed = book.classList.contains("closed");
    const spread = Number(book.dataset.spread);
    const count = Number(book.dataset.spreadCount);
    coverButton.querySelector("span").textContent = closed ? "Open book" : "Close book";
    previousPage.disabled = closed || spread === 0;
    nextPage.disabled = !closed && spread + 1 === count;
    const chapter = document.createElement("span");
    chapter.className = "inspect-chapter";
    chapter.textContent = document.getElementById("pageTitle").textContent;
    position.replaceChildren(chapter, String(closed ? 0 : spread + 1).padStart(2, "0") + " / " + String(count).padStart(2, "0"));
    measure();
  }

  function turnSpread(direction) {
    if ((direction < 0 ? previousPage : nextPage).disabled) return;
    const previous = model.querySelector(".volume-printing > .volume-skin");
    book.dispatchEvent(new CustomEvent("folio:turn-spread", {detail: direction}));
    mountBook();
    if (previous) window.FolioVolume.turn(model, previous, direction);
  }

  previousPage.addEventListener("click", () => turnSpread(-1));
  nextPage.addEventListener("click", () => turnSpread(1));

  function enter() {
    if (viewer.open || document.getElementById("panel").open) return;
    book.dispatchEvent(new Event("folio:inspect"));
    viewer.showModal();
    mountBook();
    orbit = window.FolioOrbit.create(stage, model, {onChange: updateView});
    stage.focus({preventScroll:true});
    orbit.view(-30, 17, -4, false);
  }

  trigger.addEventListener("click", enter);
  document.getElementById("inspectExit").addEventListener("click", () => viewer.close());
  document.getElementById("inspectHome").addEventListener("click", () => orbit?.reset(true));
  reverseButton.addEventListener("click", () => {
    const front = (latestFrame?.frontFacing ?? 1) >= -.1;
    if (front) orbit?.view(166, 10, -3);
    else orbit?.reset(true);
  });
  coverButton.addEventListener("click", () => {
    book.dispatchEvent(new Event("folio:toggle-case"));
    mountBook();
  });
  viewer.addEventListener("close", () => {
    orbit?.destroy();
    orbit = null;
    window.FolioVolume.unmount(model);
    latestFrame = null;
    layout = null;
    fit.style.removeProperty("transform");
    if (!location.hash.startsWith("#card/")) trigger.focus({preventScroll:true});
  });
  viewer.addEventListener("keydown", event => {
    if (event.ctrlKey || event.altKey || event.metaKey || !orbit) return;
    const step = event.shiftKey ? 30 : 12;
    const keys = {
      ArrowLeft: [-step, 0, 0], ArrowRight: [step, 0, 0],
      ArrowUp: [0, step, 0], ArrowDown: [0, -step, 0],
      q: [0, 0, -step], e: [0, 0, step]
    };
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === "PageDown" || key === "PageUp") turnSpread(key === "PageDown" ? 1 : -1);
    else if (key === "Home") orbit.reset(true);
    else if (keys[key]) orbit.rotate(...keys[key]);
    else return;
    event.preventDefault();
    event.stopPropagation();
  });

  new ResizeObserver(measure).observe(stage);
})();
