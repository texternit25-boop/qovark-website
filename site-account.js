(() => {
  'use strict';

  // Desktop public-site account handoff.
  // The mobile marketing header is deliberately left unchanged; the workspace
  // itself remains responsible for its native phone layout and account controls.
  const desktopQuery = window.matchMedia('(min-width: 1101px)');
  const navActions = document.querySelector('.qv-nav-actions');
  const signInLink = navActions?.querySelector('.qv-signin');
  const primaryLink = navActions?.querySelector('.qv-nav-cta');
  if (!navActions || !signInLink || !primaryLink) return;

  const defaultSignIn = {
    text: signInLink.textContent.trim(),
    href: signInLink.getAttribute('href') || '/qovark-workspace.html?auth=signin'
  };
  const defaultPrimary = {
    text: primaryLink.childNodes.length ? primaryLink.childNodes[0].textContent.trim() : 'Create account',
    href: primaryLink.getAttribute('href') || '/qovark-workspace.html?auth=signup'
  };

  let auth = null;
  let authListener = null;
  let started = false;
  let latestUser = null;
  let accountChip = null;

  const workspaceUrl = (intent = 'signin', view = '') => {
    const url = new URL('/qovark-workspace.html', window.location.origin);
    url.searchParams.set('build', '20261201.1');
    if (intent) url.searchParams.set('auth', intent);
    if (view) url.searchParams.set('view', view);
    return url.pathname + url.search;
  };

  const makeAccountChip = () => {
    const chip = document.createElement('span');
    chip.className = 'qv-account-chip';
    chip.setAttribute('role', 'status');
    chip.setAttribute('aria-live', 'polite');

    const avatar = document.createElement('span');
    avatar.className = 'qv-account-avatar';
    avatar.setAttribute('aria-hidden', 'true');

    const label = document.createElement('span');
    label.className = 'qv-account-label';

    chip.append(avatar, label);
    return chip;
  };

  const restoreGuestHeader = () => {
    accountChip?.remove();
    accountChip = null;
    navActions.classList.remove('qv-authenticated');
    signInLink.textContent = defaultSignIn.text;
    signInLink.href = defaultSignIn.href;
    primaryLink.href = defaultPrimary.href;
    const arrow = primaryLink.querySelector('span');
    primaryLink.replaceChildren(document.createTextNode(defaultPrimary.text + ' '));
    if (arrow) {
      arrow.textContent = '↗';
      primaryLink.appendChild(arrow);
    } else {
      const replacementArrow = document.createElement('span');
      replacementArrow.setAttribute('aria-hidden', 'true');
      replacementArrow.textContent = '↗';
      primaryLink.appendChild(replacementArrow);
    }
  };

  const renderAccountState = user => {
    latestUser = user || null;
    if (!desktopQuery.matches) {
      restoreGuestHeader();
      return;
    }
    if (!user) {
      restoreGuestHeader();
      return;
    }

    if (!accountChip) {
      accountChip = makeAccountChip();
      navActions.insertBefore(accountChip, signInLink);
    }
    const displayName = String(user.displayName || '').trim();
    const emailName = String(user.email || '').split('@')[0].trim();
    const name = (displayName || emailName || 'QOVARK account').slice(0, 42);
    const initial = [...name][0]?.toUpperCase() || 'Q';

    accountChip.querySelector('.qv-account-avatar').textContent = initial;
    accountChip.querySelector('.qv-account-label').textContent = 'Signed in · ' + name;
    accountChip.title = user.email ? 'Signed in as ' + user.email : 'Signed in to QOVARK';

    navActions.classList.add('qv-authenticated');
    signInLink.textContent = 'My account';
    signInLink.href = workspaceUrl('', 'account');
    primaryLink.href = workspaceUrl('signin');
    primaryLink.replaceChildren(document.createTextNode('Open workspace '));
    const arrow = document.createElement('span');
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '↗';
    primaryLink.appendChild(arrow);
  };

  const startDesktopBridge = async () => {
    if (!desktopQuery.matches || started) return;
    started = true;
    try {
      const [appSdk, authSdk] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js')
      ]);

      const config = {
        apiKey: 'AIzaSyAmLUF1JlO1Zas2a53seczFcWrtiJfPQFs',
        authDomain: 'texter-ai-b25f1.firebaseapp.com',
        projectId: 'texter-ai-b25f1',
        storageBucket: 'texter-ai-b25f1.firebasestorage.app',
        messagingSenderId: '429986284212',
        appId: '1:429986284212:web:cdbc2ee464f3ca59f10de1'
      };

      const existingApp = appSdk.getApps().find(item => item.name === '[DEFAULT]');
      const app = existingApp || appSdk.initializeApp(config);
      auth = authSdk.getAuth(app);

      // Do not render a signed-out header while Firebase is still reading the
      // same-origin persisted session used by qovark-workspace.html.
      await auth.authStateReady();
      renderAccountState(auth.currentUser);

      authListener = authSdk.onAuthStateChanged(auth, renderAccountState);
    } catch (error) {
      // Public navigation remains usable even if Firebase is unreachable.
      console.warn('QOVARK desktop account bridge:', error?.message || error);
      restoreGuestHeader();
      started = false;
    }
  };

  const handleBreakpoint = () => {
    if (desktopQuery.matches) {
      if (auth) renderAccountState(auth.currentUser);
      else startDesktopBridge();
    } else {
      restoreGuestHeader();
    }
  };

  if (desktopQuery.matches) startDesktopBridge();
  desktopQuery.addEventListener?.('change', handleBreakpoint);

  // Reconcile after browser Back/Forward cache restores a marketing page.
  window.addEventListener('pageshow', () => {
    if (!desktopQuery.matches || !auth) return;
    auth.authStateReady()
      .then(() => renderAccountState(auth.currentUser))
      .catch(() => restoreGuestHeader());
  });
})();
