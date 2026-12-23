(() => {
  "use strict";

  const numbers = ['I', 'II', 'III'];
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, character => entities[character]);
  const imageSource = work => 'assets/' + escapeHTML(encodeURIComponent(work.file));
  const press = {
    herbpress: {
      title: 'A flower outside the frame', masthead: 'The Garden Column', edition: 'Flower & leaf',
      columns: ['The rule stops short of the stem. One pink sprig has grown beyond the upper edge of the picture.',
        'At the foot of the plant, the pencil is still visible. Look for the loose flower beneath the leaves.']
    },
    moonpress: {
      title: 'Two nights on one card', masthead: 'The Evening Observer', edition: 'Picture supplement',
      columns: ['The June moon stands to the left of its August companion. On the card the two are scarcely a finger’s breadth apart.',
        'Follow the dark bays from one disc to the next. Each view keeps a slightly different account of the same bright shore.']
    }
  };
  window.FolioStudyPress = press;

  function clippedColumn(id, work) {
    const item = press[id];
    return `<a class="study-column card-hotspot" data-card="${id}" href="#card/${id}?from=${encodeURIComponent(work.id)}-plate" aria-label="Unfold the newspaper clipping, ${escapeHTML(item.title)}">
      <span class="column-print"><small>${escapeHTML(item.edition)}</small><b>${escapeHTML(item.masthead)}</b>
        <strong>${escapeHTML(item.title)}</strong>
        <span class="column-body">${item.columns.map(line => `<span>${escapeHTML(line)}</span>`).join('')}</span>
      </span><i class="column-fastener" aria-hidden="true"></i>
    </a>`;
  }

  function plateEphemera(work) {
    if (work.chapter.motif === 'algae') {
      return '<aside class="specimen-margin"><span class="specimen-docket">Paper specimen</span><span class="frond-pencil">Trace the pale forks.</span><i class="docket-staple" aria-hidden="true"></i></aside>';
    }
    if (work.chapter.motif === 'erica') return clippedColumn('herbpress', work) +
      '<aside class="botanical-pencil">Leave the<br><em>tip free.</em></aside>';
    return clippedColumn('moonpress', work) +
      '<aside class="lunar-paste"><span class="lunar-pencil">Left eye first.</span><i aria-hidden="true"></i></aside>';
  }

  function fieldNote(work) {
    const chapter = work.chapter;
    const source = encodeURIComponent(work.id);
    if (chapter.motif === 'algae') {
      return `<div class="study-assemblage tide-papers">
        <aside class="study-newsprint">
          <small>THE COAST OBSERVER</small><strong>After the tide</strong>
          <p>Look closely at a frond. Its branches divide, and the channels between them take the same winding shape. Laid against the paper, each slender division leaves a pale edge. A single frond becomes a small network of branching paths.</p>
        </aside><span class="shore-jaw" aria-hidden="true"></span>
        <a class="study-sample study-algal-sample card-hotspot" data-card="specimen" href="#card/specimen?from=${source}" aria-label="Open the branching study">
          <span class="study-round-detail"><img src="${imageSource(work)}" alt="Circular detail from ${escapeHTML(work.shortTitle || work.title)}" draggable="false"></span>
          <span class="study-specimen-name"><span class="study-kicker">SPECIMEN DETAIL ↗</span><i>${escapeHTML(chapter.specimen)}</i><span class="study-handline">branch by branch</span></span>
        </a>
      </div>`;
    }
    if (chapter.motif === 'erica') {
      const swatches = (chapter.palette || []).filter(color => /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(color))
        .map(color => `<i style="--pigment:${color}"></i>`).join('');
      return `<div class="study-assemblage pigment-papers">
        <aside class="mixing-memo">
          <small>Mixing note</small><s>carmine</s><em>more rose</em>
        </aside>
        <a class="study-sample study-palette card-hotspot" data-card="palette" href="#card/palette?from=${source}" aria-label="Open the botanical palette">
          <span class="study-wire" aria-hidden="true"></span><span class="study-kicker">COLOR NOTES ↗</span>
          <span class="study-colours" aria-hidden="true">${swatches}</span>
          <span class="study-palette-type"><i>${escapeHTML(chapter.paletteLabel)}</i></span>
        </a>
      </div>`;
    }
    const entries = (chapter.dates || []).map(entry => `<span class="study-log-row"><span>${escapeHTML(entry.label)}</span><i>${escapeHTML(entry.value)}</i></span>`);
    return `<div class="study-assemblage exposure-papers">
      <aside class="moon-tracing"><span class="sighting-pair" aria-hidden="true"><i></i><i></i></span><em>line of sight</em></aside>
      <a class="study-sample study-lunar-log card-hotspot" data-card="exposures" href="#card/exposures?from=${source}" aria-label="Open the exposure log">
        <span class="study-wire" aria-hidden="true"></span><span class="study-kicker">EXPOSURE LOG ↗</span>${entries.join('')}
      </a>
    </div>`;
  }

  function backing(motif) {
    if (motif === 'algae') {
      return '<span class="plate-backing tide-backing" aria-hidden="true"><i>Outline study</i></span>';
    }
    if (motif === 'erica') {
      return '<span class="plate-backing herbarium-backing" aria-hidden="true"><i>Botanical register</i></span>';
    }
    return '<span class="plate-backing lunar-backing" aria-hidden="true"><i>Stereoscopic views</i><em>to be viewed together</em></span>';
  }

  function renderLeft(number, work) {
    const chapter = work.chapter;
    const margin = chapter.motif === 'erica'
      ? '<aside class="study-side-note pencil-proof">Pencil still<br>shows here.</aside>'
      : chapter.motif === 'moon'
        ? '<aside class="study-side-note crater-query">Same crater?<i aria-hidden="true"></i></aside>'
        : '';
    return `<article class="study-leaf study-text-leaf study-${escapeHTML(chapter.motif)}" aria-label="Field notes on ${escapeHTML(work.shortTitle || work.title)}">
      <header class="study-running"><span>STUDY ${number}</span><span lang="en">${escapeHTML(chapter.category)}</span></header>
      <div class="study-heading">
        <h2 class="study-display">${escapeHTML(chapter.english[0])}<br><em>${escapeHTML(chapter.english[1])}</em></h2>
        ${margin}
      </div>
      <p class="study-prose">${escapeHTML(work.text)}</p>
      ${fieldNote(work)}
      <footer class="study-colophon"><span>${escapeHTML(work.artist)}</span><span>${escapeHTML(work.date)}</span></footer>
    </article>`;
  }

  function renderRight(index, number, work) {
    const chapter = work.chapter;
    return `<article class="study-leaf study-art-leaf study-${escapeHTML(chapter.motif)}" aria-label="Plate of ${escapeHTML(work.shortTitle || work.title)}">
      <header class="study-running"><span>PLATE ${number}</span><span lang="en">${escapeHTML(chapter.process)}</span></header>
      <div class="study-plate-layout">
        ${plateEphemera(work)}
        <button class="study-art-button" data-action="art" data-index="${index}" type="button" aria-label="View ${escapeHTML(work.shortTitle || work.title)} and its plate notes">
        <span class="study-mounted">${backing(chapter.motif)}<span class="plate-mat" aria-hidden="true"></span><img src="${imageSource(work)}" alt="${escapeHTML(work.alt)}" draggable="false"></span>
        <span class="study-open-label">View plate <span aria-hidden="true">↗</span></span>
        </button>
      </div>
      <footer class="study-art-caption"><i>${escapeHTML(work.shortTitle || work.title)}</i><span>${escapeHTML(work.medium)}</span></footer>
    </article>`;
  }

  window.renderStudy = function renderStudy(index, side) {
    const position = Number(index) - 1;
    const work = window.FOLIO_WORKS[position];
    if (!work?.chapter) return '';
    const number = numbers[position] || String(position + 1);
    return side === 'left' ? renderLeft(number, work) : renderRight(position + 1, number, work);
  };
})();
