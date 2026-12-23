(() => {
  "use strict";
  const works = window.FOLIO_WORKS;
  const chapters = [
    { id: "frontispiece", title: "Frontispiece", workTitle: "Lunar Relief", image: "moon.png" },
    ...works.map(work => ({
      id: work.id,
      title: work.chapter.english.join(" "),
      workTitle: work.shortTitle || work.title,
      image: work.file
    }))
  ];
  const panel = document.getElementById("panel");
  const panelBody = document.getElementById("panelBody");
  const book = document.getElementById("book");
  const leftPage = document.getElementById("leftPage");
  const rightPage = document.getElementById("rightPage");
  const turnRoot = document.getElementById("turnRoot");
  const frontCover = document.getElementById("frontCover");
  const narrow = matchMedia("(max-width: 600px)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const roman = ["I", "II", "III", "IV"];
  const lastPage = chapters.length * 2 - 1;
  const state = { page: 0, closed: false, focused: false, art: 0 };
  let animation = null;
  let drag = null;
  let suppressBookClick = false;

  const esc = value => String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
  const pad = value => String(value).padStart(2,"0");
  const spread = () => Math.floor(state.page / 2);

  const titlePage = `
    <div class="ledger-underlay" aria-hidden="true"></div>
    <span class="title-insert" aria-hidden="true"></span>
    <span class="fern-paper" aria-hidden="true"></span>
    <div class="paper-head"><span>FIELD FOLIO</span><span>VOL. I</span></div>
    <div class="intro-index">NATURAL HISTORY</div>
    <h1 class="front-title" lang="en"><span>Field</span><em>Notes.</em></h1>
    <a class="press-fragment card-hotspot" data-card="press" href="#card/press?from=frontispiece" aria-label="Unfold the newspaper clipping, At the waterline">
      <span class="press-liner" aria-hidden="true"></span>
      ${document.getElementById("pressFragment").innerHTML}
      <span class="press-tape" aria-hidden="true"></span>
    </a>
    <h2 class="front-subtitle">On close looking</h2>
    <p class="intro-note">Seaweed, heather and the moon, collected on paper.</p>
    <img class="fern-slip" src="assets/fern.png" alt="A fern frond printed in blue ink" draggable="false">
    <span class="plant-tape"></span><span class="fern-hand hand">Fern</span>
    <span class="fern-pencil-slip"><i aria-hidden="true"></i>Keep the tip<br>intact.</span>
    <a class="working-note card-hotspot" data-card="exposures" href="#card/exposures?from=frontispiece" aria-label="Compare the two moons in the exposure log">
      <span>Compare the two moons.</span><small>Exposure log ↗</small>
    </a>
    <button class="mobile-mini" data-action="next" aria-label="Turn to the frontispiece illustration"><img src="assets/moon.png" alt=""></button>
    <span class="folio-page">— &nbsp; i &nbsp; —</span>`;
  const frontPlate = `
    <div class="art-board">
      <span class="grid-scrap" aria-hidden="true"></span>
      <aside class="observer-cutting" aria-hidden="true">
        <div class="observer-paper">
          <span class="observer-dateline"><b>Evening Science</b><i>Observation column</i></span>
          <strong>Watching the limb</strong>
          <div class="observer-columns">
            <p>Begin at the outer edge of the disc. The lit rim gives the eye a clean line to follow before the darker patches come into view. Make one light mark for the curve, then set down the largest patch beside it.</p>
            <p>A little paper left bare is enough for the brightest ground. Keep the pencil moving lightly across the plain. A few well-placed arcs hold the form more surely than a field of even grey.</p>
          </div>
          <div class="observer-profile"><i></i><span>Fig. B. &nbsp; Profile of the rim.</span></div>
        </div>
      </aside>
      <span class="moon-test-strip" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
      <a class="catalog-slip card-hotspot" data-card="luna" href="#card/luna?from=frontispiece-plate" aria-label="Open the lunar register card"><div class="reg-header"><span>PLATE REGISTER</span><span>001</span></div><span class="reg-hand">Moon</span><div class="reg-footer"><span>Subject</span><span>Lunar study ↗</span></div></a>
      <button class="lunar-plate" data-action="art" data-index="0" aria-label="View the lunar illustration and its plate notes">
        <span class="plate-top"><span>FIG. 01</span><span>LUNAR STUDY</span></span>
        <span class="axis"></span><span class="plate-orbit"><img class="moon-art" src="assets/moon.png" alt="Fine ivory lines trace the moon’s craters on indigo paper." draggable="false"></span>
        <span class="plate-legend">Lunar Relief<small>A STUDY IN LINE</small></span>
      </button>
      <span class="tape plate-tape"></span><span class="plate-clasp" aria-hidden="true"><i></i><b></b></span><span class="paperclip"></span>
      <a class="plate-note card-hotspot" data-card="luna" href="#card/luna?from=frontispiece-plate" aria-label="Read the lunar register card"><span class="hand">Fig. 1 — The Moon</span><small>Register card ↗</small></a>
      <a class="limb-memo card-hotspot" data-card="luna" href="#card/luna?from=frontispiece-plate" aria-label="Read the lunar register, start at the rim"><span>Start at the rim,</span><span>then shade.</span><i aria-hidden="true"></i></a>
      <a class="postage card-hotspot" data-card="stamp" href="#card/stamp?from=frontispiece-plate" aria-label="Open the mountain stamp" title="View the mountain stamp"><img src="assets/stamp.png" alt="Green mountain stamp" draggable="false"></a><span class="postmark" aria-hidden="true">FOLIO<br>✧<br>ARCHIVE</span>
      <button class="plate-view" data-action="art" data-index="0">View plate ↗</button><span class="folio-page">— &nbsp; ii &nbsp; —</span>
    </div>`;

  function markup(chapter, side) {
    if (chapter === 0) return side === "left" ? titlePage : frontPlate;
    return window.renderStudy(chapter,side);
  }

  function render() {
    const chapter = spread();
    book.dataset.spread = String(chapter);
    book.dataset.spreadCount = String(chapters.length);
    leftPage.innerHTML = markup(chapter,"left");
    rightPage.innerHTML = markup(chapter,"right");
    book.classList.toggle("show-right",narrow.matches && state.page % 2 === 1);
    book.classList.toggle("closed",state.closed);
    book.classList.toggle("single-view",narrow.matches && !state.closed);
    book.classList.toggle("opening-spread",chapter === 0);
    leftPage.inert = state.closed || (narrow.matches && state.page % 2 === 1);
    rightPage.inert = state.closed || (narrow.matches && state.page % 2 === 0);
    frontCover.inert = !state.closed;
    document.querySelector(".corner-prev").hidden = state.closed || chapter === 0;
    document.querySelector(".corner-next").hidden = state.closed || chapter === chapters.length - 1;
    document.getElementById("pageTitle").textContent = state.closed ? "Cover" : chapters[chapter].title;
    document.getElementById("currentNum").textContent = state.closed ? "00" : pad(narrow.matches ? state.page + 1 : chapter + 1);
    document.getElementById("totalNum").textContent = pad(narrow.matches ? lastPage + 1 : chapters.length);
    document.getElementById("coverText").textContent = state.closed ? "Open book" : "Close book";
    document.getElementById("prev").disabled = state.closed;
    document.getElementById("prev").setAttribute("aria-label",state.page === 0 ? "Back to cover" : "Previous page");
    document.getElementById("next").disabled = !state.closed && (narrow.matches ? state.page === lastPage : chapter === chapters.length - 1);
    document.getElementById("next").setAttribute("aria-label",state.closed ? "Open book" : "Next page");
    document.querySelectorAll(".tab").forEach((tab,i) => tab.setAttribute("aria-current",!state.closed && i === chapter ? "true" : "false"));
  }

  function recordPosition() {
    const hash = state.closed ? "cover" : chapters[spread()].id + (narrow.matches && state.page % 2 ? "-plate" : "");
    try { history.replaceState(null,"","#" + hash); } catch { /* file previews can restrict the history API */ }
  }
  function stopTurn() {
    if (animation) { animation.onfinish = null; animation.cancel(); animation = null; }
    turnRoot.replaceChildren();
  }
  function readPosition() {
    if (location.hash.startsWith("#card/")) return;
    cancelDrag();
    stopTurn();
    const hash = location.hash.slice(1);
    state.closed = hash === "cover";
    const id = hash.replace(/-plate$/,"");
    const index = chapters.findIndex(c => c.id === id);
    state.page = Math.max(0,index) * 2 + (index >= 0 && narrow.matches && hash.endsWith("-plate") ? 1 : 0);
    render();
  }
  function cover() {
    cancelDrag();
    stopTurn();
    state.closed = !state.closed;
    render();
    recordPosition();
  }
  function goTo(page, animate = true, held = false) {
    if (!held) cancelDrag();
    if (!Number.isInteger(page) || page < 0 || page > lastPage) return;
    if (!narrow.matches) page -= page % 2;
    const previous = state.page;
    const oldChapter = spread();
    const wasClosed = state.closed;
    stopTurn();
    state.page = page;
    state.closed = false;
    render();
    if (!held) recordPosition();
    if (previous === page || wasClosed || !animate || reduced.matches || !Element.prototype.animate) return;
    const forward = page > previous;
    const single = narrow.matches;
    const sheet = document.createElement("div");
    sheet.className = "turn-sheet" + (forward ? "" : " backwards");
    sheet.inert = true;
    const oldSide = single ? (previous % 2 ? "right" : "left") : (forward ? "right" : "left");
    const newSide = forward ? "left" : "right";
    sheet.innerHTML = '<div class="turn-face">' + markup(oldChapter,oldSide) + '</div>';
    if (single) {
      sheet.style.left = page % 2 ? "50%" : "1.45%";
      sheet.style.transformOrigin = forward ? "left center" : "right center";
    } else {
      sheet.innerHTML += '<div class="turn-face back">' + markup(spread(),newSide) + '</div>';
      (forward ? leftPage : rightPage).innerHTML = markup(oldChapter,newSide);
    }
    turnRoot.append(sheet);
    const direction = forward ? -1 : 1;
    animation = sheet.animate([
      { transform:"rotateY(0deg)", opacity:1 },
      { transform:"rotateY(" + (direction * (single ? 45 : 90)) + "deg)", opacity:1, offset:.50 },
      { transform:"rotateY(" + (direction * (single ? 90 : 179.9)) + "deg)", opacity:single ? .28 : 1 }
    ],{duration:single ? 440 : 690,easing:"cubic-bezier(.37,.04,.24,1)",fill:"forwards"});
    if (held) { animation.pause(); animation.currentTime = 0; }
    animation.onfinish = () => { stopTurn(); render(); };
  }
  function step(direction) {
    cancelDrag();
    if (state.closed) { if (direction > 0) cover(); return; }
    if (state.page === 0 && direction < 0) { cover(); return; }
    goTo(state.page + direction * (narrow.matches ? 1 : 2));
  }

  function showPanel(mode, html) {
    panel.dataset.panel = mode;
    panelBody.innerHTML = html;
    if (!panel.open) panel.showModal();
    panel.scrollTop = 0;
    panel.querySelector(".close-panel").focus({preventScroll:true});
  }
  function indexPanel() {
    const rows = chapters.map((c,i) => `<button class="index-row" data-action="jump" data-index="${i}"><small>${pad(i+1)}</small><img class="${i === 0 ? "lunar-thumb" : ""}" src="assets/${esc(c.image)}" alt=""><span><strong>${esc(c.title)}</strong><em>${esc(c.workTitle)}</em></span><span class="row-arrow" aria-hidden="true">→</span></button>`).join("");
    showPanel("index",'<p class="dialog-kicker">NATURAL HISTORY &nbsp; / &nbsp; VOL. I</p><h2 id="panelTitle">Contents</h2><div class="index-list">'+rows+'</div>');
  }
  function sourceLink(url, label) {
    if (!label) return "";
    if (!url || !/^https?:\/\//i.test(url)) return esc(label);
    return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;
  }

  function aboutPanel() {
    const credits = works.map(work =>
      `<li><i>${esc(work.shortTitle || work.title)}</i> · ${sourceLink(work.sourceUrl, work.sourceLabel)} · ${sourceLink(work.licenseUrl, work.licenseLabel)}</li>`
    ).join("");
    showPanel("about",`<p class="dialog-kicker">COLOPHON &nbsp; / &nbsp; VOL. I</p><h2 id="panelTitle">About this book</h2>
      <p class="about-p">Each of these artists found a different way to put nature on paper. Atkins laid seaweed against a light-sensitive sheet. Redouté drew a sprig in flower. Rutherfurd turned a camera on the full moon and came back nearly three months later for a second look.</p>
      <p class="about-p">Drag or swipe sideways to turn a page, or use the arrow keys. The tabs lead to each study. Select a plate for a closer look, or a loose card to read its notes. Choose “Rotate book” to see the binding.</p>
      <ul class="rights-list"><li>Plate sources and permissions</li>${credits}
      <li>The notes, moon and fern illustrations, paper textures and postage stamp were made for this edition and may be used commercially with the template.</li><li>Cormorant Garamond and La Belle Aurore are used under the SIL Open Font License.</li></ul>`);
  }
  function artInfo(index) {
    if (!index) return {
      file: "moon.png",
      title: "Lunar Relief",
      artist: "Field Folio",
      medium: "Digital line drawing",
      text: "Short arcs pick out the crater rims. Where the strokes draw closer together, the lunar plains darken. A ring of tiny divisions leaves a little space between this imagined moon and the edge of the plate.",
      alt: "An imagined lunar surface drawn in fine ivory lines on indigo.",
      origin: "Drawn for this edition"
    };
    return works[index-1];
  }
  function artPanel(index) {
    const art = artInfo(index);
    if (!art) return;
    state.art = index;
    const title = art.shortTitle || art.title;
    const fields = [["Artist",art.artist],["Medium",art.medium],...(index ? [["Date",art.date],["Accession",art.accession]] : [["Origin",art.origin]])];
    const links = index ? `<div class="source-links">${sourceLink(art.sourceUrl, art.sourceLabel)} ${sourceLink(art.licenseUrl, art.licenseLabel)}</div>` : "";
    showPanel("art",`<div class="detail-layout"><div class="detail-frame" ${!index ? 'style="background:#2b3e60 url(assets/ink-indigo.jpg) center/330px"' : ""}><img src="assets/${esc(art.file)}" alt="${esc(art.alt)}"><button class="zoom-trigger" data-action="zoom">Enlarge image +</button></div>
    <section><p class="dialog-kicker">${index ? "PLATE NOTES &nbsp; / &nbsp;" + pad(index) : "FRONTISPIECE"}</p><h2 id="panelTitle">${esc(title)}</h2>
    <p class="detail-prose">${esc(art.text)}</p><dl class="detail-meta">${fields.filter(([,v]) => v).map(([k,v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>${links}</section></div>`);
  }
  function zoomPanel() {
    const art = artInfo(state.art);
    showPanel("zoom",`<button class="zoom-back" data-action="art" data-index="${state.art}">← Back to plate notes</button><h2 id="panelTitle" style="font-size:18px">${esc(art.shortTitle || art.title)} · Detail</h2><div class="zoom-view" tabindex="0" aria-label="Scroll to explore the enlarged image"><img src="assets/${esc(art.file)}" alt="${esc(art.alt)}"></div>`);
  }

  document.getElementById("tabs").innerHTML = chapters.map((c,i) => `<button type="button" class="tab" data-action="jump" data-index="${i}" aria-label="Turn to ${esc(c.title)}" title="${esc(c.title)}">${roman[i]}</button>`).join("");
  document.addEventListener("click", event => {
    const button = event.target.closest("[data-action]");
    if (!button || button.disabled) return;
    const action = button.dataset.action;
    const index = Number(button.dataset.index || 0);
    if (action === "home") { event.preventDefault(); goTo(0); }
    if (action === "prev" || action === "next") step(action === "next" ? 1 : -1);
    if (action === "cover") cover();
    if (action === "jump") { if (panel.open) panel.close(); goTo(index*2); }
    if (action === "art") artPanel(index);
    if (action === "index") indexPanel();
    if (action === "about") aboutPanel();
    if (action === "zoom") zoomPanel();
    if (action === "dismiss") panel.close();
    if (action === "focus") {
      state.focused = !state.focused;
      document.body.classList.toggle("focused",state.focused);
      button.setAttribute("aria-pressed",String(state.focused));
      const label = state.focused ? "Exit focus" : "Focus mode";
      button.setAttribute("aria-label",label);
      button.title = label;
      document.getElementById("focusText").textContent = label;
    }
  });
  panel.addEventListener("click", e => { if (e.target === panel) panel.close(); });
  document.addEventListener("keydown",e => {
    if (e.altKey || e.ctrlKey || e.metaKey || panel.open || location.hash.startsWith("#card/") || document.getElementById("inspection").open) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); step(e.key === "ArrowRight" ? 1 : -1); }
    if (e.key === "Escape" && state.focused) document.querySelector(".focus-control").click();
  });

  function finishDrag() {
    const gesture = drag;
    drag = null;
    book.classList.remove("turn-pending", "dragging");
    if (gesture && book.hasPointerCapture(gesture.id)) book.releasePointerCapture(gesture.id);
    return gesture;
  }

  function cancelDrag() {
    if (!drag) return;
    const gesture = finishDrag();
    if (gesture.turn && gesture.turn === animation) {
      stopTurn();
      state.page = gesture.origin;
      render();
    }
  }

  // Leave taps on artwork, index cards and corners alone. Only a horizontal
  // drag captures the pointer, so taps keep their normal link/button behavior.
  book.addEventListener("pointerdown", event => {
    suppressBookClick = false;
    if (!event.isPrimary) { cancelDrag(); return; }
    if (event.button !== 0 || panel.open || location.hash.startsWith("#card/")) return;
    const surface = event.target.closest(".leaf, .corner, .front-cover");
    if (!surface) return;
    cancelDrag();
    const fixedDirection = surface.classList.contains("corner")
      ? (surface.dataset.action === "next" ? 1 : -1) : 0;
    const pageWidth = state.closed ? frontCover.offsetWidth : rightPage.offsetWidth;
    drag = {
      id: event.pointerId, x: event.clientX, y: event.clientY, origin: state.page,
      width: Math.max(1, pageWidth), fixedDirection, direction: 0, turn: null
    };
    book.classList.add("turn-pending");
  });
  book.addEventListener("dragstart", event => { if (drag) event.preventDefault(); });
  book.addEventListener("click", event => {
    if (!suppressBookClick || event.detail === 0) return;
    suppressBookClick = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  function trackDrag(event) {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.direction) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
      if (Math.abs(dy) >= Math.abs(dx)) {
        suppressBookClick = true;
        finishDrag();
        return;
      }
      drag.direction = drag.fixedDirection || (dx < 0 ? 1 : -1);
      suppressBookClick = true;
      book.classList.add("dragging");
      try { book.setPointerCapture(event.pointerId); } catch { /* Pointer may already be released. */ }
      const target = drag.origin + drag.direction * 2;
      if (!narrow.matches && !state.closed && !reduced.matches && event.pointerType !== "touch" &&
          target >= 0 && target <= lastPage && Element.prototype.animate) {
        goTo(target, true, true);
        drag.turn = animation;
      }
    }
    if (drag.turn && drag.turn === animation) {
      const progress = Math.max(0, Math.min(.998, -dx * drag.direction / (drag.width * 1.12)));
      drag.turn.currentTime = progress * Number(drag.turn.effect.getTiming().duration);
    }
    if (event.cancelable) event.preventDefault();
  }
  window.addEventListener("pointermove", trackDrag, {passive:false});
  window.addEventListener("pointerup", event => {
    if (!drag || drag.id !== event.pointerId) return;
    trackDrag(event);
    if (!drag) return;
    const gesture = finishDrag();
    if (!gesture.direction) return;
    const distance = (gesture.x - event.clientX) * gesture.direction;
    const commit = distance >= Math.max(24, Math.min(48, gesture.width * .11));
    if (!gesture.turn) {
      if (commit) step(gesture.direction);
      return;
    }
    if (gesture.turn !== animation) return;
    if (commit) {
      recordPosition();
      gesture.turn.play();
    } else {
      state.page = gesture.origin;
      gesture.turn.reverse();
    }
  });
  function losePointer(event) {
    if (drag?.id === event.pointerId) cancelDrag();
  }
  window.addEventListener("pointercancel", losePointer);
  // Touch starts with implicit capture on the original image or text node.
  // Its bubbling lostcapture describes the handoff to the book, not a cancel.
  book.addEventListener("lostpointercapture", event => {
    if (event.target === book) losePointer(event);
  });
  window.addEventListener("blur", cancelDrag);

  // Settle the reader before taking an impression of its spread for the model.
  book.addEventListener("folio:inspect", () => {
    cancelDrag();
    stopTurn();
    render();
  });
  book.addEventListener("folio:toggle-case", cover);
  book.addEventListener("folio:turn-spread", event => {
    const direction = event.detail;
    if (direction !== 1 && direction !== -1) return;
    if (state.closed) {
      if (direction === 1) cover();
      return;
    }
    goTo((spread() + direction) * 2, false);
  });
  window.addEventListener("hashchange",readPosition);
  narrow.addEventListener("change",() => {
    cancelDrag();
    stopTurn();
    if (!narrow.matches) state.page -= state.page%2;
    render();
    if (!location.hash.startsWith("#card/")) recordPosition();
  });
  const foreEdgeImage = document.querySelector(".sample-peek img");
  if (works.length) foreEdgeImage.src = "assets/" + works[works.length - 1].file;
  readPosition();
  if (!state.closed && !location.hash && !reduced.matches && !narrow.matches && frontCover.animate) {
    frontCover.animate([{transform:"rotateY(-38deg)"},{transform:"rotateY(-180deg)"}],{duration:900,easing:"cubic-bezier(.21,.76,.23,1)"});
  }
})();
