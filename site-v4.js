(() => {
  'use strict';

  const root = document.documentElement;
  const header = document.querySelector('.qv-header');
  const menuButton = document.querySelector('[data-qv-menu]');
  const nav = document.querySelector('#qv-navigation');
  const themeButton = document.querySelector('[data-qv-theme]');

  // Theme preference: keep the site's existing remembered light/dark choice.
  let storedTheme = null;
  try { storedTheme = localStorage.getItem('qovark-site-theme'); } catch (_) {}
  if (storedTheme === 'light' || storedTheme === 'dark') root.dataset.theme = storedTheme;

  const themePreferenceQuery = window.matchMedia('(prefers-color-scheme: light)');
  const currentIsDark = () => root.dataset.theme
    ? root.dataset.theme === 'dark'
    : !themePreferenceQuery.matches;

  const paintThemeButton = () => {
    if (!themeButton) return;
    const dark = currentIsDark();
    themeButton.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    themeButton.title = dark ? 'Switch to light theme' : 'Switch to dark theme';
    themeButton.innerHTML = dark
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.4 15.2A8.4 8.4 0 0 1 8.8 3.6 8.5 8.5 0 1 0 20.4 15.2Z"/></svg>';
  };
  paintThemeButton();

  themeButton?.addEventListener('click', () => {
    root.dataset.theme = currentIsDark() ? 'light' : 'dark';
    try { localStorage.setItem('qovark-site-theme', root.dataset.theme); } catch (_) {}
    paintThemeButton();
  });

  // Follow the device appearance until the visitor explicitly chooses a site theme.
  themePreferenceQuery.addEventListener?.('change', () => {
    if (!root.dataset.theme) paintThemeButton();
  });

  // Keep open QOVARK tabs aligned when the theme is changed in another tab.
  window.addEventListener('storage', event => {
    if (event.key !== 'qovark-site-theme') return;
    if (event.newValue === 'light' || event.newValue === 'dark') {
      root.dataset.theme = event.newValue;
    } else {
      delete root.dataset.theme;
    }
    paintThemeButton();
  });

  // Compact navigation.
  if (menuButton && nav) {
    const closeMenu = () => {
      nav.classList.remove('is-open');
      menuButton.setAttribute('aria-expanded', 'false');
      menuButton.setAttribute('aria-label', 'Open navigation');
      menuButton.textContent = '☰';
    };
    menuButton.addEventListener('click', () => {
      const open = menuButton.getAttribute('aria-expanded') === 'true';
      nav.classList.toggle('is-open', !open);
      menuButton.setAttribute('aria-expanded', String(!open));
      menuButton.setAttribute('aria-label', open ? 'Open navigation' : 'Close navigation');
      menuButton.textContent = open ? '☰' : '×';
    });
    nav.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') closeMenu();
    });
  }

  // Give the header a little more definition only after the visitor starts scrolling.
  let ticking = false;
  const updateHeader = () => {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 12);
    ticking = false;
  };
  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(updateHeader);
      ticking = true;
    }
  }, { passive: true });
  updateHeader();

  // Product preview: these are illustrative states, not a connection to a live account.
  const previewTabs = [...document.querySelectorAll('[data-preview-tab]')];
  const previewScreens = [...document.querySelectorAll('[data-preview-screen]')];
  const previewTablist = document.querySelector('[role="tablist"][aria-label="Preview workspace areas"]');
  const previewOrientation = window.matchMedia('(max-width: 600px)');
  const syncPreviewOrientation = () => previewTablist?.setAttribute('aria-orientation', previewOrientation.matches ? 'horizontal' : 'vertical');
  syncPreviewOrientation();
  previewOrientation.addEventListener?.('change', syncPreviewOrientation);
  const previewTitle = document.querySelector('[data-preview-current]');
  const previewNames = {
    chat: 'Fast Chat',
    analysis: 'Deep Analysis',
    services: 'Services',
    work: 'Your work'
  };
  const setPreview = (name, focus = false) => {
    if (!previewNames[name]) return;
    previewTabs.forEach(tab => {
      const selected = tab.dataset.previewTab === name;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected && focus) tab.focus();
    });
    previewScreens.forEach(screen => {
      screen.hidden = screen.dataset.previewScreen !== name;
    });
    if (previewTitle) previewTitle.textContent = previewNames[name];
  };

  previewTabs.forEach((tab, index) => {
    tab.addEventListener('click', () => setPreview(tab.dataset.previewTab));
    tab.addEventListener('keydown', event => {
      if (!['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      let next = index;
      if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = previewTabs.length - 1;
      else if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = (index + 1) % previewTabs.length;
      else next = (index - 1 + previewTabs.length) % previewTabs.length;
      setPreview(previewTabs[next].dataset.previewTab, true);
    });
  });
  if (previewTabs.length) setPreview(previewTabs.find(tab => tab.getAttribute('aria-selected') === 'true')?.dataset.previewTab || 'chat');

  // A simple starting-point guide. It routes visitors to the relevant product page.
  const guideOptions = {
    chat: {
      title: 'Start with Fast Chat',
      copy: 'Explore a question, shape an idea, draft a message or think through the next step in a direct conversation.',
      href: '/fast-chat.html',
      label: 'Explore Fast Chat'
    },
    analysis: {
      title: 'Move into Deep Analysis',
      copy: 'Bring supported source material, select a task category and explain the structured result you need.',
      href: '/deep-analysis.html',
      label: 'Explore Deep Analysis'
    },
    review: {
      title: 'Learn about TEXTER Smart AI Recheck',
      copy: 'See how TEXTER is designed to compare claims and calculations with evidence. New checks are being validated before public access.',
      href: '/texter-recheck.html',
      label: 'Explore TEXTER'
    },
    organize: {
      title: 'Return to your workspace',
      copy: 'Use Files, Pages and Alerts to organize resources, revisit reports and follow workspace activity.',
      href: '/files-and-pages.html',
      label: 'Explore Files & Pages'
    }
  };
  const guideQuestion = document.querySelector('[data-qv-guide-question]');
  const guideResult = document.querySelector('[data-qv-guide-result]');
  const guideTitle = document.querySelector('[data-qv-guide-title]');
  const guideCopy = document.querySelector('[data-qv-guide-copy]');
  const guideLink = document.querySelector('[data-qv-guide-link]');
  const guideReset = document.querySelector('[data-qv-guide-reset]');

  guideQuestion?.querySelectorAll('[data-qv-guide-choice]').forEach(button => {
    button.addEventListener('click', () => {
      const item = guideOptions[button.dataset.qvGuideChoice];
      if (!item || !guideResult || !guideQuestion) return;
      guideTitle.textContent = item.title;
      guideCopy.textContent = item.copy;
      guideLink.href = item.href;
      guideLink.textContent = item.label + ' ↗';
      guideQuestion.hidden = true;
      guideResult.hidden = false;
      guideReset?.focus();
    });
  });
  guideReset?.addEventListener('click', () => {
    if (!guideQuestion || !guideResult) return;
    guideResult.hidden = true;
    guideQuestion.hidden = false;
    guideQuestion.querySelector('[data-qv-guide-choice]')?.focus();
  });

  // Give secondary product pages the same gentle reveal rhythm as the homepage.
  if (document.body.classList.contains('qvp-page')) {
    document.querySelectorAll('.page-hero-grid, .section-head, .detail-grid, .workflow, .category-grid, .cards, .trust-panel, .faq-list, .notice, .about-grid')
      .forEach(node => node.setAttribute('data-reveal', ''));
  }

  // Reveal sections as they enter view, with a fully visible fallback.
  root.classList.add('js-ready');
  const revealItems = document.querySelectorAll('[data-reveal]');
  if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -35px 0px' });
    revealItems.forEach(item => observer.observe(item));
  } else {
    revealItems.forEach(item => item.classList.add('is-visible'));
  }

  document.querySelectorAll('[data-qv-year]').forEach(node => {
    node.textContent = String(new Date().getFullYear());
  });
})();