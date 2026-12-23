(() => {
  "use strict";

  const root = document.getElementById("cardPage");
  const book = document.getElementById("book");
  const works = window.FOLIO_WORKS;
  const readingTitle = document.title;
  const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const escape = value => String(value ?? "").replace(/[&<>"']/g, char => entities[char]);
  const imageSource = work => 'assets/' + encodeURIComponent(work.file);
  const narrow = matchMedia("(max-width: 600px)");

  const cards = {
    herbpress: {
      work: 1, section: "Garden cutting",
      note: "The painter left the stem a way through the border. I folded this column beside the color samples so I could find that little gap again.",
      caption: "A garden column illustrated with a detail of the flowering heath"
    },
    moonpress: {
      work: 2, section: "Observatory cutting",
      note: "The first time I looked, the two moons seemed identical. I pencilled a tick beside the same dark patch in each print and kept the evening column with the exposure dates.",
      caption: "An evening column with the two photographs printed side by side"
    },
    press: {
      title: "At the waterline", subtitle: "The Field Gazette", section: "Press clipping",
      note: "I kept this proof for the narrow band of water beneath the pines. The printer used the same ink for mountain and lake. Only the direction of the marks changes. A strip of blue tape still holds the top where I folded it into the book.",
      caption: "A torn proof, with a detail from the folio’s mountain stamp",
      fields: [["Imprint", "Field Folio"], ["Issue", "Proof no. 3"], ["Process", "Illustrated letterpress study"]]
    },
    luna: {
      title: "Lunar register", subtitle: "Lunar Relief", section: "Frontispiece",
      note: "Start at the rim and work inward. Short arcs gather around the craters. Across the lunar seas the lines fall farther apart, letting the indigo of the sheet show through.",
      caption: "Ivory linework on an indigo ground",
      fields: [["Entry", "001"], ["Artist", "Field Folio"], ["Medium", "Digital line drawing"]]
    },
    stamp: {
      title: "Mountain stamp", subtitle: "Pines by the lake", section: "Paper ephemera",
      note: "A ridge, a stand of pines and a lake fit inside a fingertip of paper. Follow the lines down the slope. At the water they settle into a few level strokes.",
      caption: "A decorative stamp from the folio, marked 5",
      fields: [["Motif", "Alpine landscape"], ["Ink", "Sage green on ivory"], ["Design", "Field Folio"]]
    },
    specimen: {
      title: "Branching study", section: "Specimen detail", work: 0,
      note: "In the round window, follow a pale edge up to the first fork. Then look back along the blue space between the fronds. It narrows to a point of its own."
    },
    palette: {
      title: "Botanical palette", section: "Color study", work: 1,
      note: "Rose sits in small pools at the tips of the plant. The soft green runs the whole length of the stem. Set beside them, a scrap of warm ivory stands for the vellum itself."
    },
    exposures: {
      title: "Exposure log", section: "Photographic record", work: 2,
      note: "Choose a dark patch on the left-hand moon and find it again on the right. Moving your eye between the two prints makes the slight shift in its position easier to see."
    }
  };
  for (const [id, article] of Object.entries(window.FolioStudyPress)) {
    Object.assign(cards[id], article, {subtitle: article.masthead});
  }

  const isCard = id => Object.hasOwn(cards, id);
  const sourceOf = id => {
    const card = cards[id];
    const chapter = works[card.work]?.id || "frontispiece";
    const onPlate = card.columns || id === "luna" || id === "stamp";
    return chapter + (onPlate && narrow.matches ? "-plate" : "");
  };

  function readingHash(value) {
    const hash = String(value || "").replace(/^#/, "");
    const chapter = hash.replace(/-plate$/, "");
    if (chapter === "frontispiece" || works.some(work => work.id === chapter)) return hash;
    return "";
  }

  function currentOrigin(id) {
    const activeTab = book.querySelector(".tab[aria-current=true]");
    const index = activeTab ? Number(activeTab.dataset.index) : -1;
    const chapter = index === 0 ? "frontispiece" : works[index - 1]?.id;
    if (!chapter) return readingHash(location.hash) || sourceOf(id);
    return chapter + (narrow.matches && book.classList.contains("show-right") ? "-plate" : "");
  }

  function href(id, from) {
    if (!isCard(id)) return "#frontispiece";
    return "#card/" + id + "?from=" + encodeURIComponent(readingHash(from) || currentOrigin(id));
  }
  window.FolioCards = { href };

  function parseRoute() {
    const [path, params] = location.hash.slice(1).split("?");
    if (!path.startsWith("card/")) return null;
    const id = path.slice(5);
    if (!isCard(id)) return null;
    const from = readingHash(new URLSearchParams(params).get("from")) || sourceOf(id);
    return { id, from };
  }

  function image(work, alt, className = "") {
    return `<img class="${className}" src="${escape(imageSource(work))}" alt="${escape(alt)}" draggable="false">`;
  }

  function figure(id, card, work) {
    let content;
    if (card.columns) {
      content = `<div class="archive-print-holder">
        <div class="archive-news-sheet">
          <div class="archive-news-mast">${escape(card.masthead)}</div>
          <div class="archive-news-edition">${escape(card.edition)}</div>
          <h2>${escape(card.title)}</h2>
          <div class="archive-news-illustration">${image(work,work.alt)}</div>
          <div class="archive-news-columns">${card.columns.map(column => `<p>${escape(column)}</p>`).join("")}</div>
        </div><i class="archive-proof-fastener" aria-hidden="true"></i></div>`;
    } else if (id === "press") {
      content = '<div class="press-proof">' + document.getElementById("pressFragment").innerHTML + '<span class="press-tape" aria-hidden="true"></span></div>';
    } else if (id === "luna") {
      content = '<div class="archive-orbit"><div class="archive-luna-art" role="img" aria-label="A drawing of the moon in fine ivory lines on indigo"></div></div>';
    } else if (id === "stamp") {
      content = '<div class="archive-stamp-art" role="img" aria-label="A perforated sage-green stamp showing pine trees, mountains and a lake"></div>';
    } else {
      content = image(work, work.alt, "archive-source");
      if (id === "specimen") {
        content += `<div class="archive-loupe">${image(work, "Magnified detail of the branching fronds")}</div>`;
      }
    }
    const caption = card.caption || work.shortTitle || work.title;
    return `<figure class="archive-figure archive-figure-${id}">
      <div class="archive-mount">${content}</div><figcaption>${escape(caption)}</figcaption></figure>`;
  }

  function sourceLink(url, label) {
    if (!url || !/^https?:\/\//i.test(url)) return escape(label);
    return `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(label)} ↗</a>`;
  }

  function catalogue(card, work) {
    const fields = card.fields || (card.columns
      ? [["Imprint", card.masthead], ["Edition", card.edition], ["Illustration", work.shortTitle || work.title], ["Artist", work.artist]]
      : [["Artist", work.artist], ["Date", work.date], ["Medium", work.medium]]);
    const rows = fields.filter(([,value]) => value).map(([key,value]) =>
      `<div><dt>${escape(key)}</dt><dd>${escape(value)}</dd></div>`);
    if (work) {
      const credits = [sourceLink(work.sourceUrl, work.sourceLabel), sourceLink(work.licenseUrl, work.licenseLabel)].filter(Boolean);
      if (credits.length) rows.push(`<div><dt>Source</dt><dd>${credits.join(" · ")}</dd></div>`);
    }
    return `<dl class="archive-catalogue">${rows.join("")}</dl>`;
  }

  function annotations(id, work) {
    if (id === "palette") {
      const colors = (work.chapter.palette || []).filter(color => /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(color));
      return `<ul class="archive-swatches" aria-label="Color swatches from the plate">${colors.map(color =>
        `<li><i style="background-color:${color}"></i><span>${color.toUpperCase()}</span></li>`).join("")}</ul>`;
    }
    if (id === "exposures") {
      return `<dl class="archive-dates">${(work.chapter.dates || []).map(entry =>
        `<div><dt>${escape(entry.label)}</dt><dd>${escape(entry.value)}</dd></div>`).join("")}</dl>`;
    }
    return "";
  }

  let current = null;
  let pendingEntry = null;

  function show(route) {
    const card = cards[route.id];
    const work = works[card.work];
    const subtitle = card.subtitle || (route.id === "palette" ? work.chapter.paletteLabel : "");
    document.body.classList.add("viewing-card");
    root.hidden = false;
    root.innerHTML = `<nav class="archive-nav" aria-label="Card navigation">
      <a class="archive-return" data-return-card href="#${escape(route.from)}"><span aria-hidden="true">←</span> Back to book</a>
      <span class="archive-collection">Field Notes <i>Field Folio</i></span>
    </nav>
    <article class="archive-sheet">
      ${figure(route.id, card, work)}
      <section class="archive-entry" aria-labelledby="archive-title">
        <p class="archive-section">${escape(card.section)}</p>
        <h1 tabindex="-1" id="archive-title">${escape(card.title)}</h1>
        ${subtitle ? `<p class="archive-subtitle">${escape(subtitle)}</p>` : ""}
        <p class="archive-note">${escape(card.note)}</p>
        ${annotations(route.id, work)}
        ${catalogue(card, work)}
      </section>
    </article>`;
    document.title = card.title + " · " + readingTitle;
    if (pendingEntry === location.hash) {
      // A marked entry has a real book page immediately behind it in browser history.
      try { history.replaceState({ ...history.state, folioCardEntry: location.hash }, ""); } catch {}
    }
    pendingEntry = null;
    current = route;
    window.scrollTo(0, 0);
    root.querySelector("h1").focus({preventScroll: true});
  }

  function sync() {
    const route = parseRoute();
    if (!route && location.hash.startsWith("#card/")) {
      location.replace("#frontispiece");
      return;
    }
    if (route) {
      if (!current || current.id !== route.id || current.from !== route.from) show(route);
    } else if (current) {
      const previous = current;
      root.hidden = true;
      root.replaceChildren();
      document.body.classList.remove("viewing-card");
      document.title = readingTitle;
      current = null;
      window.scrollTo(0, 0);
      const selector = `a[data-card="${previous.id}"]`;
      const origin = [...book.querySelectorAll(selector)].find(link => !link.closest("[inert]") && link.getClientRects().length);
      if (origin) origin.focus({preventScroll:true});
    }
  }

  function updateTarget(event) {
    const anchor = event.target.closest?.("a[data-card]");
    if (!anchor || !isCard(anchor.dataset.card)) return null;
    if (!book.contains(anchor) && !anchor.closest("#folioSolid .volume-printing")) return null;
    anchor.setAttribute("href", href(anchor.dataset.card));
    return anchor;
  }

  document.addEventListener("focusin", updateTarget);
  document.addEventListener("contextmenu", updateTarget);
  document.addEventListener("pointerdown", updateTarget);
  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    const anchor = updateTarget(event);
    if (anchor) {
      const origin = currentOrigin(anchor.dataset.card);
      if (location.hash !== "#" + origin) {
        // The first visit may have no fragment. Give its history entry the
        // exact leaf before the browser follows this ordinary fragment link.
        try { history.replaceState(history.state, "", "#" + origin); } catch {}
      }
      pendingEntry = anchor.getAttribute("href");
      if (anchor.closest("#folioSolid .volume-printing")) document.getElementById("inspection").close();
    } else if (current && event.target.closest?.("[data-return-card]") && history.state?.folioCardEntry === location.hash) {
      event.preventDefault();
      history.back();
    }
  });
  window.addEventListener("hashchange", sync);
  sync();
})();
