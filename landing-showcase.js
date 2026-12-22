(() => {
  'use strict';
  const gallery = document.querySelector('[data-gallery]');
  if (!gallery) return;
  const slides = Array.from(gallery.querySelectorAll('[data-gallery-slide]'));
  const buttons = Array.from(gallery.querySelectorAll('[data-gallery-index]'));
  const controls = gallery.querySelector('.qv-gallery-controls');
  const count = gallery.querySelector('[data-gallery-count]');
  const play = gallery.querySelector('[data-gallery-play]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0, timer = null;
  if (!slides.length) return;
  function show(index) {
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => { slide.hidden = i !== current; });
    buttons.forEach((button, i) => button.setAttribute('aria-current', String(i === current)));
    count.textContent = String(current + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');
  }
  function stop() {
    if (timer !== null) clearInterval(timer);
    timer = null;
    play.setAttribute('aria-pressed','false');play.setAttribute('aria-label','Play slideshow');
    play.replaceChildren(document.createTextNode('▶ Play'));count.setAttribute('aria-live','polite');
  }
  function choose(index) { stop(); show(index); }
  gallery.querySelector('[data-gallery-prev]').addEventListener('click', () => choose(current - 1));
  gallery.querySelector('[data-gallery-next]').addEventListener('click', () => choose(current + 1));
  buttons.forEach((button, i) => button.addEventListener('click', () => choose(i)));
  play.addEventListener('click', () => {
    if (timer !== null) return stop();
    if (reduced.matches) return;
    play.setAttribute('aria-pressed','true');play.setAttribute('aria-label','Pause slideshow');
    play.replaceChildren(document.createTextNode('Ⅱ Pause'));count.setAttribute('aria-live','off');
    timer = setInterval(() => show(current + 1), 6500);
  });
  gallery.addEventListener('keydown', evt => {
    if (evt.target.matches('a, video, input, textarea')) return;
    if (evt.key === 'ArrowLeft' || evt.key === 'ArrowRight') {
      evt.preventDefault(); choose(current + (evt.key === 'ArrowRight' ? 1 : -1));
    }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  function respectMotion() { if (reduced.matches) stop(); play.disabled = reduced.matches; play.title = reduced.matches ? 'Automatic slideshow is disabled by your reduced motion preference.' : ''; }
  reduced.addEventListener?.('change', respectMotion);
  respectMotion(); show(0);controls.hidden = false;
})();
