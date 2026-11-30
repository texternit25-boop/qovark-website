(() => {
  'use strict';

  const root = document.documentElement;
  const menuButton = document.querySelector('[data-menu-toggle]');
  const nav = document.getElementById('q3-navigation');
  const themeButton = document.querySelector('[data-theme-toggle]');

  // Respect the visitor's system theme unless they have chosen one manually.
  let storedTheme = null;
  try {
    storedTheme = localStorage.getItem('qovark-site-theme');
  } catch (_) {
    // The visual theme still works when storage is unavailable.
  }
  if (storedTheme === 'light' || storedTheme === 'dark') {
    root.dataset.theme = storedTheme;
  }

  const updateThemeControl = () => {
    if (!themeButton) return;
    const dark = root.dataset.theme
      ? root.dataset.theme === 'dark'
      : !window.matchMedia('(prefers-color-scheme: light)').matches;
    themeButton.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    themeButton.title = dark ? 'Switch to light theme' : 'Switch to dark theme';
    themeButton.innerHTML = `<span aria-hidden="true">${dark ? '☼' : '☾'}</span>`;
  };

  updateThemeControl();

  themeButton?.addEventListener('click', () => {
    const dark = root.dataset.theme
      ? root.dataset.theme === 'dark'
      : !window.matchMedia('(prefers-color-scheme: light)').matches;
    const next = dark ? 'light' : 'dark';
    root.dataset.theme = next;
    try {
      localStorage.setItem('qovark-site-theme', next);
    } catch (_) {
      // Keep the selected theme for this page view.
    }
    updateThemeControl();
  });

  // Mobile navigation stays keyboard and screen-reader accessible.
  if (menuButton && nav) {
    const closeMenu = () => {
      menuButton.setAttribute('aria-expanded', 'false');
      menuButton.setAttribute('aria-label', 'Open navigation');
      menuButton.textContent = '☰';
      nav.classList.remove('q3-open');
    };

    menuButton.addEventListener('click', () => {
      const open = menuButton.getAttribute('aria-expanded') === 'true';
      if (open) {
        closeMenu();
        return;
      }
      menuButton.setAttribute('aria-expanded', 'true');
      menuButton.setAttribute('aria-label', 'Close navigation');
      menuButton.textContent = '×';
      nav.classList.add('q3-open');
    });

    nav.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
        closeMenu();
        menuButton.focus();
      }
    });
  }

  // Interactive product preview: this changes only the local sample view.
  // It does not connect to an account, submit work, or call a backend.
  const previewTabs = Array.from(document.querySelectorAll('[data-preview-mode]'));
  const previewPanels = Array.from(document.querySelectorAll('[data-preview-panel]'));

  const activatePreview = (mode, moveFocus = false) => {
    const selectedTab = previewTabs.find(tab => tab.dataset.previewMode === mode);
    if (!selectedTab) return;

    previewTabs.forEach(tab => {
      const active = tab === selectedTab;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      if (active && moveFocus) tab.focus();
    });

    previewPanels.forEach(panel => {
      panel.hidden = panel.dataset.previewPanel !== mode;
    });
  };

  previewTabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activatePreview(tab.dataset.previewMode));
    tab.addEventListener('keydown', event => {
      let next = index;
      if (event.key === 'ArrowRight') next = (index + 1) % previewTabs.length;
      else if (event.key === 'ArrowLeft') next = (index - 1 + previewTabs.length) % previewTabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = previewTabs.length - 1;
      else return;
      event.preventDefault();
      activatePreview(previewTabs[next].dataset.previewMode, true);
    });
  });

  if (previewTabs.length) activatePreview('chat');

  // Subtle section entrances are progressive enhancement: without JS or
  // IntersectionObserver, every section remains visible and readable.
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealTargets = document.querySelectorAll(
    '.q3-section-heading, .q3-product-row, .q3-flow-step, .q3-continuity-preview, .q3-trust-shell'
  );

  if (!reduceMotion && 'IntersectionObserver' in window && revealTargets.length) {
    root.classList.add('q3-motion-ready');
    const observer = new IntersectionObserver((entries, activeObserver) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        activeObserver.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -35px 0px' });

    revealTargets.forEach(target => {
      target.setAttribute('data-reveal', '');
      observer.observe(target);
    });
  }

  document.querySelectorAll('[data-current-year]').forEach(node => {
    node.textContent = String(new Date().getFullYear());
  });
})();
