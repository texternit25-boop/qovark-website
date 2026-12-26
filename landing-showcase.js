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

(() => {
  'use strict';
  const box = document.querySelector('[data-live-run]');
  if (!box || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const text = box.querySelector('[data-live-text]'), bar = box.querySelector('.qv-live-bar i');
  const steps = ['Reading your file', 'Identifying claims', 'Comparing evidence', 'Preparing findings', 'Ready for your review'];
  let i = 0;
  setInterval(() => {
    if (document.hidden) return;
    i = (i + 1) % steps.length;
    box.setAttribute('data-swap', '');
    setTimeout(() => {
      text.textContent = 'Sample task · ' + steps[i];
      bar.style.setProperty('--qv-live', ((i + 1) / steps.length * 100) + '%');
      box.removeAttribute('data-swap');
    }, 250);
  }, 2400);
})();

// Keep posters quiet until a deliberate click. Native controls remain the fallback.
(() => {
  'use strict';
  const players = Array.from(document.querySelectorAll('.qv-demo-media'));
  players.forEach(media => {
    const video = media.querySelector('video');
    const button = media.querySelector('.qv-demo-play');
    const label = button?.querySelector('[data-demo-play-label]');
    if (!video || !button || !label) return;
    video.controls = false;
    button.hidden = false;
    button.addEventListener('click', async () => {
      if (button.disabled) return;
      button.disabled = true;
      label.textContent = 'Loading recording…';
      // Avoid two simultaneous walkthroughs.
      players.forEach(other => {
        if (other !== media) other.querySelector('video')?.pause();
      });
      try {
        await video.play();
        button.hidden = true;
        video.controls = true;
        video.focus({preventScroll:true});
      } catch {
        // Leave the normal player available for a browser-specific playback error.
        video.controls = true;
        button.hidden = true;
        video.focus({preventScroll:true});
      } finally {
        button.disabled = false;
        label.textContent = 'Play recording';
      }
    });
  });
})();
