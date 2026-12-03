// Minimal slide engine shared by every module. No dependencies, works from file://.
(function () {
  const stage = document.getElementById('stage');

  // Numbers quoted in a module's slides come from img/slide_numbers.js, which the
  // module's make_slide_figures.m writes, so slides always match the MATLAB run.
  const NUM = window.SLIDE_NUMBERS || null;
  document.querySelectorAll('[data-n]').forEach(el => {
    const k = el.dataset.n;
    el.textContent = (NUM && NUM[k] !== undefined) ? NUM[k] : '?';
  });
  const slides = Array.from(document.querySelectorAll('.slide'));
  const moduleTitle = document.body.dataset.title || document.title;

  const progress = document.createElement('div'); progress.id = 'progress';
  const notes = document.createElement('div'); notes.id = 'notes';
  const bar = document.createElement('div'); bar.id = 'bar';
  bar.innerHTML =
    '<a href="../index.html" title="Course home">&#8962; Course home</a>' +
    '<span class="title"></span>' +
    '<button id="bNotes" title="Instructor notes (N)">Notes</button>' +
    '<button id="bPrev" title="Previous (left arrow)">&#9664;</button>' +
    '<span id="count"></span>' +
    '<button id="bNext" title="Next (right arrow)">&#9654;</button>';
  stage.append(progress, notes, bar);
  bar.querySelector('.title').textContent = moduleTitle;
  if (NUM && NUM.preview === 'true') {
    const badge = document.createElement('span');
    badge.className = 'preview-badge';
    badge.title = 'These figures and numbers were made in Python before MATLAB was available. Run build_module in MATLAB to replace them.';
    badge.textContent = 'Preview figures: rerun in MATLAB';
    bar.querySelector('.title').after(badge);
  }

  let cur = 0;
  function show(i) {
    cur = Math.max(0, Math.min(slides.length - 1, i));
    slides.forEach((s, k) => s.classList.toggle('active', k === cur));
    document.getElementById('count').textContent = (cur + 1) + ' / ' + slides.length;
    progress.style.width = ((cur + 1) / slides.length * 100) + '%';
    const n = slides[cur].querySelector('aside.notes');
    notes.innerHTML = '<b>Instructor notes.</b> ' + (n ? n.innerHTML : 'None for this slide.');
    if (location.hash !== '#' + (cur + 1)) history.replaceState(null, '', '#' + (cur + 1));
    // restart GIFs so each animation plays from its first frame when the slide opens
    slides[cur].querySelectorAll('img[src$=".gif"]').forEach(img => { const s = img.getAttribute('src'); img.src = ''; img.src = s; });
    document.dispatchEvent(new CustomEvent('slidechange', { detail: { index: cur, slide: slides[cur] } }));
  }
  function fit() {
    const k = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    stage.style.transform = 'scale(' + k + ') translate(-50%, -50%)';
  }
  document.getElementById('bPrev').onclick = () => show(cur - 1);
  document.getElementById('bNext').onclick = () => show(cur + 1);
  document.getElementById('bNotes').onclick = () => notes.classList.toggle('show');
  document.addEventListener('keydown', e => {
    if (e.target.matches('input, textarea, select')) { if (e.key !== 'Escape') return; e.target.blur(); }
    if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); show(cur + 1); }
    else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); show(cur - 1); }
    else if (e.key === 'Home') show(0);
    else if (e.key === 'End') show(slides.length - 1);
    else if (e.key === 'n' || e.key === 'N') notes.classList.toggle('show');
  });
  window.addEventListener('resize', fit);
  window.addEventListener('hashchange', () => show((parseInt(location.hash.slice(1), 10) || 1) - 1));
  fit();
  show((parseInt(location.hash.slice(1), 10) || 1) - 1);
})();
