'use strict';

(function () {
  const {
    esc,
    icon,
    statusPill,
    departurePill,
    typeBadge,
    QUOTE_STATUS,
    DEPARTURE_STATUS,
    QUOTE_TYPE,
    fmtDate,
    fmtDateTime,
    initials,
    flag,
    fmtNumber,
    toast,
    modal,
    closeModal,
    confirmDialog,
    setLoading,
    loading,
    emptyState,
    option,
    debounce,
  } = T.ui;

  const state = {
    user: null,
    content: null,
    visitor: (() => {
      try {
        return sessionStorage.getItem('transit_visitor') === '1';
      } catch (err) {
        return false;
      }
    })(),
    lastQuote: null,
    prefillVehicle: null,
    roro: null,
    adminSection: 'dashboard',
    adminFilters: { type: '', status: '', q: '', from: '', to: '' },
    adminUnread: 0,
    sliderTimer: null,
    sliderIndex: 0,
    accountTab: 'history',
    loginIntent: null,
  };

  /* ------------------------------- Helpers ------------------------------- */

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  function port(id) {
    return state.content ? state.content.ports.find((p) => p.id === id) : null;
  }

  function allCountries() {
    if (!state.content) return [];
    const set = new Set(state.content.ports.map((p) => p.country).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }

  function countryOptions(countries, selected) {
    return countries.map((c) => option(c, c, selected)).join('');
  }

  function storageSet(key, value) {
    try {
      sessionStorage.setItem(key, value);
    } catch (err) {
      /* stockage indisponible */
    }
  }

  function storageRemove(key) {
    try {
      sessionStorage.removeItem(key);
    } catch (err) {
      /* stockage indisponible */
    }
  }

  function loadContact() {
    try {
      return JSON.parse(localStorage.getItem('transit_contact') || 'null') || {};
    } catch (err) {
      return {};
    }
  }

  function saveContact(contact) {
    try {
      localStorage.setItem(
        'transit_contact',
        JSON.stringify({ name: contact.name || '', email: contact.email || '', phone: contact.phone || '', address: contact.address || '', recipientName: contact.recipientName || '', recipientPhone: contact.recipientPhone || '', recipientEmail: contact.recipientEmail || '', recipientAddress: contact.recipientAddress || '' })
      );
    } catch (err) {
      /* noop */
    }
  }

  async function refreshUser() {
    try {
      const data = await T.api.get('/api/auth/me');
      state.user = data.user;
    } catch (err) {
      state.user = null;
    }
  }

  async function refreshContent() {
    state.content = await T.api.get('/api/content');
  }

  function navigate(hash) {
    if (location.hash === hash) route();
    else location.hash = hash;
  }

  function cleanupPage() {
    if (state.sliderTimer) {
      clearInterval(state.sliderTimer);
      state.sliderTimer = null;
    }
    closeModal();
    state.roroWidget = null;
    document.body.classList.remove('page-login');
    document.body.classList.remove('page-home');
    try { const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', '#F7F7F5'); } catch (_) { /* indisponible */ }
  }

  /* -------------------------------- Shell -------------------------------- */

  function langSwitchHtml() {
    const cur = (window.T && T.i18n && T.i18n.locale) || 'de';
    const labels = [
      { code: 'de', label: 'DE' },
      { code: 'en', label: 'EN' },
      { code: 'fr', label: 'FR' },
    ];
    return `<nav class="lang-switch" aria-label="${esc((window.T && T.i18n && T.i18n.t('Langue')) || 'Langue')}">${labels
      .map(({ code, label }) => `<button type="button" class="lang-switch-btn${code === cur ? ' active' : ''}" data-lang="${code}" aria-pressed="${code === cur}">${label}</button>`)
      .join('')}</nav>`;
  }

  function topbarHtml() {
    const user = state.user;
    return `<header class="topbar">
      <a class="brand" href="#/home" aria-label="Travex Global Forwarding — accueil">
        <span class="brand-mark">${icon('ship', 22)}</span>
        <span class="brand-name">TRAVEX<small>Global Forwarding</small></span>
      </a>
      <div class="topbar-actions">
        ${langSwitchHtml()}
        ${
          user && user.role === 'admin'
            ? `<a href="#/admin" class="topbar-link">${icon('dashboard', 18)}<span>Admin</span></a>`
            : ''
        }
        ${
          user
            ? `<a href="#/account" class="user-chip" title="${esc(user.name)}">
                <span class="avatar">${esc(initials(user.name))}</span>
                <span class="user-chip-name">${esc(user.name.split(' ')[0])}</span>
              </a>`
            : `<a href="#/login" class="btn btn-ghost btn-sm">${icon('user', 18)}<span>Se connecter</span></a>`
        }
      </div>
    </header>`;
  }

  function bottomNavHtml(active) {
    const items = [
      { id: 'home', label: 'Accueil', href: '#/home', icon: 'home' },
      { id: 'roro', label: 'Expédition', href: '#/roro', icon: 'truck' },
      { id: 'groupage', label: 'Groupage', href: '#/groupage', icon: 'container' },
      { id: 'contact', label: 'Contact', href: '#/contact', icon: 'chat' },
    ];
    return `<nav class="bottomnav" aria-label="Navigation principale">
      ${items
        .map(
          (item) =>
            `<a class="nav-item ${active === item.id ? 'active' : ''}" href="${item.href}" ${active === item.id ? 'aria-current="page"' : ''}>
                ${icon(item.icon, 24)}<span>${item.label}</span>
              </a>`
        )
        .join('')}
    </nav>`;
  }

  function shell(content, opts = {}) {
    const { active = 'home', nav = true, topbar = true } = opts;
    document.getElementById('app').innerHTML = `
      ${topbar ? topbarHtml() : ''}
      <main class="view">${content}</main>
      ${nav ? bottomNavHtml(active) : ''}
    `;
    window.scrollTo(0, 0);
  }

  /* -------------------------------- Login -------------------------------- */

  function renderLogin(params = {}) {
    cleanupPage();
    const adminMode = !!params.admin;
    if (adminMode) state.loginIntent = 'admin';
    /* Page de connexion : fond clair (pas de bande bleue au scroll, meta thème clair) */
    document.body.classList.add('page-login');
    try { const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', '#F7F7F5'); } catch (_) { /* indisponible */ }
    const tvxMarkup = `
<div id="tvx-root">

  <!-- Header (maquette travex-accueil.html) -->
  <header class="tvx-header">
    <div class="tvx-logo"><b>TRAVE<i>X</i></b><small>GLOBAL FORWARDING</small></div>
    <div class="tvx-header-sep"></div>
    <div class="tvx-lang" data-tvx="lang" role="group" aria-label="Langue">
      <button type="button" data-l="de" class="tvx-on">DE</button><button type="button" data-l="en">EN</button><button type="button" data-l="fr">FR</button>
    </div>
  </header>

  <!-- Photos plein jour : camion porte-voitures vers le port / navire Ro-Ro au déchargement / terminal conteneurs -->
  <section class="tvx-gallery" aria-hidden="true">
    <figure><img src="/img/login/vehicule.jpg?v=206" alt="" onerror="this.style.display='none'"></figure>
    <figure><img src="/img/login/roro.jpg?v=206" alt="" onerror="this.style.display='none'"></figure>
    <figure><img src="/img/login/conteneurs.jpg?v=206" alt="" onerror="this.style.display='none'"></figure>
  </section>

  <!-- ACCUEIL -->
  <section class="tvx-screen tvx-on" data-screen="welcome">
    <div class="tvx-welcome">
      <p data-i="welcome">Bienvenue chez</p>
      <div class="tvx-big">TRAVE<span>X</span></div>
      <div class="tvx-subtitle">GLOBAL FORWARDING</div>
      <span class="tvx-bar"></span>
    </div>
    <div class="tvx-intro">
      <svg viewBox="0 0 90 70" fill="none" stroke="#0f1b33" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M22 22h26v-8H34v8"/><path d="M26 22v-6h8"/>
        <path d="M8 28h50l-6 12H14z"/>
        <rect x="52" y="40" width="34" height="16" rx="2"/>
        <path d="M60 40v16M68 40v16M76 40v16"/>
        <path d="M4 60q5-5 10 0t10 0" stroke="#1a6fe0"/>
      </svg>
      <span class="tvx-vsep"></span>
      <div>
        <h1 data-i="introTitle">Solutions multimodales pour vos expéditions</h1>
        <p data-i="introText">Véhicules, camions, engins (BTP / CTP), conteneurs complets (FCL) et marchandises en groupage (LCL)</p>
      </div>
    </div>
    <div class="tvx-pickup">
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d="M24 3C14.6 3 8 10 8 18.5 8 30 24 45 24 45s16-15 16-26.5C40 10 33.4 3 24 3z" fill="#1a6fe0"/>
        <circle cx="24" cy="18.5" r="6.5" fill="#fff"/>
      </svg>
      <span class="tvx-vsep"></span>
      <p><b data-i="pickup1">De la prise en charge du lieu où se trouve votre véhicule</b> <span data-i="pickup2">(Belgique, Allemagne,</span> <b data-i="pickup3">France, Suisse, etc.)</b><br><b data-i="pickup4">jusqu’au port d’arrivée.</b></p>
    </div>
    <nav class="tvx-actions">
      <button type="button" class="tvx-btn2 tvx-primary" data-act="guest" id="btn-visitor">
        <span class="tvx-ico">
          <svg viewBox="0 0 60 60" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M22 24h16v-8H30v8"/><path d="M12 30h36l-5 10H17z"/>
            <path d="M6 50q6-5 12 0t12 0 12 0 12 0" stroke="#4aa3ff"/>
          </svg>
        </span>
        <span class="tvx-vsep"></span>
        <span class="tvx-txt"><b data-i="guest">Continuer en tant que visiteur</b><span data-i="guestSub">Obtenir une cotation sans créer de compte</span></span>
        <svg class="tvx-chev" viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5l10 10-10 10"/></svg>
      </button>
      <button type="button" class="tvx-btn2 tvx-outline" data-go="signup" id="btn-signup">
        <span class="tvx-ico">
          <svg viewBox="0 0 60 60" fill="none" stroke="#0f1b33" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="26" cy="20" r="10"/><path d="M6 52c0-11 9-18 20-18s20 7 20 18z"/>
            <path d="M46 8v14M39 15h14"/>
          </svg>
        </span>
        <span class="tvx-vsep"></span>
        <span class="tvx-txt"><b data-i="create">Créer un compte</b><span data-i="createSub">S’inscrire pour accéder à son espace client</span></span>
        <svg class="tvx-chev" viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5l10 10-10 10"/></svg>
      </button>
      <button type="button" class="tvx-btn2 tvx-soft" data-go="login" id="btn-login">
        <span class="tvx-ico">
          <svg viewBox="0 0 60 60" fill="none" stroke="#0f1b33" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="30" cy="19" r="11"/><path d="M8 54c0-12 10-19 22-19s22 7 22 19z"/>
          </svg>
        </span>
        <span class="tvx-vsep"></span>
        <span class="tvx-txt"><b data-i="login">Se connecter</b><span data-i="loginSub">Accéder à mon espace client</span></span>
        <svg class="tvx-chev" viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5l10 10-10 10"/></svg>
      </button>
      <button type="button" class="tvx-admin" id="btn-admin-access">${icon('lock', 12)}<span>Administration</span></button>
    </nav>
  </section>

  <!-- CONNEXION -->
  <section class="tvx-screen" data-screen="login">
    <form class="tvx-form" data-form="login" novalidate>
      <button type="button" class="tvx-back" data-go="welcome"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4l-8 8 8 8"/></svg><span data-i="back">Retour</span></button>
      <h2 data-i="login">Se connecter</h2>
      <p class="tvx-lead" data-i="loginLead">Accédez à votre espace client Travex.</p>
      <div class="tvx-msg" data-msg="login"></div>
      <div class="tvx-field"><label data-i="email">Adresse e-mail</label><div class="tvx-inp"><input data-f="lEmail" type="email" autocomplete="email" inputmode="email" placeholder="nom@exemple.com"></div></div>
      <div class="tvx-field"><label data-i="password">Mot de passe</label><div class="tvx-inp"><input data-f="lPass" type="password" autocomplete="current-password" placeholder="••••••••"><button type="button" class="tvx-eye" data-eye="lPass" aria-label="Afficher"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg></button></div></div>
      <div class="tvx-row"><label class="tvx-chk"><input type="checkbox" data-f="remember"><span data-i="remember">Se souvenir de moi</span></label><a href="#" data-act="forgot" data-i="forgot">Mot de passe oublié ?</a></div>
      <button class="tvx-btn" type="submit" data-i="loginBtn">Se connecter</button>
      <p class="tvx-switch"><span data-i="noAcc">Pas encore de compte ?</span> <button type="button" data-go="signup" data-i="create">Créer un compte</button></p>
    </form>
  </section>

  <!-- INSCRIPTION -->
  <section class="tvx-screen" data-screen="signup">
    <form class="tvx-form" data-form="signup" novalidate>
      <button type="button" class="tvx-back" data-go="welcome"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4l-8 8 8 8"/></svg><span data-i="back">Retour</span></button>
      <h2 data-i="create">Créer un compte</h2>
      <p class="tvx-lead" data-i="signupLead">Enregistrez vos références pour demander vos cotations plus vite.</p>
      <div class="tvx-msg" data-msg="signup"></div>
      <div class="tvx-field"><label data-i="name">Nom complet</label><div class="tvx-inp"><input data-f="sName" type="text" autocomplete="name" placeholder="Jean Dupont"></div></div>
      <div class="tvx-field"><label data-i="email">Adresse e-mail</label><div class="tvx-inp"><input data-f="sEmail" type="email" autocomplete="email" inputmode="email" placeholder="nom@exemple.com"></div></div>
      <div class="tvx-field"><label data-i="phone">Téléphone / WhatsApp</label><div class="tvx-inp"><input data-f="sPhone" type="tel" autocomplete="tel" inputmode="tel" placeholder="+237 6XX XX XX XX"></div></div>
      <div class="tvx-field"><label data-i="password">Mot de passe</label><div class="tvx-inp"><input data-f="sPass" type="password" autocomplete="new-password" placeholder="••••••••"><button type="button" class="tvx-eye" data-eye="sPass" aria-label="Afficher"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg></button></div></div>
      <button class="tvx-btn" type="submit" data-i="signupBtn">Créer mon compte</button>
      <p class="tvx-switch"><span data-i="haveAcc">Déjà un compte ?</span> <button type="button" data-go="login" data-i="login">Se connecter</button></p>
    </form>
  </section>

  <div class="tvx-toast" data-tvx="toast"></div>
</div>`;
    document.getElementById('app').innerHTML = adminMode
      ? tvxMarkup.replace('class="tvx-screen tvx-on" data-screen="welcome"', 'class="tvx-screen" data-screen="welcome"')
          .replace('class="tvx-screen" data-screen="login"', 'class="tvx-screen tvx-on" data-screen="login"')
      : tvxMarkup;

    /* Composant fourni « Travex – Page de connexion » (isolé, #tvx-root) :
       injecté tel quel puis chargé depuis /js/tvx-login.js?v=206 (exécution une fois). */
    let pendingUser = null;
    const bindComponent = () => {
      if (!window.TravexLogin) return;
      /* Synchronise le composant sur la langue de l'application */
      try {
        const appLang = localStorage.getItem('transit_lang') || (window.T && T.i18n && T.i18n.locale) || 'de';
        if (appLang && typeof window.TravexLogin.setLang === 'function') window.TravexLogin.setLang(appLang);
      } catch (_) { /* stockage indisponible */ }
      window.TravexLogin.config({
        /* Plus de photo hero : galerie 3 photos (maquette travex-accueil.html) */
        onGuest: () => {
          state.visitor = true;
          storageSet('transit_visitor', '1');
          navigate('#/home');
        },
        onLogin: async (email, password) => {
          try {
            const data = await T.api.post('/api/auth/login', { identifier: email, password });
            pendingUser = data.user;
            return { ok: true };
          } catch (err) {
            return { ok: false, error: err.message };
          }
        },
        onSignup: async (d) => {
          try {
            const data = await T.api.post('/api/auth/register', {
              name: d.name,
              email: d.email,
              phone: d.phone,
              password: d.pass,
            });
            pendingUser = data.user;
            return { ok: true };
          } catch (err) {
            return { ok: false, error: err.message };
          }
        },
        onReset: async (email) => {
          try {
            await T.api.post('/api/auth/forgot', { identifier: email });
          } catch (err) { /* réponse générique volontairement */ }
          return { ok: true };
        },
        onSuccess: (mode) => {
          if (mode === 'guest') return;
          const user = pendingUser;
          if (!user) return navigate('#/home');
          state.user = user;
          state.visitor = false;
          storageRemove('transit_visitor');
          toast(`Bienvenue, ${String(user.name || '').split(' ')[0]} !`, 'success');
          const intent = state.loginIntent;
          state.loginIntent = null;
          if (user.role === 'admin') navigate('#/admin');
          else if (intent === 'account') navigate('#/account');
          else navigate('#/home');
        },
      });
      /* La langue choisie dans le composant vaut pour toute l'application (rechargement) */
      document.querySelectorAll('#tvx-root [data-tvx="lang"] button').forEach((button) => {
        button.addEventListener('click', () => {
          const lang = button.getAttribute('data-l');
          try { localStorage.setItem('travex_lang', lang); } catch (_) { /* indisponible */ }
          if (T.i18n && typeof T.i18n.set === 'function') T.i18n.set(lang); /* enregistre transit_lang et recharge */
        });
      });
    };
    /* Une seule charge du composant : on retire les anciennes balises (les handlers
       sont liés à l'écran courant, recréé à chaque rendu). */
    document.querySelectorAll('script[src*="/js/tvx-login.js"]').forEach((old) => old.remove());
    const componentScript = document.createElement('script');
    componentScript.src = '/js/tvx-login.js?v=206';
    componentScript.onload = bindComponent;
    componentScript.onerror = bindComponent;
    document.body.appendChild(componentScript);

    if (adminMode) {
      document.querySelectorAll('#tvx-root .tvx-back').forEach((btn) => { btn.hidden = true; });
      const loginScreen = document.querySelector('#tvx-root [data-screen="login"]');
      const backBtn = loginScreen ? loginScreen.querySelector('.tvx-back') : null;
      if (backBtn) {
        backBtn.insertAdjacentHTML(
          'afterend',
          `<div class="notice notice-warning">${icon('lock', 18)}<span>Cet espace est réservé à l’administrateur.</span></div>`
        );
      }
      const signupSwitch = loginScreen ? loginScreen.querySelector('.tvx-switch') : null;
      if (signupSwitch) {
        signupSwitch.outerHTML = `<button type="button" class="tvx-admin" id="btn-back-visitor">${icon('arrow-left', 13)}<span>Continuer en visiteur</span></button>`;
      }
    }
    const adminAccess = $('#btn-admin-access');
    if (adminAccess) adminAccess.addEventListener('click', () => navigate('#/login?admin=1'));
    const backVisitor = $('#btn-back-visitor');
    if (backVisitor) backVisitor.addEventListener('click', () => navigate('#/login'));
  }

  function renderReset(params) {
    cleanupPage();
    const token = params.token || '';
    document.getElementById('app').innerHTML = `
      <div class="auth-page">
        <div class="auth-card">
          <div class="brand brand-center">
            <span class="brand-mark">${icon('ship', 26)}</span>
            <span class="brand-name">TRAVEX<small>Global Forwarding</small></span>
          </div>
          <h1>Nouveau mot de passe</h1>
          <p class="form-intro">Choisissez un nouveau mot de passe pour votre compte.</p>
          ${
            token
              ? `<form id="form-reset" class="form">
                  <div class="field"><label for="rs-password">Nouveau mot de passe</label><input id="rs-password" type="password" required autocomplete="new-password" placeholder="6 caractères minimum" /></div>
                  <div class="field"><label for="rs-confirm">Confirmer le mot de passe</label><input id="rs-confirm" type="password" required autocomplete="new-password" placeholder="Répétez le mot de passe" /></div>
                  <button class="btn btn-primary btn-block" type="submit">Modifier le mot de passe</button>
                </form>`
              : `<div class="notice notice-warning">${icon('alert', 18)}<span>Lien de réinitialisation manquant. Refaites une demande depuis la page de connexion.</span></div>`
          }
          <a href="#/login" class="link-arrow">${icon('arrow-left', 16)} Retour à la connexion</a>
        </div>
      </div>`;
    const form = $('#form-reset');
    if (!form) return;
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const password = $('#rs-password').value;
      if (password !== $('#rs-confirm').value) return toast('Les deux mots de passe ne correspondent pas.', 'error');
      const button = form.querySelector('[type="submit"]');
      setLoading(button, true, 'Enregistrement…');
      try {
        const data = await T.api.post('/api/auth/reset', { token, password });
        toast(data.message, 'success');
        navigate('#/login');
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        setLoading(button, false);
      }
    });
  }

  /* -------------------------------- Home --------------------------------- */

  /* Accueil — maquette « Travex Global Forwarding — Nouvelle interface mobile » :
     en-tête TRAVEX + sélecteur de langue, carte héro vert foncé (navire au trait) avec
     « Cotation express » pré-remplissant le formulaire RoRo, 3 chiffres clés, services,
     étapes, « Ce qui fait la différence », compagnies de confiance, CTA lime.
     Polices Bricolage Grotesque + Manrope. */
  /* Compagnies de confiance — logos affichés sur l'accueil (comme avant la v195). */
  const HOME_PARTNERS = [
    { name: 'Africa Express Line', logo: '/img/partners/africa-express-line.jpg' },
    { name: 'Sallaum Lines', logo: '/img/partners/sallaum-lines.webp' },
    { name: 'Grimaldi Lines', logo: '/img/partners/grimaldi-lines.png' },
    { name: 'CMA CGM', logo: '/img/partners/cma-cgm.jpg' },
    { name: 'MSC', logo: '/img/partners/msc.jpg' },
    { name: 'Hapag-Lloyd', logo: '/img/partners/hapag-lloyd.png' },
  ];

  function sliderHtml(sliders) {
    return `<section class="xh-slider" id="hero-slider" aria-roledescription="carousel" aria-label="Actualités">
      <div class="xh-slides">
        ${sliders
          .map(
            (slider, index) => `
          <div class="xh-slide ${index === 0 ? 'active' : ''}" data-index="${index}">
            <img src="${esc(slider.src)}" alt="${esc(T.i18n.t(slider.caption))}" ${index === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} />
            <div class="xh-slide-overlay"></div>
            <div class="xh-slide-content">
              <h2 class="xh-slide-title">${esc(T.i18n.t(slider.caption))}</h2>
              ${slider.sub ? `<p class="xh-slide-sub">${esc(T.i18n.t(slider.sub))}</p>` : ''}
              <a class="xh-btn xh-slide-cta" href="#/roro">Obtenir une cotation ${icon('arrow-right', 20)}</a>
            </div>
          </div>`
          )
          .join('')}
      </div>
      <div class="xh-slider-controls">
        <div class="xh-slider-dots">
          ${sliders
            .map(
              (_, index) =>
                `<button class="xh-dot ${index === 0 ? 'active' : ''}" type="button" data-dot="${index}" aria-label="${esc(T.i18n.t('Aller à l’image ') + (index + 1))}"></button>`
            )
            .join('')}
        </div>
        <div class="xh-slider-arrows">
          <button class="xh-slider-arrow prev" type="button" data-slide-prev aria-label="Image précédente">${icon('chevron-left', 22)}</button>
          <button class="xh-slider-arrow next" type="button" data-slide-next aria-label="Image suivante">${icon('chevron-right', 22)}</button>
        </div>
      </div>
    </section>`;
  }

  function initSlider() {
    const root = document.getElementById('hero-slider');
    if (!root) return;
    const slides = $$('.xh-slide', root);
    const dots = $$('[data-dot]', root);
    let index = 0;
    let paused = false;

    const show = (next) => {
      index = (next + slides.length) % slides.length;
      slides.forEach((slide, i) => slide.classList.toggle('active', i === index));
      dots.forEach((dot, i) => dot.classList.toggle('active', i === index));
    };
    const start = () => {
      if (state.sliderTimer) clearInterval(state.sliderTimer);
      state.sliderTimer = setInterval(() => {
        if (!paused) show(index + 1);
      }, 5000);
    };
    const stop = () => {
      if (state.sliderTimer) clearInterval(state.sliderTimer);
      state.sliderTimer = null;
    };

    const prev = $('[data-slide-prev]', root);
    const next = $('[data-slide-next]', root);
    if (prev) prev.addEventListener('click', () => { paused = false; show(index - 1); start(); });
    if (next) next.addEventListener('click', () => { paused = false; show(index + 1); start(); });
    dots.forEach((dot) => {
      dot.addEventListener('click', () => {
        paused = false;
        show(Number(dot.dataset.dot));
        start();
      });
    });
    root.addEventListener('mouseenter', () => (paused = true));
    root.addEventListener('mouseleave', () => (paused = false));
    root.addEventListener('touchstart', () => (paused = true), { passive: true });
    root.addEventListener('touchend', () => (paused = false), { passive: true });
    root.addEventListener('focusin', () => (paused = true));
    root.addEventListener('focusout', () => (paused = false));
    stop();
    start();
  }

  /* Slider des 3 formules (page Groupage) : crossfade + flèches + points, auto 4,5 s */
  function initSvcSlider() {
    const root = document.getElementById('svc-slider');
    if (!root) return;
    const slides = $$('.svcslide', root);
    const dots = $$('[data-svc-dot]', root);
    if (!slides.length) return;
    let index = 0;
    let paused = false;

    const show = (next) => {
      index = (next + slides.length) % slides.length;
      slides.forEach((slide, i) => slide.classList.toggle('active', i === index));
      dots.forEach((dot, i) => dot.classList.toggle('active', i === index));
    };
    const start = () => {
      if (state.sliderTimer) clearInterval(state.sliderTimer);
      state.sliderTimer = setInterval(() => {
        if (!paused) show(index + 1);
      }, 4500);
    };

    const prev = $('[data-svc-prev]', root);
    const next = $('[data-svc-next]', root);
    if (prev) prev.addEventListener('click', () => { paused = false; show(index - 1); start(); });
    if (next) next.addEventListener('click', () => { paused = false; show(index + 1); start(); });
    dots.forEach((dot) => {
      dot.addEventListener('click', () => { paused = false; show(Number(dot.dataset.svcDot)); start(); });
    });
    root.addEventListener('mouseenter', () => (paused = true));
    root.addEventListener('mouseleave', () => (paused = false));
    root.addEventListener('touchstart', () => (paused = true), { passive: true });
    root.addEventListener('touchend', () => (paused = false), { passive: true });
    root.addEventListener('focusin', () => (paused = true));
    root.addEventListener('focusout', () => (paused = false));
    if (state.sliderTimer) clearInterval(state.sliderTimer);
    start();
  }

  function renderHome() {
    const sliders = state.content.sliders || [];
    cleanupPage();
    document.body.classList.add('page-home');
    try { const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', '#F7F7F5'); } catch (_) { /* indisponible */ }
    shell(
      `
      <h1 class="sr-only">Travex Global Forwarding — expédition maritime de véhicules de l’Europe vers l’Afrique</h1>
      <div class="nx-home">

        <header class="nx-head">
          <a class="nx-brand" href="#/home" aria-label="TRAVEX Global Forwarding — accueil">
            <span class="nx-mark" aria-hidden="true">T</span>
            <span class="nx-word"><b>TRAVEX</b><small>GLOBAL FORWARDING</small></span>
          </a>
          ${langSwitchHtml()}
        </header>

        ${sliderHtml(sliders)}

        <form class="nx-card nx-express" id="nx-express">
            <p class="nx-card-title">Cotation express</p>
            <label class="nx-field">Localisation du véhicule
              <input id="nx-location" name="location" type="text" placeholder="Ex. Liège, Belgique" required autocomplete="street-address" autocapitalize="off" spellcheck="false" />
            </label>
            <label class="nx-field">Destination
              <select id="nx-destination" name="destination">
                <option value="" selected>Sélectionnez une destination</option>
                ${RORO_DESTINATIONS.filter((destination) => !destination.id.endsWith('_transit')).map((destination) => `<option value="${destination.id}">${esc(destination.label)}</option>`).join('')}
              </select>
            </label>
            <label class="nx-field">Type de véhicule
              <select id="nx-category" name="category">
                <option value="van">Van</option>
                <option value="van">Small Van</option>
                <option value="bigvan">Big Van</option>
              </select>
            </label>
            <button class="nx-go" type="submit">Obtenir une cotation
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
            </button>
        </form>

        <div class="nx-stats" aria-label="Travex en bref">
          <div class="nx-stat"><b>+80</b><span>Ports desservis</span></div>
          <div class="nx-stat"><b>24 h</b><span>Réponse</span></div>
          <div class="nx-stat"><b>7/7</b><span>Équipe dispo</span></div>
        </div>

        <p class="nx-kicker">Nos services</p>
        <h2 class="nx-h2">Un transport simple et sécurisé</h2>
        <div class="nx-services">
          <a class="nx-svc nx-svc--lime nx-svc--wide" href="#/roro">
            <span class="nx-ic">${icon('truck', 22)}</span>
            <span class="nx-t">Expédition RoRo</span>
            <span class="nx-p">Votre véhicule, notre engagement ! De l’enlèvement chez le vendeur jusqu’au port d’arrivée de votre choix, TRAVEX s’occupe de tout. Obtenez votre tarif et passez commande en quelques clics !</span>
          </a>
          <div class="nx-svc">
            <span class="nx-ic">${icon('container', 22)}</span>
            <span class="nx-t">Conteneurs</span>
            <span class="nx-p">20’, 40’, High Cube, Reefer, NOR. Cotation sous 24 h.</span>
          </div>
          <a class="nx-svc nx-svc--dark" href="#/groupage">
            <span class="nx-ic">${icon('box', 22)}</span>
            <span class="nx-t">Groupage Douala</span>
            <span class="nx-p">Dès <b>700 €/m³</b>, transit de 14 jours.</span>
          </a>
          <div class="nx-svc nx-svc--wide">
            <span class="nx-ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14l-7-2 1-2 8 0 5-6 2 1-3 7 5 0 1 2-5 1-3 6-2-1z"/></svg></span>
            <span class="nx-t">Fret aérien Douala ⇄ Europe</span>
            <span class="nx-p">Enveloppes, petits colis et bagages accompagnés, dans les deux sens. Départs tous les 2 jours.</span>
          </div>
        </div>

        <p class="nx-kicker">Comment ça marche</p>
        <h2 class="nx-h2">Trois étapes, sans complication</h2>
        <div class="nx-steps">
          <div class="nx-step"><span class="nx-num">1</span><span class="nx-t2">Cotation</span><span class="nx-p2">Réponse sous 24 h ouvrées</span></div>
          <div class="nx-step"><span class="nx-num">2</span><span class="nx-t2">Chargement</span><span class="nx-p2">À bord d’un navire d’expédition</span></div>
          <div class="nx-step"><span class="nx-num nx-num--lime">3</span><span class="nx-t2">Arrivée</span><span class="nx-p2">En Afrique et au Moyen-Orient</span></div>
        </div>

        <p class="nx-kicker">Pourquoi Travex</p>
        <h2 class="nx-h2">Ce qui fait la différence</h2>
        <div class="nx-why">
          <div class="nx-card nx-why-item"><b>Navires réguliers</b><span>Des compagnies maritimes reconnues.</span></div>
          <div class="nx-card nx-why-item"><b>Tous véhicules</b><span>Voitures, 4x4, utilitaires, motos, engins.</span></div>
          <div class="nx-card nx-why-item"><b>Équipe à l’écoute</b><span>Un suivi de la demande à l’arrivée.</span></div>
          <div class="nx-card nx-why-item"><b>Sans compte</b><span>Cotation possible en visiteur.</span></div>
        </div>

        <section class="nx-card nx-partners" aria-label="Des compagnies de confiance">
          <p class="nx-kicker nx-kicker--in">Des compagnies de confiance</p>
          <div class="nx-partner-grid">
            ${HOME_PARTNERS.map(
              (partner) => `<div class="nx-partner">
                <img src="${partner.logo}" alt="${esc(partner.name)}" loading="lazy" />
                <b>${esc(partner.name)}</b>
              </div>`
            ).join('')}
          </div>
        </section>

        <section class="nx-cta">
          <h2>Prêt à expédier votre véhicule ?</h2>
          <p>Notre équipe vous répond sous 24 h, de lundi à dimanche.</p>
          <a class="nx-cta-go" href="#/roro">Obtenir une cotation</a>
          <a class="nx-cta-mail" href="mailto:info@travex-global-forwarding.com">info@travex-global-forwarding.com</a>
        </section>
      </div>
      `,
      { active: 'home', topbar: false }
    );
    if (sliders.length) initSlider();
    const nxLocation = document.getElementById('nx-location');
    if (nxLocation) attachCitySuggest(nxLocation, null);
    const expressForm = document.getElementById('nx-express');
    if (expressForm) {
      expressForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const locationValue = (document.getElementById('nx-location').value || '').trim();
        const destination = document.getElementById('nx-destination').value;
        const category = document.getElementById('nx-category').value;
        const query = new URLSearchParams();
        if (locationValue) query.set('location', locationValue);
        query.set('category', category);
        if (destination) query.set('destination', destination);
        navigate('#/roro?' + query.toString());
      });
    }
  }

  /* -------------------------- Enlèvement du véhicule ----------------------- */
  /* Le client saisit la localisation de son véhicule. L'application retient
     automatiquement le port de départ le plus proche (Anvers ou
     Hambourg), calcule la distance et, si Travex doit déplacer le véhicule,
     la multiplie par le prix au kilomètre. Ni GPS, ni carte, ni sélecteur de pays. */

  /* Enlèvement : forfait de 227 € couvrant le premier km, puis 0,43 € par km supplémentaire — même tarif partout, quel que soit le lieu du véhicule. */
  const PORTAGE_PRICE_PER_KM = 0.43;
  const PORTAGE_BASE_AMOUNT = 227;
  const PORTAGE_INCLUDED_KM = 1;
  const PORTAGE_CURRENCY = 'EUR';

  function loadingPorts() {
    if (!state.content || !state.content.ports) return [];
    return state.content.ports.filter((p) => p.role !== 'discharge');
  }

  const intlTag = () => (T.ui && T.ui.intlTag ? T.ui.intlTag() : 'fr-FR');
  const L = (key) => (window.T && T.i18n ? T.i18n.t(key) : key);

  function fmtMoney(value, currency) {
    return new Intl.NumberFormat(intlTag(), {
      style: 'currency',
      currency: currency || PORTAGE_CURRENCY,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number(value) || 0);
  }

  function portageEstimate(distance) {
    if (!distance || !Number.isFinite(distance.km) || distance.km <= 0) return null;
    const billableKm = Math.max(0, distance.km - PORTAGE_INCLUDED_KM);
    const amount = Math.round((PORTAGE_BASE_AMOUNT + billableKm * PORTAGE_PRICE_PER_KM) * 100) / 100;
    return {
      km: distance.km,
      baseAmount: PORTAGE_BASE_AMOUNT,
      pricePerKm: PORTAGE_PRICE_PER_KM,
      amount,
      currency: PORTAGE_CURRENCY,
    };
  }

  /* Saisie assistée du champ « Où se trouve le véhicule ? » : suggestions
     locales (répertoire embarqué) pendant que l'utilisateur tape, clavier
     et souris, aucune requête distante. */
  function attachCitySuggest(inputEl, onPick) {
    const host = inputEl.parentElement || inputEl;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    let listEl = null;
    let items = [];
    let active = -1;
    let requestId = 0;
    const close = () => {
      if (listEl) listEl.remove();
      listEl = null;
      items = [];
      active = -1;
    };
    const highlight = () => {
      if (!listEl) return;
      Array.from(listEl.children).forEach((el, index) => el.classList.toggle('is-active', index === active));
    };
    const choose = (index) => {
      const chosen = items[index];
      if (!chosen) return;
      inputEl.value = chosen.label;
      close();
      if (onPick) onPick(chosen);
    };
    const renderList = (suggestions) => {
      close();
      listEl = document.createElement('div');
      listEl.className = 'city-suggest';
      listEl.setAttribute('role', 'listbox');
      listEl.setAttribute('aria-label', 'Propositions de villes');
      items = suggestions;
      suggestions.forEach((suggestion, index) => {
        const option = document.createElement('button');
        option.type = 'button';
        option.className = 'city-suggest-item';
        option.setAttribute('role', 'option');
        option.innerHTML = `${icon('pin', 15)}<span>${esc(suggestion.label)}</span>`;
        option.addEventListener('mousedown', (event) => {
          event.preventDefault();
          choose(index);
        });
        listEl.appendChild(option);
      });
      host.appendChild(listEl);
    };
    inputEl.addEventListener('input', () => {
      const query = inputEl.value.trim();
      if (query.length < 2) return close();
      const current = ++requestId;
      Promise.resolve(T.geo.suggest(query, 6))
        .then((suggestions) => {
          if (current !== requestId) return;
          if (!Array.isArray(suggestions) || !suggestions.length) return close();
          renderList(suggestions);
        })
        .catch(() => close());
    });
    /* Capture sur le conteneur : passe AVANT le gestionnaire Enter du widget. */
    host.addEventListener(
      'keydown',
      (event) => {
        if (event.target !== inputEl || !listEl) return;
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          event.stopPropagation();
          const delta = event.key === 'ArrowDown' ? 1 : -1;
          active = (active + delta + items.length) % items.length;
          highlight();
        } else if (event.key === 'Enter') {
          event.preventDefault();
          event.stopPropagation();
          choose(active >= 0 ? active : 0);
        } else if (event.key === 'Escape') {
          event.stopPropagation();
          close();
        }
      },
      true
    );
    inputEl.addEventListener('blur', () => setTimeout(close, 150));
  }

  function createPickupWidget(cfg) {
    let location = null;
    let port = null;
    let autoPort = null;
    let distance = null;
    let version = 0;
    let timer = null;

    const setPanel = (html) => {
      if (cfg.panelEl) cfg.panelEl.innerHTML = html;
    };

    const idle = () =>
      setPanel(
        `<div class="distance-idle">${icon('pin', 24)}<div><strong>Port le plus proche retenu automatiquement</strong><p>Indiquez la ville du véhicule : Travex choisit le port de départ adapté.</p></div></div>`
      );

    const searching = (label, text) =>
      setPanel(`<div class="distance-loading"><span class="spinner"></span><div><strong>${label}</strong><p>${text}</p></div></div>`);

    const unknown = () =>
      setPanel(
        `<div class="distance-warning">${icon('alert', 24)}<div><strong>Ville non reconnue</strong><p>Écrivez « Ville, Pays » — par exemple « Liège, Belgique » ou « Nantes, France ».</p></div></div>`
      );

    const render = () => {
      if (cfg.onUpdate) cfg.onUpdate({ location, port, autoPort, distance });
    };

    async function compute() {
      const requested = (cfg.inputEl ? cfg.inputEl.value : '').trim();
      const current = ++version;
      if (requested.length < 2) {
        location = null;
        port = null;
        autoPort = null;
        distance = null;
        idle();
        render();
        return;
      }
      const pool = loadingPorts();
      if (!pool.length) {
        setPanel(`<div class="distance-warning">${icon('alert', 24)}<div><strong>Aucun port de départ disponible</strong><p>Le catalogue des ports est vide : prévenez votre agence.</p></div></div>`);
        render();
        return;
      }
      if (!location || location.requested !== requested) {
        searching('Recherche de la ville du véhicule…', 'Travex localise le port le plus proche.');
        let found = null;
        try {
          found = await T.geo.search(requested);
        } catch (err) {
          found = null;
        }
        if (current !== version) return;
        if (!found) {
          location = null;
          distance = null;
          unknown();
          render();
          return;
        }
        location = { ...found, requested };
      }
      autoPort = T.geo.nearestPort(location.lat, location.lng, pool);
      port = autoPort;
      distance = null;
      searching('Calcul de l’estimation…', 'Le port de départ est retenu, le prix est calculé.');
      let measured = null;
      try {
        measured = await T.geo.route(location, port);
      } catch (err) {
        measured = null;
      }
      if (current !== version) return;
      distance = measured
        ? { km: measured.km, durationMin: measured.durationMin, mode: 'road' }
        : { km: T.geo.haversine(location, port), durationMin: null, mode: 'straight' };
      setPanel('');
      render();
    }

    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(compute, 650);
    };

    if (cfg.inputEl) {
      attachCitySuggest(cfg.inputEl, () => {
        if (timer) clearTimeout(timer);
        compute();
      });
      cfg.inputEl.addEventListener('input', schedule);
      cfg.inputEl.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          if (timer) clearTimeout(timer);
          compute();
        }
      });
      cfg.inputEl.addEventListener('blur', () => {
        if (timer) clearTimeout(timer);
        if ((cfg.inputEl.value || '').trim().length > 1) compute();
      });
    }

    render();
    compute();

    return { refresh: compute, render, getState: () => ({ location, port, autoPort, distance }) };
  }

  /* -------------------------------- Expédition -------------------------------- */
  /* Une demande de cotation = les références du véhicule, et rien d’autre.
     La localisation n’est demandée que si Travex doit enlever le véhicule :
     le port le plus proche, la distance et le prix du déplacement sont alors
     calculés tout seuls et joints à la demande. */

  function initRoroState(params) {
    const s = {
      location: null,
      port: null,
      autoPort: null,
      distance: null,
      vehicle: null,
      mode: params && params.mode === 'dropoff' ? 'dropoff' : 'pickup',
      category: 'car',
      price: null,
      dimensions: { length: null, width: null, height: null },
      photoFile: null,
      photoUrl: null,
    };
    if (state.prefillVehicle) {
      s.vehicle = state.prefillVehicle;
      state.prefillVehicle = null;
    }
    if (params) {
      if (params.departure === 'port_antwerp' || params.departure === 'port_hamburg') s.departurePort = params.departure;
      if (params.location) s.location = { displayName: String(params.location).slice(0, 140) };
      if (params.destination && RORO_DESTINATIONS.some((destination) => destination.id === params.destination)) s.destination = params.destination;
      if (params.category === 'car' || params.category === 'van' || params.category === 'bigvan') s.category = params.category;
    }
    return s;
  }

  const CONTACT_SUBJECTS = ['Cotation expédition', 'Suivi de véhicule', 'Assurance cargo', 'Autre demande'];

  const RORO_CATEGORIES = {
    car: { label: 'Car', desc: 'Max 23 cbm' },
    van: { label: 'Small Van', desc: 'Max 20 cbm' },
    bigvan: { label: 'Big Van', desc: 'Max 30 cbm' },
  };

  /* Grille tarifaire expédition par destination (€ TTC) — carte fournie par Travex.
     L’estimation est indicative ; le tarif définitif est confirmé par Travex. */
  const RORO_DESTINATIONS = [
    { id: 'port_abidjan', label: 'Abidjan (Côte d’Ivoire)' },
    { id: 'port_banjul', label: 'Banjul (Gambie)' },
    { id: 'port_bata', label: 'Bata (Guinée équatoriale)' },
    { id: 'port_casablanca', label: 'Casablanca (Maroc)' },
    { id: 'port_conakry', label: 'Conakry (Guinée)' },
    { id: 'port_conakry_transit', label: 'Conakry (Transit) (Guinée)' },
    { id: 'port_cotonou', label: 'Cotonou (Bénin)' },
    { id: 'port_dakar', label: 'Dakar (Sénégal)' },
    { id: 'port_dakar_transit', label: 'Dakar (Transit) (Sénégal)' },
    { id: 'port_douala', label: 'Douala (Cameroun)' },
    { id: 'port_freetown', label: 'Freetown (Sierra Leone)' },
    { id: 'port_lagos', label: 'Lagos (Nigeria)' },
    { id: 'port_libreville', label: 'Libreville (Gabon)' },
    { id: 'port_lome', label: 'Lomé (Togo)' },
    { id: 'port_luanda', label: 'Luanda (Angola)' },
    { id: 'port_malabo', label: 'Malabo (Guinée équatoriale)' },
    { id: 'port_monrovia', label: 'Monrovia (Libéria)' },
    { id: 'port_nouakchott', label: 'Nouakchott (Mauritanie)' },
    { id: 'port_pointe_noire', label: 'Pointe-Noire (Congo)' },
    { id: 'port_takoradi', label: 'Takoradi (Ghana)' },
    { id: 'port_tema', label: 'Tema (Ghana)' },
  ];
  /* Grille tarifaire expédition par port de départ et destination (€ TTC) — tarif officiel
     Travex Global Forwarding (grille « Départ Anvers » et « Départ Hambourg »).
     « Big Van » correspond au tarif utilitaire du tarif officiel ; les colonnes
     « Truck / mètre linéaire » et « Truck additionnel » ne sont pas proposées en ligne.
     L’estimation est indicative ; le tarif définitif est confirmé par Travex. */
  const RORO_RATES = {
    port_antwerp: {
      port_abidjan: { car: 765, van: 935, bigvan: 1735 },
      port_banjul: { car: 1195, van: 1360, bigvan: 2630 },
      port_bata: { car: 1340, van: 1485, bigvan: 2480 },
      port_casablanca: { car: 950, van: 1095, bigvan: 2175 },
      port_conakry: { car: 1045, van: 1205, bigvan: 2255 },
      port_conakry_transit: { car: 995, van: 1155, bigvan: 2205 },
      port_cotonou: { car: 835, van: 945, bigvan: 1910 },
      port_dakar: { car: 910, van: 1055, bigvan: 1735 },
      port_dakar_transit: { car: 785, van: 930, bigvan: 1610 },
      port_douala: { car: 775, van: 920, bigvan: 1890 },
      port_freetown: { car: 1180, van: 1315, bigvan: 2385 },
      port_lagos: { car: 880, van: 1005, bigvan: 1820 },
      port_libreville: { car: 1325, van: 1490, bigvan: 2590 },
      port_lome: { car: 790, van: 905, bigvan: 1765 },
      port_luanda: { car: 1305, van: 1470, bigvan: 3025 },
      port_malabo: { car: 1340, van: 1485, bigvan: 2480 },
      port_monrovia: { car: 1315, van: 1460, bigvan: 2540 },
      port_nouakchott: { car: 1080, van: 1240, bigvan: 2245 },
      port_pointe_noire: { car: 1115, van: 1230, bigvan: 2400 },
      port_takoradi: { car: 915, van: 1060, bigvan: 2115 },
      port_tema: { car: 905, van: 1050, bigvan: 2115 },
    },
    port_hamburg: {
      port_abidjan: { car: 785, van: 960, bigvan: 1760 },
      port_banjul: { car: 1195, van: 1365, bigvan: 2645 },
      port_bata: { car: 1190, van: 1340, bigvan: 2475 },
      port_casablanca: { car: 940, van: 1090, bigvan: 2170 },
      port_conakry: { car: 1065, van: 1225, bigvan: 2285 },
      port_conakry_transit: { car: 1015, van: 1175, bigvan: 2235 },
      port_cotonou: { car: 835, van: 950, bigvan: 1935 },
      port_dakar: { car: 925, van: 1075, bigvan: 2010 },
      port_dakar_transit: { car: 800, van: 950, bigvan: 1885 },
      port_douala: { car: 800, van: 950, bigvan: 1930 },
      port_freetown: { car: 1180, van: 1330, bigvan: 2380 },
      port_lagos: { car: 900, van: 1050, bigvan: 1815 },
      port_libreville: { car: 1330, van: 1500, bigvan: 2605 },
      port_lome: { car: 800, van: 920, bigvan: 1790 },
      port_luanda: { car: 1280, van: 1450, bigvan: 3045 },
      port_malabo: { car: 1190, van: 1340, bigvan: 2475 },
      port_monrovia: { car: 1350, van: 1500, bigvan: 2580 },
      port_nouakchott: { car: 1070, van: 1235, bigvan: 2240 },
      port_pointe_noire: { car: 1135, van: 1255, bigvan: 2420 },
      port_takoradi: { car: 890, van: 1040, bigvan: 2115 },
      port_tema: { car: 890, van: 1040, bigvan: 2115 },
    },
  };

  const RORO_CATEGORY_SVG = {
    car: '<svg viewBox="0 0 64 30" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 19.5c1.2-5 5-6.3 12.6-6.3 3.6-4.6 12-4.6 15.6 0C45 13.1 57 13.9 57 19.5"/><path d="M7 19.5h50"/><circle cx="18.5" cy="22.4" r="3.5"/><circle cx="45.5" cy="22.4" r="3.5"/><path d="M22 22.4h20"/></svg>',
    van: '<svg viewBox="0 0 64 30" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="6.5" width="29" height="13" rx="2"/><path d="M35 11h9.5l7.5 5v3.5H6"/><circle cx="17" cy="22.4" r="3.5"/><circle cx="46" cy="22.4" r="3.5"/><path d="M20.5 22.4h21.9"/></svg>',
    bigvan: '<svg viewBox="0 0 64 30" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5.5" width="33" height="14" rx="2"/><path d="M37 11.5h10.5L56 18v1.5H37"/><circle cx="15" cy="22.4" r="3.6"/><circle cx="47" cy="22.4" r="3.6"/><path d="M18.6 22.4h24.8"/></svg>',
  };

  function roroCategoryButtons(activeKey) {
    return Object.keys(RORO_CATEGORIES)
      .map((key) => {
        const cat = RORO_CATEGORIES[key];
        const active = key === activeKey;
        return `<button type="button" class="roro-category${active ? ' is-active' : ''}" data-category="${key}" role="radio" aria-checked="${active ? 'true' : 'false'}">
          <span class="roro-category-icon">${RORO_CATEGORY_SVG[key]}</span>
          <span class="roro-category-name">${esc(cat.label)}</span>
          <span class="roro-category-desc">${esc(cat.desc)}</span>
        </button>`;
      })
      .join('');
  }

  function roroDimensions() {
    return { length: null, width: null, height: null };
  }

  /* Détection automatique (mockup) : il faut les 3 dimensions.
     > 7 m / > 2,3 m / > 3 m → Big Van ; L 5–7, l 1,9–2,3, H 2–3 → Small Van ;
     ≤ 5 / ≤ 2 / ≤ 1,8 → Car ; sinon dimensions ambiguës. */
  function roroDetectCategory(dim) {
    const { length, width, height } = dim;
    if (length == null || width == null || height == null) return { status: 'incomplete' };
    if (length > 7 || width > 2.3 || height > 3) {
      const reason = length > 7 ? 'L > 7 m' : width > 2.3 ? 'l > 2,3 m' : 'H > 3 m';
      return { status: 'detected', category: 'bigvan', name: 'Big Van', reason };
    }
    if (length >= 5 && length <= 7 && width >= 1.9 && width <= 2.3 && height >= 2 && height <= 3) {
      return { status: 'detected', category: 'van', name: 'Small Van', reason: 'L 5–7 m, l 1,9–2,3 m, H 2–3 m' };
    }
    if (length <= 5 && width <= 2 && height <= 1.8) {
      return { status: 'detected', category: 'car', name: 'Car', reason: 'L ≤ 5 m, l ≤ 2 m, H ≤ 1,8 m' };
    }
    return { status: 'ambiguous' };
  }

  function renderRoro(params) {
    state.roro = initRoroState(params || {});
    const s = state.roro;
    const vehicle = s.vehicle || {};
    const contact = state.user ? { name: state.user.name, email: state.user.email, phone: state.user.phone } : loadContact();
    const withPickupBool = s.mode !== 'dropoff';

    shell(
      `
      <section class="contact-intro">
        <div class="container">
          <h1>Votre véhicule, vos références<br />et c’est tout</h1>
          <p>Étape 1 sur 2 — véhicule, acheminement et destination. À l’étape suivante, vos coordonnées pour l’envoi de la commande.</p>
        </div>
      </section>

      <div class="container contact-section form-section">
        <form id="roro-form" class="roro-form" novalidate>

          <section class="card form-card" aria-labelledby="roro-step-vehicle">
            <h2 class="card-title" id="roro-step-vehicle">Véhicule</h2>
            ${
              state.user && state.user.vehicles && state.user.vehicles.length
                ? `<div class="form-group"><label class="contact-label" for="roro-saved-vehicle">Référence enregistrée</label>
                    <select class="contact-input destination-select" id="roro-saved-vehicle">
                      <option value="">— Choisir un véhicule enregistré —</option>
                      ${state.user.vehicles
                        .map((v) => `<option value="${esc(v.id)}">${esc(v.brand)} ${esc(v.model)}${v.vin ? ` · ${esc(v.vin)}` : ''}</option>`)
                        .join('')}
                    </select>
                  </div>`
                : ''
            }

            <div class="form-group">
              <span class="contact-label" id="roro-category-label">Catégorie de véhicule <span class="required">*</span></span>
              <div class="roro-categories" id="roro-categories" role="radiogroup" aria-labelledby="roro-category-label">
                ${roroCategoryButtons(s.category)}
              </div>
            </div>

            <div class="form-group">
              <span class="contact-label">Dimensions du véhicule <span class="required">*</span></span>
              <div class="roro-dims">
                <input class="contact-input" id="roro-length" type="number" min="0" max="30" step="0.1" inputmode="decimal" placeholder="Long. (m)" aria-label="Longueur en mètres" />
                <input class="contact-input" id="roro-width" type="number" min="0" max="10" step="0.1" inputmode="decimal" placeholder="Larg. (m)" aria-label="Largeur en mètres" />
                <input class="contact-input" id="roro-height" type="number" min="0" max="10" step="0.1" inputmode="decimal" placeholder="Haut. (m)" aria-label="Hauteur en mètres" />
              </div>
              <p class="roro-detection" id="roro-detection" aria-live="polite">${icon('info', 14)}<span>Remplissez les 3 dimensions pour une détection automatique</span></p>
            </div>

            <div class="form-group">
              <label class="contact-label" for="roro-photo-input">Photo du véhicule <span class="required">*</span></label>
              <input id="roro-photo-input" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" hidden />
              <button type="button" class="roro-photo-drop" id="roro-photo-empty">
                ${icon('camera', 26)}
                <span class="roro-photo-title">Importer une photo</span>
                <span class="roro-photo-hint">JPG, PNG ou HEIC – max 5 Mo</span>
              </button>
              <figure class="roro-photo-preview" id="roro-photo-preview" hidden>
                <img id="roro-photo-img" alt="Aperçu du véhicule" />
                <figcaption class="roro-photo-badge" id="roro-photo-badge">Photo ajoutée</figcaption>
                <div class="roro-photo-actions">
                  <button type="button" class="btn btn-outline btn-sm" id="roro-photo-replace">${icon('refresh', 14)} Remplacer</button>
                  <button type="button" class="btn btn-ghost btn-sm" id="roro-photo-remove">${icon('trash', 14)} Supprimer</button>
                </div>
              </figure>
            </div>

            <div class="form-group">
              <label class="contact-label" for="roro-brand">Marque <span class="required">*</span></label>
              <input class="contact-input" id="roro-brand" type="text" value="${esc(vehicle.brand || '')}" placeholder="Ex. Toyota" autocomplete="off" />
            </div>
            <div class="form-group">
              <label class="contact-label" for="roro-model">Modèle <span class="required">*</span></label>
              <input class="contact-input" id="roro-model" type="text" value="${esc(vehicle.model || '')}" placeholder="Ex. Land Cruiser" autocomplete="off" />
            </div>
            <div class="form-group">
              <label class="contact-label" for="roro-year">Année <span class="required">*</span></label>
              <input class="contact-input" id="roro-year" type="number" min="1950" max="2030" value="${esc(vehicle.year || '')}" placeholder="Ex. 2020" />
            </div>
          </section>

          <section class="card form-card" aria-labelledby="roro-step-route">
            <h2 class="card-title" id="roro-step-route">Acheminement &amp; destination</h2>

            <div class="delivery-options" role="radiogroup" aria-label="Acheminement jusqu’au port">
              <label class="delivery-option${s.mode === 'pickup' ? ' is-selected' : ''}">
                <input type="radio" name="roro-mode" value="pickup" ${s.mode === 'pickup' ? 'checked' : ''} />
                <span class="delivery-radio"></span>
                <span class="delivery-text">Je souhaite que vous déplaciez mon véhicule jusqu’au port</span>
              </label>
              <label class="delivery-option${s.mode === 'dropoff' ? ' is-selected' : ''}">
                <input type="radio" name="roro-mode" value="dropoff" ${s.mode === 'dropoff' ? 'checked' : ''} />
                <span class="delivery-radio"></span>
                <span class="delivery-text">Je vais déplacer mon véhicule moi-même jusqu’au port</span>
              </label>
            </div>

            <div class="pickup-block" id="roro-pickup"${withPickupBool ? '' : ' hidden'}>
              <div class="form-group" style="margin: 14px 0 0;">
                <label class="contact-label" for="roro-address">Où se trouve le véhicule ? <span class="required">*</span></label>
                <input class="contact-input" id="roro-address" type="text" value="${esc((s.location && s.location.displayName) || '')}" placeholder="Ex. Liège, Belgique" autocomplete="street-address" />
              </div>
            </div>
            <p class="mode-help" id="roro-dropoff-help"${withPickupBool ? ' hidden' : ''}>${icon('info', 16)} Choisissez le port où vous déposerez le véhicule — le tarif dépend du terminal de départ. Le navire et la date de dépôt vous seront confirmés par Travex.</p>

            <div class="form-group" style="margin-top: 14px;" id="roro-departure-block">
              <label class="contact-label" for="roro-departure-port">Port de départ <span class="required">*</span></label>
              <select class="contact-input destination-select" id="roro-departure-port">
                <option value="port_antwerp"${s.departurePort === 'port_antwerp' ? ' selected' : ''}>Anvers (Belgique)</option>
                <option value="port_hamburg"${s.departurePort === 'port_hamburg' ? ' selected' : ''}>Hambourg (Allemagne)</option>
              </select>
              <p class="mode-help departure-help" id="roro-departure-hint">${icon('info', 16)} Choisissez le terminal où vous déposerez le véhicule.</p>
            </div>

            <div class="form-group" style="margin-top: 14px;">
              <label class="contact-label" for="roro-destination">Destination du véhicule <span class="required">*</span></label>
              <select class="contact-input destination-select" id="roro-destination">
                <option value="">Sélectionnez une destination</option>
                ${RORO_DESTINATIONS.map((destination) => `<option value="${destination.id}"${s.destination === destination.id ? ' selected' : ''}>${esc(destination.label)}</option>`).join('')}
              </select>
            </div>


            <div class="roro-quote" id="roro-quote" aria-live="polite">
              <span class="roro-quote-label" id="roro-quote-label">Estimation de votre cotation d’expédition</span>
              <strong class="roro-quote-price" id="roro-quote-price">—&nbsp;€ <small>TTC</small></strong>
              <p class="roro-quote-note" id="roro-quote-note" hidden>${icon('info', 16)} Les Big Van font l’objet d’une cotation personnalisée : Travex étudie votre demande et vous répond sous 24 h ouvrées. Aucun montant n’est affiché en ligne.</p>
            </div>
          </section>


          <button class="btn btn-primary btn-block btn-lg" id="roro-next" type="button" disabled>Votre expédition ${icon('arrow-right', 18)}</button>
          <p class="form-hint contact-note">${icon('lock', 14)} Étape 1 sur 2 — véhicule, acheminement et destination. Cliquez sur « Votre expédition » pour saisir vos coordonnées et envoyer votre commande.</p>
        </form>
      </div>

      `,
      { active: 'roro' }
    );
    bindRoro();
  }

  function bindRoro() {
    const s = state.roro;
    const inputEl = document.getElementById('roro-address');
    const panelEl = null; // bande supprimée à la demande d’un client : seul le prix compte
    const pickupBlock = document.getElementById('roro-pickup');
    const dropoffHelp = document.getElementById('roro-dropoff-help');
    const destinationSel = document.getElementById('roro-destination');
    const nextBtn = document.getElementById('roro-next');

    const currentMode = () => {
      const checked = document.querySelector('input[name="roro-mode"]:checked');
      return checked ? checked.value : 'pickup';
    };

    const brandInput = () => document.getElementById('roro-brand');
    const modelInput = () => document.getElementById('roro-model');
    const yearInput = () => document.getElementById('roro-year');

    const departureSel = () => document.getElementById('roro-departure-port');
    const currentDepartureId = () => {
      const select = departureSel();
      const value = select ? select.value : 'port_antwerp';
      return RORO_RATES[value] ? value : 'port_antwerp';
    };
    const currentRate = () => {
      const dest = destinationSel ? destinationSel.value : '';
      const grid = RORO_RATES[currentDepartureId()];
      const line = grid ? grid[dest] : null;
      return line ? line[s.category] : null;
    };
    const currentDestination = () => RORO_DESTINATIONS.find((destination) => destination.id === (destinationSel ? destinationSel.value : '')) || null;

    const priceEl = document.getElementById('roro-quote-price');
    const detectionEl = document.getElementById('roro-detection');
    const categoryWrap = document.getElementById('roro-categories');

    const fmtDim = (value) => (value == null || !Number.isFinite(value) ? null : String(Math.round(value * 10) / 10));
    /* Montant complet : « 1 105,65 » ou « 835 » selon les centimes, français. */
    const fmtEuroParts = (n) => Number(n).toLocaleString(intlTag(), { minimumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2, maximumFractionDigits: 2 });
    const validate = () => {
      const dims = s.dimensions;
      const mode = currentMode();
      const ok =
        dims.length > 0 && dims.width > 0 && dims.height > 0 &&
        !!s.photoUrl &&
        !!(brandInput() && brandInput().value.trim()) &&
        !!(modelInput() && modelInput().value.trim()) &&
        !!(yearInput() && yearInput().value.trim()) &&
        (mode === 'dropoff' || !!(inputEl && inputEl.value.trim())) &&
        !!(destinationSel && destinationSel.value) &&
        true;
      if (nextBtn) nextBtn.disabled = !ok;
    };
    const refreshQuoteBox = () => {
      const mode = currentMode();
      const isQuote = s.category === 'bigvan';
      const rate = isQuote ? null : currentRate();
      s.price = rate;
      /* Enlèvement : le prix du trajet jusqu'au port est additionné au transit — un seul prix. */
      const pickup = !isQuote && mode === 'pickup' ? portageEstimate(s.distance) : null;
      const quoteLabelEl = document.getElementById('roro-quote-label');
      const noteEl = document.getElementById('roro-quote-note');
      let priceHtml = '—&nbsp;€ <small>TTC</small>';
      let quoteLabel = 'Estimation de votre cotation d’expédition';
      if (isQuote) {
        priceHtml = 'Sur cotation <small>après étude</small>';
        quoteLabel = 'Big Van — demande sur cotation';
      } else if (rate != null && pickup) {
        priceHtml = `${fmtEuroParts(rate + pickup.amount)}&nbsp;€ <small>TTC</small>`;
        quoteLabel = 'Estimation expédition';
      } else if (rate != null) {
        priceHtml = `${fmtEuroParts(rate)}&nbsp;€ <small>TTC</small>`;
      } else if (!(destinationSel && destinationSel.value)) {
        /* Aucun prix avant le choix de la destination du véhicule. */
        priceHtml = '—&nbsp;€ <small>TTC</small>';
        quoteLabel = 'Choisissez la destination du véhicule';
      }
      if (priceEl) priceEl.innerHTML = priceHtml;
      if (quoteLabelEl) quoteLabelEl.textContent = quoteLabel;
      if (noteEl) noteEl.hidden = !isQuote;
      if (categoryWrap) {
        categoryWrap.querySelectorAll('.roro-category').forEach((button) => {
          const active = button.dataset.category === s.category;
          button.classList.toggle('is-active', active);
          button.setAttribute('aria-checked', active ? 'true' : 'false');
        });
      }
      validate();
    };
    const setDetection = (kind, messageHtml) => {
      if (!detectionEl) return;
      detectionEl.classList.remove('is-info', 'is-success', 'is-warn');
      detectionEl.classList.add(kind === 'success' ? 'is-success' : kind === 'warn' ? 'is-warn' : 'is-info');
      detectionEl.innerHTML = `${icon(kind === 'success' ? 'check' : kind === 'warn' ? 'alert' : 'info', 14)}<span>${messageHtml}</span>`;
    };
    const paintCategory = (key) => {
      if (!RORO_CATEGORIES[key]) return;
      s.category = key;
      refreshQuoteBox();
    };

    if (categoryWrap) {
      categoryWrap.addEventListener('click', (event) => {
        const button = event.target.closest('.roro-category');
        if (!button || !categoryWrap.contains(button)) return;
        paintCategory(button.dataset.category);
      });
    }
    const dimInputs = [
      ['roro-length', 'length'],
      ['roro-width', 'width'],
      ['roro-height', 'height'],
    ];
    const readDimensions = () => {
      const dim = roroDimensions();
      dimInputs.forEach(([id, key]) => {
        const input = document.getElementById(id);
        const value = input ? parseFloat(input.value) : NaN;
        dim[key] = Number.isFinite(value) && value > 0 ? Math.round(value * 10) / 10 : null;
      });
      return dim;
    };
    dimInputs.forEach(([id]) => {
      const input = document.getElementById(id);
      if (!input) return;
      input.addEventListener('input', () => {
        s.dimensions = readDimensions();
        const detected = roroDetectCategory(s.dimensions);
        if (detected.status === 'incomplete') {
          setDetection('info', 'Remplissez les 3 dimensions pour une détection automatique');
        } else if (detected.status === 'ambiguous') {
          setDetection('warn', 'Dimensions ambiguës — choisissez manuellement la catégorie');
        } else {
          setDetection('success', `Votre véhicule correspond à un <strong>${esc(detected.name)}</strong> (${esc(detected.reason)})`);
          if (s.category !== detected.category) s.category = detected.category;
        }
        refreshQuoteBox();
      });
    });
    if (destinationSel) destinationSel.addEventListener('change', refreshQuoteBox);
    const departureChange = departureSel();
    if (departureChange) departureChange.addEventListener('change', refreshQuoteBox);

    /* ------------------------------- Photo véhicule ------------------------------ */
    const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
    const photoInput = document.getElementById('roro-photo-input');
    const photoEmpty = document.getElementById('roro-photo-empty');
    const photoPreview = document.getElementById('roro-photo-preview');
    const photoImg = document.getElementById('roro-photo-img');
    const photoBadge = document.getElementById('roro-photo-badge');
    const photoReplace = document.getElementById('roro-photo-replace');
    const photoRemove = document.getElementById('roro-photo-remove');

    const showPhoto = (src, label) => {
      if (photoEmpty) photoEmpty.hidden = true;
      if (photoPreview) photoPreview.hidden = false;
      if (photoImg) photoImg.src = src;
      if (photoBadge) photoBadge.textContent = label;
    };
    const clearPhoto = () => {
      s.photoUrl = null;
      s.photoName = null;
      if (photoInput) photoInput.value = '';
      if (photoPreview) photoPreview.hidden = true;
      if (photoEmpty) photoEmpty.hidden = false;
      refreshQuoteBox();
    };
    const handlePhotoFile = (file) => {
      if (!file) return;
      const hasType = /^image\/(jpe?g|png|webp|heic|heif)$/i.test(file.type || '');
      const hasExt = /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name || '');
      if (!hasType && !hasExt) {
        toast('Photo invalide : JPG, PNG ou HEIC uniquement.', 'error');
        return;
      }
      if (file.size > MAX_PHOTO_BYTES) {
        toast('Photo trop lourde : 5 Mo maximum.', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        const dataUrl = String(reader.result || '');
        showPhoto(dataUrl, 'Envoi de la photo…');
        if (photoReplace) photoReplace.disabled = true;
        if (photoRemove) photoRemove.disabled = true;
        try {
          const res = await T.api.post('/api/public/vehicle-photo', { dataUrl });
          s.photoUrl = res.url;
          s.photoName = file.name || 'photo.jpg';
          showPhoto(dataUrl, 'Photo ajoutée');
          refreshQuoteBox();
        } catch (err) {
          clearPhoto();
          toast(err.message || 'Envoi de la photo impossible.', 'error');
        } finally {
          if (photoReplace) photoReplace.disabled = false;
          if (photoRemove) photoRemove.disabled = false;
        }
      };
      reader.onerror = () => toast('Lecture de la photo impossible.', 'error');
      reader.readAsDataURL(file);
    };
    if (photoEmpty && photoInput) photoEmpty.addEventListener('click', () => photoInput.click());
    if (photoInput) photoInput.addEventListener('change', () => handlePhotoFile(photoInput.files && photoInput.files[0]));
    if (photoReplace && photoInput) photoReplace.addEventListener('click', () => photoInput.click());
    if (photoRemove) photoRemove.addEventListener('click', clearPhoto);

    ['roro-brand', 'roro-model', 'roro-year'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', validate);
    });
    if (inputEl) inputEl.addEventListener('input', validate);

    /* --------------------- Acheminement & calcul du port -------------------- */
    const widget = createPickupWidget({
      inputEl,
      panelEl,
      onUpdate: (result) => {
        s.location = result.location;
        s.port = result.port;
        s.autoPort = result.autoPort;
        s.distance = result.distance;
        if (currentMode() === 'pickup' && result.port) {
          const select = departureSel();
          if (select) select.value = result.port.id;
        }
        refreshQuoteBox();
        /* Un calcul lancé avant le changement de mode ne doit rien réafficher en dépôt direct. */
        if (currentMode() !== 'pickup') return;
      },
    });
    state.roroWidget = widget;

    /* Le bloc « localisation » n’existe que pour l’enlèvement : en dépôt direct, le
       formulaire se réduit aux références du véhicule. */
    const paintModes = () => {
      const mode = currentMode();
      const withPickup = mode === 'pickup';
      $$('.delivery-option').forEach((label) => {
        const input = label.querySelector('input');
        label.classList.toggle('is-selected', !!(input && input.checked));
      });
      if (pickupBlock) pickupBlock.hidden = !withPickup;
      if (dropoffHelp) dropoffHelp.hidden = withPickup;
      const select = departureSel();
      const hint = document.getElementById('roro-departure-hint');
      if (select) {
        select.disabled = withPickup;
        if (withPickup && s.port) select.value = s.port.id;
      }
      const departureBlock = document.getElementById('roro-departure-block');
      if (departureBlock) departureBlock.hidden = withPickup;
      if (hint) {
        hint.innerHTML = withPickup
          ? `${icon('info', 16)} Port retenu automatiquement : le plus proche de votre véhicule.`
          : `${icon('info', 16)} Choisissez le terminal où vous déposerez le véhicule.`;
      }
      s.mode = mode;
      refreshQuoteBox();
      validate();
    };
    $$('input[name="roro-mode"]').forEach((input) => {
      input.addEventListener('change', () => {
        paintModes();
        if (currentMode() === 'pickup') widget.render();
      });
    });
    paintModes();
    /* Le bloc s’ouvre sur son mode d’emploi ; rien n’est calculé tant que la ville manque. */
    if (currentMode() === 'pickup') widget.refresh();
    refreshQuoteBox();

    const savedSelect = document.getElementById('roro-saved-vehicle');
    if (savedSelect) {
      savedSelect.addEventListener('change', () => {
        const vehicle = (state.user.vehicles || []).find((v) => v.id === savedSelect.value);
        if (!vehicle) return;
        const set = (id, val) => {
          const el = document.getElementById(id);
          if (el) el.value = val || '';
        };
        set('roro-brand', vehicle.brand);
        set('roro-model', vehicle.model);
        set('roro-year', vehicle.year);
        validate();
      });
    }

    /* L’étape 1 ne soumet rien : le bouton « Votre expédition » capture le brouillon et mène à la page cachée des coordonnées. */
    document.getElementById('roro-form').addEventListener('submit', (event) => event.preventDefault());
    if (nextBtn) nextBtn.addEventListener('click', async () => {
      if (nextBtn.disabled) return;
      const mode = currentMode();
      const vehicle = {
        brand: brandInput().value.trim(),
        model: modelInput().value.trim(),
        year: yearInput().value,
        dimensions: { ...s.dimensions },
      };

      /* La ville a pu être saisie sans appuyer sur Entrée : on tente la résolution avant de refuser. */
      if (mode === 'pickup' && (!s.location || !s.port)) await widget.refresh();
      const location = mode === 'pickup' ? s.location : null;
      const targetPort = mode === 'pickup' ? s.port : null;
      const distance = mode === 'pickup' ? s.distance : null;
      if (mode === 'pickup' && (!location || !targetPort)) {
        toast('Indiquez la ville du véhicule.', 'error');
        if (inputEl) inputEl.focus();
        return;
      }
      if (!vehicle.brand && !vehicle.model) return toast('Indiquez la marque et le modèle du véhicule.', 'error');
      if (!s.photoUrl) {
        toast('Ajoutez une photo du véhicule.', 'error');
        if (photoEmpty) photoEmpty.focus();
        return;
      }
      const destination = currentDestination();
      if (!destination) return toast('Sélectionnez une destination.', 'error');

      s.draft = {
        vehicle,
        category: s.category,
        mode,
        brand: vehicle.brand,
        model: vehicle.model,
        year: vehicle.year,
        destinationId: destination.id,
        destinationLabel: destination.label,
        departurePortId: currentDepartureId(),
        location,
        port: targetPort,
        distance: distance || null,
        pickupAddress: inputEl ? inputEl.value.trim() : '',
        photoUrl: s.photoUrl,
      };
      navigate('#/roro/coordonnees');
    });
  }

  /* ------- Expédition — étape 2 (page cachée) : vos coordonnées ------- */
  function renderRoroContact() {
    const s = state.roro;
    const draft = s && s.draft;
    if (!draft) {
      toast('Votre véhicule et votre destination d’abord.', 'error');
      location.hash = '#/roro';
      return;
    }
    const contact = state.user ? { name: state.user.name, email: state.user.email, phone: state.user.phone } : loadContact();
    const modeLine = draft.mode === 'pickup'
      ? `Travex déplace le véhicule jusqu’au port${draft.pickupAddress ? ` — ${esc(draft.pickupAddress)}` : ''}`
      : 'Vous déposez le véhicule au terminal';

    shell(
      `
      <section class="contact-intro">
        <div class="container">
          <p class="eyebrow">Votre expédition — étape 2 sur 2</p>
          <h1>Vos coordonnées</h1>
          <p>Expéditeur et destinataire du véhicule — nécessaires pour la livraison et les documents d’export.</p>
        </div>
      </section>

      <div class="container contact-section form-section">
        <form id="roro-contact-form" class="roro-form" novalidate>

          <section class="card form-card" aria-labelledby="roro-recap">
            <h2 class="card-title" id="roro-recap">Votre expédition</h2>
            <p style="margin: 2px 0 8px;"><strong>Véhicule :</strong> ${esc([draft.brand, draft.model].filter(Boolean).join(' ') || '—')}${draft.year ? ` (${esc(draft.year)})` : ''}</p>
            <p style="margin: 2px 0 8px;"><strong>Acheminement :</strong> ${modeLine}</p>
            <p style="margin: 2px 0 8px;"><strong>Destination :</strong> ${esc(draft.destinationLabel || '—')}</p>
            <a class="link-arrow" href="#/roro">${icon('chevron-left', 14)} Modifier le véhicule et la destination</a>
          </section>

          <section class="card form-card" aria-labelledby="roro-step-contact">
            <h2 class="card-title" id="roro-step-contact">Vos coordonnées</h2>

            <div class="divider"><span>Expéditeur</span></div>
            <div class="form-group"><label class="contact-label" for="roro-name">Nom complet <span class="required">*</span></label><input class="contact-input" id="roro-name" type="text" value="${esc(contact.name || '')}" placeholder="Votre nom" autocomplete="name" /></div>
            <div class="form-group"><label class="contact-label" for="roro-phone">Téléphone / WhatsApp <span class="required">*</span></label><input class="contact-input" id="roro-phone" type="tel" value="${esc(contact.phone || '')}" placeholder="+49 176 50618495" autocomplete="tel" /></div>
            <div class="form-group"><label class="contact-label" for="roro-email">E-mail ou téléphone <span class="required">*</span></label><input class="contact-input" id="roro-email" type="email" value="${esc(contact.email || '')}" placeholder="vous@exemple.com" autocomplete="email" /></div>
            <div class="form-group"><label class="contact-label" for="roro-sender-address">Adresse de l’expéditeur <span class="required">*</span></label><input class="contact-input" id="roro-sender-address" type="text" value="${esc(contact.address || '')}" placeholder="Ex. Rue des Forges 12, 4100 Seraing, Belgique" autocomplete="street-address" /></div>

            <div class="divider"><span>Destinataire du véhicule</span></div>
            <div class="form-group"><label class="contact-label" for="roro-recipient-name">Nom du destinataire <span class="required">*</span></label><input class="contact-input" id="roro-recipient-name" type="text" value="${esc(contact.recipientName || '')}" placeholder="Nom complet" autocomplete="off" /></div>
            <div class="form-group"><label class="contact-label" for="roro-recipient-phone">Téléphone / WhatsApp du destinataire <span class="required">*</span></label><input class="contact-input" id="roro-recipient-phone" type="tel" value="${esc(contact.recipientPhone || '')}" placeholder="+237 6 00 00 00 00" autocomplete="off" /></div>
            <div class="form-group"><label class="contact-label" for="roro-recipient-email">E-mail du destinataire <span class="required">*</span></label><input class="contact-input" id="roro-recipient-email" type="email" value="${esc(contact.recipientEmail || '')}" placeholder="destinataire@exemple.com" autocomplete="off" /></div>
            <div class="form-group"><label class="contact-label" for="roro-recipient-address">Adresse du destinataire <span class="required">*</span></label><input class="contact-input" id="roro-recipient-address" type="text" value="${esc(contact.recipientAddress || '')}" placeholder="Ex. Quartier Bonabéri, Douala, Cameroun" autocomplete="off" /></div>
          </section>

          <button class="btn btn-primary btn-block btn-lg" id="roro-submit" type="submit" disabled>Envoyer ma commande ${icon('send', 18)}</button>
          <p class="form-hint contact-note">${icon('lock', 14)} Aucun compte requis. Un numéro de commande vous est confirmé à l’écran, et Travex vous répond par e-mail ou WhatsApp.</p>
        </form>
      </div>
      `,
      { active: 'roro' }
    );
    bindRoroContact();
  }

  function bindRoroContact() {
    const s = state.roro;
    const draft = s.draft;
    const contactForm = document.getElementById('roro-contact-form');
    const submitBtn = document.getElementById('roro-submit');

    const nameInput = () => document.getElementById('roro-name');
    const phoneInput = () => document.getElementById('roro-phone');
    const emailInput = () => document.getElementById('roro-email');
    const senderAddressInput = () => document.getElementById('roro-sender-address');
    const recipientNameInput = () => document.getElementById('roro-recipient-name');
    const recipientPhoneInput = () => document.getElementById('roro-recipient-phone');
    const recipientEmailInput = () => document.getElementById('roro-recipient-email');
    const recipientAddressInput = () => document.getElementById('roro-recipient-address');

    const validate = () => {
      const ok =
        !!(nameInput() && nameInput().value.trim()) &&
        !!(phoneInput() && phoneInput().value.trim()) &&
        !!(emailInput() && emailInput().value.trim()) &&
        !!(senderAddressInput() && senderAddressInput().value.trim()) &&
        !!(recipientNameInput() && recipientNameInput().value.trim()) &&
        !!(recipientPhoneInput() && recipientPhoneInput().value.trim()) &&
        !!(recipientEmailInput() && recipientEmailInput().value.trim()) &&
        !!(recipientAddressInput() && recipientAddressInput().value.trim());
      if (submitBtn) submitBtn.disabled = !ok;
    };
    ['roro-name', 'roro-phone', 'roro-email', 'roro-sender-address', 'roro-recipient-name', 'roro-recipient-phone', 'roro-recipient-email', 'roro-recipient-address'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', validate);
    });
    validate();

    contactForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = submitBtn;

      const contact = {
        name: nameInput().value.trim(),
        phone: phoneInput().value.trim(),
        email: emailInput().value.trim(),
        address: senderAddressInput() ? senderAddressInput().value.trim() : '',
        recipientName: recipientNameInput() ? recipientNameInput().value.trim() : '',
        recipientPhone: recipientPhoneInput() ? recipientPhoneInput().value.trim() : '',
        recipientEmail: recipientEmailInput() ? recipientEmailInput().value.trim() : '',
        recipientAddress: recipientAddressInput() ? recipientAddressInput().value.trim() : '',
        city: draft.location ? draft.location.city || draft.pickupAddress : '',
        country: draft.location ? draft.location.country || '' : '',
      };
      if (!contact.name) return toast('Indiquez votre nom.', 'error');
      if (!contact.phone && !contact.email) return toast('Indiquez un téléphone ou un e-mail.', 'error');
      if (!contact.address) return toast('Indiquez l’adresse de l’expéditeur.', 'error');
      if (!contact.recipientName) return toast('Indiquez le nom du destinataire.', 'error');
      if (!contact.recipientPhone) return toast('Indiquez le téléphone du destinataire.', 'error');
      if (!contact.recipientEmail) return toast('Indiquez l’e-mail du destinataire.', 'error');
      if (!contact.recipientAddress) return toast('Indiquez l’adresse du destinataire.', 'error');

      const isBigVan = draft.category === 'bigvan';
      const destination = RORO_DESTINATIONS.find((d) => d.id === draft.destinationId) || { id: draft.destinationId, label: draft.destinationLabel };
      const mode = draft.mode;
      const location = mode === 'pickup' ? draft.location : null;
      const targetPort = mode === 'pickup' ? draft.port : null;
      const distance = mode === 'pickup' ? draft.distance : null;
      const estimate = isBigVan ? null : portageEstimate(distance);
      const departureGrid = draft.mode === 'pickup' && targetPort ? targetPort.id : draft.departurePortId;
      const grid = RORO_RATES[departureGrid];
      const line = grid ? grid[destination.id] : null;
      const rate = isBigVan ? null : (line ? line[draft.category] : null);
      setLoading(button, true, 'Envoi…');
      try {
        const payload = {
          vehicle: draft.vehicle,
          category: draft.category,
          quoteMode: isBigVan ? 'sur-devis' : 'estimate',
          roroRate: rate,
          destinationName: destination.label,
          photo: draft.photoUrl,
          toPortId: destination.id,
          pickup: location
            ? {
                mode,
                city: location.city || '',
                country: location.country || '',
                address: draft.pickupAddress || '',
                portId: targetPort.id,
                portName: targetPort.name,
                automatic: true,
                distanceKm: distance ? Math.round(distance.km * 10) / 10 : null,
                distanceMode: distance ? distance.mode : null,
                pricePerKm: PORTAGE_PRICE_PER_KM,
                amount: estimate ? estimate.amount : null,
                currency: PORTAGE_CURRENCY,
              }
            : { mode },
        };
        payload.fromPortId = mode === 'pickup' && targetPort ? targetPort.id : draft.departurePortId;
        const distancePayload = distance
          ? {
              km: distance.km,
              durationMin: distance.durationMin,
              mode: distance.mode,
              from: { lat: location.lat, lng: location.lng, name: location.name || location.city || 'Véhicule' },
              to: { lat: targetPort.lat, lng: targetPort.lng, name: targetPort.name },
            }
          : null;
        const data = await T.api.post('/api/quotes', { type: 'roro', contact, payload, distance: distancePayload });
        state.lastQuote = data.quote;
        saveContact(contact);
        if (state.user) await refreshUser();
        state.roro = null;
        navigate('#/confirmation');
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        setLoading(button, false);
      }
    });
  }

  /* ------------------ Publicité : Groupage & conteneurs ------------------ */
  function renderGroupage() {
    shell(
      `
      <section class="page-hero page-hero--image">
        <div class="container">
          <p class="eyebrow">Groupage &amp; conteneurs</p>
          <h1>Des conteneurs à votre disposition</h1>
          <p class="lead">Groupage (LCL) ou conteneur complet (FCL) : vos marchandises trouvent toujours une place — depuis Anvers et Hambourg, vers nos ports d’Afrique.</p>
          <a class="btn btn-primary" href="#/service/svc_groupage">Obtenir une cotation ${icon('arrow-right', 18)}</a>
        </div>
      </section>

      <div class="container section">
        <div class="svcslider" id="svc-slider" aria-roledescription="carousel" aria-label="Nos services">
          <div class="svcslider-viewport">
            <div class="svcslide active" data-index="0"><span class="svcslide-ic">${icon('container', 34)}</span><b>Conteneurs 20’ &amp; 40’</b><p>Dry ou High Cube : chargés à votre adresse ou à notre dépôt, selon vos besoins.</p></div>
            <div class="svcslide" data-index="1"><span class="svcslide-ic">${icon('box', 34)}</span><b>Groupage (LCL)</b><p>Vos lots partagent un conteneur : vous ne payez que l’espace réellement utilisé.</p></div>
            <div class="svcslide" data-index="2"><span class="svcslide-ic">${icon('ship', 34)}</span><b>Conteneur complet (FCL)</b><p>Un conteneur entier dédié, scellé jusqu’au port d’arrivée.</p></div>
          </div>
          <div class="svcslider-nav">
            <button class="svcslider-arrow" type="button" data-svc-prev aria-label="Service précédent">${icon('chevron-left', 20)}</button>
            <div class="svcslider-dots">
              <button class="svcdot active" type="button" data-svc-dot="0" aria-label="Conteneurs 20’ &amp; 40’"></button>
              <button class="svcdot" type="button" data-svc-dot="1" aria-label="Groupage (LCL)"></button>
              <button class="svcdot" type="button" data-svc-dot="2" aria-label="Conteneur complet (FCL)"></button>
            </div>
            <button class="svcslider-arrow" type="button" data-svc-next aria-label="Service suivant">${icon('chevron-right', 20)}</button>
          </div>
        </div>
      </div>

      <div class="container section">
        <p class="eyebrow">Nos conteneurs</p>
        <h2 class="xh-h2">Le format qu’il vous faut</h2>
        <div class="fleet-grid">
          <figure class="fleet-card">
            <img src="/img/containers/20ft.jpg" alt="Conteneur 20 pieds Travex" loading="lazy" />
            <figcaption><b>Conteneur 20 pieds</b><span>33,2 m³ — 6,06 × 2,44 × 2,59 m</span></figcaption>
          </figure>
          <figure class="fleet-card">
            <img src="/img/containers/40ft.jpg" alt="Conteneur 40 pieds Travex" loading="lazy" />
            <figcaption><b>Conteneur 40 pieds</b><span>67,7 m³ — 12,19 × 2,44 × 2,59 m</span></figcaption>
          </figure>
          <figure class="fleet-card">
            <img src="/img/containers/40ft-hc.jpg" alt="Conteneur 40 pieds High Cube Travex" loading="lazy" />
            <figcaption><b>Conteneur 40 pieds High Cube</b><span>76,4 m³ — 12,19 × 2,44 × 2,90 m</span></figcaption>
          </figure>
        </div>
      </div>

      <div class="container section">
        <div class="groupage-how">
        <p class="eyebrow">Comment ça marche</p>
        <h2 class="xh-h2">Trois étapes, sans complication</h2>
        <div class="xh-how">
          <div class="xh-step"><i>1</i><b>Cotation groupage</b><span>Réponse sous 24 h ouvrées</span></div>
          <div class="xh-step"><i>2</i><b>Chargement</b><span>Conteneur scellé au départ</span></div>
          <div class="xh-step"><i>3</i><b>Arrivée</b><span>En Afrique et au Moyen-Orient</span></div>
        </div>
        </div>
      </div>

      <section class="xh-cta">
        <h2>Vos marchandises ont une place</h2>
        <p>Cotation sous 24 h ouvrées, du lundi au samedi.</p>
        <a class="xh-btn" href="#/service/svc_groupage">Obtenir une cotation ${icon('arrow-right', 20)}</a><br />
        <a class="groupage-contact-link" href="#/contact">Nous contacter</a>
      </section>
      `,
      { active: 'groupage' }
    );
    initSvcSlider();
  }

  function renderContact() {
    const contact = state.user ? { name: state.user.name, email: state.user.email, phone: state.user.phone } : loadContact();
    const prefillReply = contact.email || contact.phone || '';
    shell(
      `
      <section class="contact-intro">
        <div class="container">
          <h1>Parlons de votre projet</h1>
          <p>Notre équipe vous répond sous 24 h de lundi à dimanche.</p>
        </div>
      </section>

      <div class="container quick-contact">
        <a class="quick-card" href="https://wa.me/4917650618495" target="_blank" rel="noopener">
          <span class="quick-icon quick-icon-wa">${icon('whatsapp', 24)}</span>
          <span class="quick-title">WhatsApp</span>
          <span class="quick-sub">Réponse rapide</span>
        </a>
        <a class="quick-card" href="mailto:info@travex-global-forwarding.com">
          <span class="quick-icon quick-icon-mail">${icon('mail', 24)}</span>
          <span class="quick-title">E-mail</span>
          <span class="quick-sub">info@travex-global-forwarding.com</span>
        </a>
      </div>

      <section class="container contact-section">
        <form class="card form-card contact-card" id="contact-form" novalidate>
          <h2 class="card-title">Envoyez-nous un message</h2>

          <fieldset class="form-group contact-subjects-fieldset">
            <legend class="contact-label" id="contact-subject-label">Sujet de votre demande <span class="required">*</span></legend>
            <div class="subject-options" id="contact-subjects" role="radiogroup" aria-labelledby="contact-subject-label">
              ${CONTACT_SUBJECTS.map(
                (subject, index) => `<button type="button" class="subject-chip${index === 0 ? ' is-selected' : ''}" data-subject="${esc(subject)}" role="radio" aria-checked="${index === 0 ? 'true' : 'false'}">${esc(subject)}</button>`
              ).join('')}
            </div>
          </fieldset>

          <div class="form-group">
            <label class="contact-label" for="contact-name">Nom complet <span class="required">*</span></label>
            <input class="contact-input" id="contact-name" type="text" value="${esc(contact.name || '')}" placeholder="Votre nom" autocomplete="name" />
          </div>
          <div class="form-group">
            <label class="contact-label" for="contact-reply">E-mail ou téléphone <span class="required">*</span></label>
            <input class="contact-input" id="contact-reply" type="text" value="${esc(prefillReply)}" placeholder="vous@exemple.com ou +32…" autocomplete="email" />
          </div>
          <div class="form-group">
            <label class="contact-label" for="contact-message">Votre message <span class="required">*</span></label>
            <textarea class="contact-input contact-textarea" id="contact-message" placeholder="Décrivez votre projet, votre véhicule, vos dates…"></textarea>
          </div>

          <button class="btn btn-primary btn-block btn-lg contact-submit" id="contact-submit" type="submit" disabled>Envoyer mon message ${icon('send', 18)}</button>
          <p class="form-hint contact-note">${icon('lock', 14)} Aucun compte requis. Nous vous répondons sous 24 h ouvrées.</p>
        </form>
      </section>

      <section class="container contact-info">
        <div class="card info-card">
          <div class="info-row">
            <span class="info-icon">${icon('pin', 20)}</span>
            <span class="info-text"><span class="info-label">Siège social</span><span class="info-value">Im Brünnel 2, 77871 Renchen, Allemagne</span></span>
          </div>
          <div class="info-row">
            <span class="info-icon">${icon('phone', 20)}</span>
            <span class="info-text"><span class="info-label">Téléphone / WhatsApp</span><a class="info-value" href="tel:+4917650618495">+49 176 50618495</a></span>
          </div>
        </div>
        <div class="hours-card">
          <h3>${icon('clock', 18)} Horaires de réponse</h3>
          <div class="hours-row"><span class="day">Lundi – dimanche</span><span class="time">08:00 – 18:00</span></div>
          <span class="response-badge">${icon('check', 12)} Réponse sous 24 h ouvrées</span>
        </div>
      </section>

      <div class="success-overlay" id="contact-success" role="alertdialog" aria-modal="true" aria-labelledby="contact-success-title">
        <div class="success-icon">${icon('check', 40)}</div>
        <h2 id="contact-success-title">Message envoyé !</h2>
        <p>Merci pour votre message. Notre équipe vous répondra sous 24 h ouvrées par e-mail ou WhatsApp.</p>
        <button type="button" class="success-close" id="contact-success-close">Fermer</button>
      </div>
      `,
      { active: 'contact' }
    );
    bindContact();
  }

  function bindContact() {
    const form = document.getElementById('contact-form');
    if (!form) return;
    const nameInput = document.getElementById('contact-name');
    const replyInput = document.getElementById('contact-reply');
    const messageInput = document.getElementById('contact-message');
    const submit = document.getElementById('contact-submit');
    const subjectsWrap = document.getElementById('contact-subjects');
    const overlay = document.getElementById('contact-success');
    const closeButton = document.getElementById('contact-success-close');

    const validate = () => {
      const ok = !!(nameInput.value.trim() && replyInput.value.trim() && messageInput.value.trim());
      submit.disabled = !ok;
    };
    [nameInput, replyInput, messageInput].forEach((el) => el.addEventListener('input', validate));

    const subjectButtons = Array.from(subjectsWrap.querySelectorAll('.subject-chip'));
    const currentSubject = () => {
      const selected = subjectsWrap.querySelector('.subject-chip.is-selected');
      return selected ? selected.dataset.subject : 'Autre demande';
    };
    subjectButtons.forEach((button) => {
      button.addEventListener('click', () => {
        subjectButtons.forEach((item) => {
          const active = item === button;
          item.classList.toggle('is-selected', active);
          item.setAttribute('aria-checked', active ? 'true' : 'false');
        });
      });
    });

    const hideOverlay = () => {
      overlay.classList.remove('is-visible');
      overlay.setAttribute('aria-hidden', 'true');
    };
    if (closeButton) {
      closeButton.addEventListener('click', () => {
        hideOverlay();
        form.reset();
        /* form.reset() ramène le 1er sujet sélectionné au rendu initial */
        subjectButtons.forEach((item, index) => {
          item.classList.toggle('is-selected', index === 0);
          item.setAttribute('aria-checked', index === 0 ? 'true' : 'false');
        });
        validate();
        nameInput.focus();
      });
    }
    const onContactKeydown = (event) => {
      if (!overlay.isConnected) {
        document.removeEventListener('keydown', onContactKeydown);
        return;
      }
      if (event.key === 'Escape' && overlay.classList.contains('is-visible')) hideOverlay();
    };
    document.addEventListener('keydown', onContactKeydown);

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = submit;
      setLoading(button, true, 'Envoi…');
      try {
        await T.api.post('/api/contact', {
          name: nameInput.value.trim(),
          contact: replyInput.value.trim(),
          subject: currentSubject(),
          message: messageInput.value.trim(),
        });
        overlay.classList.add('is-visible');
        overlay.setAttribute('aria-hidden', 'false');
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        setLoading(button, false);
      }
    });
    overlay.setAttribute('aria-hidden', 'true');
    validate();
  }

  /* ------------------------------- Services ------------------------------ */

  function renderServices() {
    const services = state.content.services;
    shell(
      `
      <section class="page-hero page-hero-services">
        <div class="container">
          <p class="eyebrow">Autres services</p>
          <h1>Un accompagnement<br />de bout en bout</h1>
          <p class="lead">Dédouanement, transport routier, assurance cargo ou groupage : demandez votre cotation pour chaque service.</p>
        </div>
      </section>
      <div class="container">
        <div class="service-grid service-grid-large">
          ${services
            .map(
              (service) => `<a class="service-card" href="#/service/${encodeURIComponent(service.id)}">
                <span class="service-icon">${esc(service.icon || '🚚')}</span>
                <h3>${esc(service.name)}</h3>
                <p>${esc(service.description)}</p>
                <span class="link-arrow">Obtenir une cotation ${icon('arrow-right', 14)}</span>
              </a>`
            )
            .join('')}
        </div>
      </div>
      `,
      { active: 'services' }
    );
  }

  function renderServiceQuote(id) {
    const service = state.content.services.find((s) => s.id === id);
    if (!service) {
      shell(`<div class="container section">${emptyState('grid', 'Service introuvable', 'Ce service n’est plus disponible.', '<a class="btn btn-primary" href="#/services">Voir les services</a>')}</div>`, {
        active: 'services',
      });
      return;
    }
    const contact = state.user ? { name: state.user.name, email: state.user.email, phone: state.user.phone } : loadContact();
    shell(
      `
      <section class="page-hero page-hero-small">
        <div class="container">
          <a href="#/services" class="back-link">${icon('arrow-left', 16)} Tous les services</a>
          <p class="eyebrow">${esc(service.icon || '🚚')} ${esc(service.name)}</p>
          <h1>Demander une cotation</h1>
          <p class="lead">${esc(service.description)}</p>
        </div>
      </section>
      <div class="container narrow">
        <form class="card form-card" id="service-form" novalidate>
          <div class="field-grid two">
            <div class="field">
              <label for="sv-country">Pays</label>
              <select id="sv-country">${countryOptions(allCountries(), 'Cameroun')}</select>
            </div>
            <div class="field"><label for="sv-city">Ville</label><input id="sv-city" type="text" placeholder="Votre ville" /></div>
          </div>
          <div class="field">
            <label for="sv-details">Détails de votre besoin</label>
            <textarea id="sv-details" rows="5" placeholder="Décrivez votre besoin : véhicule, marchandise, documents, délais…"></textarea>
          </div>
          <div class="divider"><span>Coordonnées</span></div>
          <div class="field-grid two">
            <div class="field"><label for="sv-name">Nom complet</label><input id="sv-name" type="text" value="${esc(contact.name || '')}" placeholder="Votre nom" /></div>
            <div class="field"><label for="sv-phone">Téléphone / WhatsApp</label><input id="sv-phone" type="tel" value="${esc(contact.phone || '')}" placeholder="+237 6 00 00 00 00" /></div>
          </div>
          <div class="field"><label for="sv-email">E-mail <span class="label-optional">ou téléphone</span></label><input id="sv-email" type="email" value="${esc(contact.email || '')}" placeholder="vous@exemple.com" /></div>
          <button class="btn btn-primary btn-block btn-lg" type="submit">${icon('check', 20)} Envoyer ma demande</button>
          <p class="form-hint">${icon('lock', 14)} Aucun compte requis.</p>
        </form>
      </div>
      `,
      { active: 'services' }
    );

    document.getElementById('service-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector('[type="submit"]');
      const contactData = {
        name: document.getElementById('sv-name').value.trim(),
        phone: document.getElementById('sv-phone').value.trim(),
        email: document.getElementById('sv-email').value.trim(),
        city: document.getElementById('sv-city').value.trim(),
        country: document.getElementById('sv-country').value,
      };
      if (!contactData.name) return toast('Indiquez votre nom.', 'error');
      if (!contactData.phone && !contactData.email) return toast('Indiquez un téléphone ou un e-mail.', 'error');
      setLoading(button, true, 'Envoi…');
      try {
        const payload = {
          serviceId: service.id,
          serviceName: service.name,
          city: contactData.city,
          country: contactData.country,
          details: document.getElementById('sv-details').value.trim(),
        };
        const data = await T.api.post('/api/quotes', { type: 'service', contact: contactData, payload, distance: null });
        state.lastQuote = data.quote;
        saveContact(contactData);
        navigate('#/confirmation');
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        setLoading(button, false);
      }
    });
  }

  /* ----------------------------- Confirmation ---------------------------- */

  function renderConfirmation() {
    const quote = state.lastQuote;
    if (!quote) {
      navigate('#/home');
      return;
    }
    const typeMeta = QUOTE_TYPE[quote.type] || QUOTE_TYPE.service;
    const details = quoteDetailsLines(quote);
    shell(
      `
      <section class="confirmation-page">
        <div class="container narrow">
          <div class="confirm-card">
            <div class="confirm-icon">${icon('check', 38)}</div>
            <p class="eyebrow">Demande enregistrée</p>
            <h1>Merci, ${esc(quote.contact.name.split(' ')[0])} !</h1>
            <p class="lead">Votre demande de cotation a bien été envoyée. Notre équipe vous répondra par e-mail ou WhatsApp.</p>
            <div class="quote-ref">
              <span>Votre numéro de demande</span>
              <strong>${esc(quote.number)}</strong>
              <button type="button" class="link-btn" id="copy-number">${icon('copy', 14)} Copier</button>
            </div>
            <div class="confirm-summary">
              <div class="confirm-type">${icon(typeMeta.icon, 18)} ${esc(typeMeta.label)}</div>
              ${details.map((line) => `<p>${line}</p>`).join('')}
            </div>
            <div class="confirm-actions">
              <a class="btn btn-primary" href="#/home">Retour à l’accueil</a>
              ${
                state.user
                  ? '<a class="btn btn-outline" href="#/account">Suivre mes demandes</a>'
                  : '<a class="btn btn-outline" href="#/login">Créer un compte pour suivre</a>'
              }
              <a class="btn btn-ghost" href="#/roro">Nouvelle demande</a>
              ${
                quote.contact.phone
                  ? `<a class="btn btn-outline" href="https://wa.me/${encodeURIComponent(
                      String(quote.contact.phone).replace(/[^\d]/g, '')
                    )}?text=${encodeURIComponent(
                      `Bonjour, je vous confirme ma demande de cotation ${quote.number} (${typeMeta.label}).`
                    )}" target="_blank" rel="noopener">${icon('whatsapp', 18)} Confirmer sur WhatsApp</a>`
                  : ''
              }
            </div>
            <p class="confirm-note">${icon('info', 16)} Conservez ce numéro : il vous sera demandé pour toute question sur votre demande.</p>
          </div>
        </div>
      </section>
      `,
      { active: quote.type === 'roro' ? 'roro' : 'services' }
    );
    const copyButton = document.getElementById('copy-number');
    if (copyButton) {
      copyButton.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(quote.number);
          toast('Numéro copié.', 'success');
        } catch (err) {
          toast(quote.number, 'info');
        }
      });
    }
  }

  function quoteDetailsLines(quote) {
    const p = quote.payload || {};
    if (quote.type === 'roro') {
      const c = quote.contact || {};
      const from = port(p.fromPortId);
      const to = port(p.toPortId);
      const v = p.vehicle || {};
      const pk = p.pickup || {};
      const lines = [];
      lines.push(`<strong>Véhicule :</strong> ${esc([v.brand, v.model].filter(Boolean).join(' ') || '—')}${v.year ? ` (${esc(v.year)})` : ''}`);
      const catLabel = p.category && RORO_CATEGORIES[p.category] ? RORO_CATEGORIES[p.category].label : null;
      const dims = (v && v.dimensions) || {};
      const dimValues = [dims.length, dims.width, dims.height];
      const hasDims = dimValues.some((d) => d != null);
      const dimText = dimValues.map((d) => (d != null ? `${d}` : '—')).join(' × ');
      if (catLabel || hasDims) {
        lines.push(`<strong>Catégorie :</strong> ${esc(catLabel || '—')}${hasDims ? ` · ${esc(dimText)} m` : ''}`);
      }
      if (p.destinationName) lines.push(`<strong>Destination :</strong> ${esc(p.destinationName)}`);
      if (p.quoteMode === 'sur-devis') lines.push('<strong>Cotation :</strong> sur demande — Travex vous répond sous 24 h ouvrées');
      if (p.roroRate != null) lines.push(`<strong>Cotation estimée :</strong> ${esc(Number(p.roroRate).toLocaleString(intlTag()))} € TTC <small>(à confirmer par Travex)</small>`);
      if (p.roroRate != null && pk.mode !== 'dropoff' && pk.amount != null) {
        const total = Math.round((Number(p.roroRate) + Number(pk.amount)) * 100) / 100;
        lines.push(`<strong>Cotation estimée totale (expédition + enlèvement) :</strong> ${esc(total.toLocaleString(intlTag(), { minimumFractionDigits: Number.isInteger(total) ? 0 : 2, maximumFractionDigits: 2 }))} € TTC <small>(à confirmer par Travex)</small>`);
      }
      if (p.photo) {
        lines.push(`<strong>Photo :</strong> <a class="inline-link" href="${esc(p.photo)}" target="_blank" rel="noopener">voir la photo en grand</a><img class="quote-photo" src="${esc(p.photo)}" alt="Photo du véhicule" loading="lazy" />`);
      }
      if (p.ship) {
        lines.push(
          `<strong>Départ retenu :</strong> ${esc(p.ship)}${
            from && to ? ` · ${esc(from.city || from.name)} → ${esc(to.city || to.name)}` : ''
          }`
        );
      }
      if (pk.mode === 'dropoff') {
        lines.push('<strong>Acheminement :</strong> vous déposez le véhicule au terminal');
        if (from) lines.push(`<strong>Port de dépôt choisi :</strong> ${esc(from.name)}`);
        else if (!p.ship) lines.push('<strong>Port et départ :</strong> à vous confirmer par Travex');
      } else {
        if (pk.city) lines.push(`<strong>Ville du véhicule :</strong> ${esc(pk.city)}${pk.country ? `, ${esc(pk.country)}` : ''}`);
        if (from || pk.portName) {
          lines.push(
            `<strong>Port de départ retenu :</strong> ${esc(from ? from.name : pk.portName)}${pk.automatic === false ? '' : ' <small>(le plus proche)</small>'}`
          );
        }
        if (pk.amount != null) {
          lines.push(`<strong>Enlèvement estimé :</strong> ${fmtMoney(pk.amount, pk.currency)}`);
        }
        if (c.address) lines.push(`<strong>Adresse de l’expéditeur :</strong> ${esc(c.address)}`);
        if (c.recipientName) lines.push(`<strong>Destinataire :</strong> ${esc(c.recipientName)}`);
        if (c.recipientPhone) lines.push(`<strong>Contact du destinataire :</strong> ${esc(c.recipientPhone)}${c.recipientEmail ? ` · ${esc(c.recipientEmail)}` : ''}`);
        if (c.recipientAddress) lines.push(`<strong>Adresse du destinataire :</strong> ${esc(c.recipientAddress)}`);
      }
      return lines;
    }
    if (quote.type === 'container') {
      const lines = [];
      lines.push(`<strong>Conteneur :</strong> ${esc(p.quantity || 1)} × ${esc(p.containerName || '')}`);
      lines.push(`<strong>État :</strong> ${p.condition === 'neuf' ? 'Neuf' : 'Occasion'}`);
      if (p.delivery) lines.push(`<strong>Livraison :</strong> ${esc(p.delivery.city)}, ${esc(p.delivery.country)}`);
      if (p.usage) lines.push(`<strong>Usage :</strong> ${esc(p.usage)}`);
      if (p.desiredDate) lines.push(`<strong>Date souhaitée :</strong> ${fmtDate(p.desiredDate)}`);
      if (quote.distance) lines.push(`<strong>Distance jusqu’au port :</strong> ${fmtNumber(quote.distance.km, 1)} km`);
      return lines;
    }
    const lines = [];
    if (p.serviceName) lines.push(`<strong>Service :</strong> ${esc(p.serviceName)}`);
    if (p.city || p.country) lines.push(`<strong>Lieu :</strong> ${esc([p.city, p.country].filter(Boolean).join(', '))}`);
    if (p.details) lines.push(`<strong>Détails :</strong> ${esc(p.details)}`);
    return lines;
  }

  /* -------------------------------- Account ------------------------------ */

  function renderAccount() {
    if (!state.user) {
      state.loginIntent = 'account';
      navigate('#/login');
      return;
    }
    const user = state.user;
    shell(
      `
      <section class="page-hero page-hero-small">
        <div class="container">
          <p class="eyebrow">Espace client</p>
          <h1>Bonjour, ${esc(user.name.split(' ')[0])}</h1>
          <p class="lead">Retrouvez vos références enregistrées et l’historique de vos demandes.</p>
          ${user.role === 'admin' ? `<p class="account-admin-link"><a class="btn btn-ghost btn-sm" href="#/admin">${icon('dashboard', 16)}<span>Administration</span></a></p>` : ''}
        </div>
      </section>
      <div class="container">
        <div class="account-tabs" role="tablist">
          <button class="account-tab ${state.accountTab === 'history' ? 'active' : ''}" data-account-tab="history" type="button">${icon('inbox', 18)} Historique</button>
          <button class="account-tab ${state.accountTab === 'references' ? 'active' : ''}" data-account-tab="references" type="button">${icon('box', 18)} Références</button>
          <button class="account-tab ${state.accountTab === 'profile' ? 'active' : ''}" data-account-tab="profile" type="button">${icon('user', 18)} Profil</button>
        </div>
        <div id="account-content">${loading()}</div>
      </div>
      `,
      { active: 'home' }
    );
    $$('[data-account-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        state.accountTab = tab.dataset.accountTab;
        renderAccount();
      });
    });
    loadAccountTab();
  }

  async function loadAccountTab() {
    const root = document.getElementById('account-content');
    if (!root) return;
    root.innerHTML = loading();
    try {
      if (state.accountTab === 'history') {
        const [quotesData, notificationsData] = await Promise.all([
          T.api.get('/api/account/quotes'),
          T.api.get('/api/account/notifications'),
        ]);
        root.innerHTML = accountHistoryHtml(quotesData.quotes, notificationsData.notifications);
        bindAccountHistory(notificationsData.notifications);
      } else if (state.accountTab === 'references') {
        await refreshUser();
        root.innerHTML = accountReferencesHtml(state.user);
        bindAccountReferences();
      } else {
        root.innerHTML = accountProfileHtml(state.user);
        bindAccountProfile();
      }
    } catch (err) {
      root.innerHTML = `<div class="panel">${emptyState('alert', 'Erreur', err.message, '<button class="btn btn-outline" onclick="location.reload()">Recharger</button>')}</div>`;
    }
  }

  function accountHistoryHtml(quotes, notifications) {
    return `
      ${
        notifications && notifications.length
          ? `<div class="panel notifications-panel">
              <div class="panel-head"><h3>${icon('bell', 18)} Notifications</h3></div>
              ${notifications
                .map(
                  (n) => `<div class="notification-row ${n.read ? '' : 'unread'}" data-notification="${esc(n.id)}">
                    <span class="notification-dot"></span>
                    <div><strong>${esc(n.title)}</strong><p>${esc(n.message)}</p><small>${fmtDateTime(n.createdAt)}</small></div>
                  </div>`
                )
                .join('')}
            </div>`
          : ''
      }
      <div class="panel">
        <div class="panel-head"><h3>${icon('inbox', 18)} Mes demandes</h3><span class="badge-soft">${quotes.length}</span></div>
        ${
          quotes.length
            ? `<div class="quote-history-list">${quotes.map(accountQuoteCard).join('')}</div>`
            : emptyState('inbox', 'Aucune demande', 'Vous n’avez pas encore envoyé de demande de cotation.', '<a class="btn btn-primary" href="#/roro">Obtenir une cotation</a>')
        }
      </div>`;
  }

  function accountQuoteCard(quote) {
    return `<article class="quote-history-card">
      <div class="qh-head">
        <span class="q-number">${esc(quote.number)}</span>
        ${typeBadge(quote.type)}
        ${statusPill(quote.status)}
        <span class="qh-date">${fmtDate(quote.createdAt)}</span>
      </div>
      <div class="qh-summary">${quoteDetailsLines(quote).join('')}</div>
      ${
        quote.adminResponse
          ? `<div class="qh-response">
              <span class="qh-response-label">${icon('mail', 14)} Réponse du prestataire</span>
              ${quote.adminResponse.price ? `<p class="qh-price">${esc(quote.adminResponse.price)}</p>` : ''}
              ${quote.adminResponse.message ? `<p>${esc(quote.adminResponse.message)}</p>` : ''}
              <small>${fmtDateTime(quote.adminResponse.respondedAt)}</small>
            </div>`
          : ''
      }
    </article>`;
  }

  function bindAccountHistory(notifications) {
    $$('[data-notification]').forEach((row) => {
      if (!row.classList.contains('unread')) return;
      row.addEventListener('click', async () => {
        try {
          await T.api.post(`/api/account/notifications/${row.dataset.notification}/read`, {});
          row.classList.remove('unread');
        } catch (err) {
          /* noop */
        }
      });
    });
  }

  function accountReferencesHtml(user) {
    return `
      <div class="references-grid">
        <div class="panel">
          <div class="panel-head"><h3>${icon('ship', 18)} Mes véhicules</h3><span class="badge-soft">${(user.vehicles || []).length}</span></div>
          ${
            (user.vehicles || []).length
              ? `<div class="reference-list">${(user.vehicles || [])
                  .map(
                    (v) => `<div class="reference-item">
                      <div><strong>${esc(v.brand)} ${esc(v.model)}</strong><p>${esc(v.type || '')}${v.year ? ` · ${esc(v.year)}` : ''}${v.vin ? ` · VIN ${esc(v.vin)}` : ''}</p></div>
                      <div class="reference-actions">
                        <button class="btn btn-outline btn-xs" data-use-vehicle="${esc(v.id)}">${icon('ship', 13)} Utiliser</button>
                        <button class="icon-btn btn-icon-danger" data-delete-vehicle="${esc(v.id)}" aria-label="Supprimer">${icon('trash', 16)}</button>
                      </div>
                    </div>`
                  )
                  .join('')}</div>`
              : emptyState('ship', 'Aucun véhicule', 'Enregistrez un véhicule pour pré-remplir vos prochaines demandes.')
          }
          <form class="reference-form" id="vehicle-form">
            <h4>Ajouter un véhicule</h4>
            <div class="field-grid two">
              <div class="field"><label for="veh-brand">Marque</label><input id="veh-brand" type="text" placeholder="Toyota" /></div>
              <div class="field"><label for="veh-model">Modèle</label><input id="veh-model" type="text" placeholder="Hilux" /></div>
            </div>
            <div class="field-grid two">
              <div class="field"><label for="veh-type">Type</label><input id="veh-type" type="text" placeholder="Pick-up" /></div>
              <div class="field"><label for="veh-year">Année</label><input id="veh-year" type="number" placeholder="2021" /></div>
            </div>
            <div class="field"><label for="veh-vin">Châssis (VIN)</label><input id="veh-vin" type="text" placeholder="JTEAB3CD300000001" /></div>
            <button class="btn btn-primary btn-sm" type="submit">${icon('plus', 16)} Enregistrer</button>
          </form>
        </div>
      </div>`;
  }

  function bindAccountReferences() {
    const vehicleForm = document.getElementById('vehicle-form');
    if (vehicleForm) {
      vehicleForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        const button = vehicleForm.querySelector('[type="submit"]');
        setLoading(button, true, 'Enregistrement…');
        try {
          await T.api.post('/api/account/vehicles', {
            brand: document.getElementById('veh-brand').value.trim(),
            model: document.getElementById('veh-model').value.trim(),
            type: document.getElementById('veh-type').value.trim(),
            year: document.getElementById('veh-year').value,
            vin: document.getElementById('veh-vin').value.trim(),
          });
          await refreshUser();
          toast('Véhicule enregistré.', 'success');
          loadAccountTab();
        } catch (err) {
          toast(err.message, 'error');
        } finally {
          setLoading(button, false);
        }
      });
    }
    $$('[data-use-vehicle]').forEach((button) => {
      button.addEventListener('click', () => {
        const vehicle = (state.user.vehicles || []).find((v) => v.id === button.dataset.useVehicle);
        if (!vehicle) return;
        state.prefillVehicle = vehicle;
        toast('Référence sélectionnée. Complétez votre demande.', 'success');
        navigate('#/roro');
      });
    });
    $$('[data-delete-vehicle]').forEach((button) => {
      button.addEventListener('click', async () => {
        if (!(await confirmDialog('Supprimer ce véhicule ?', 'Cette référence sera retirée de votre compte.', { confirmLabel: 'Supprimer' }))) return;
        await T.api.del(`/api/account/vehicles/${button.dataset.deleteVehicle}`);
        await refreshUser();
        toast('Véhicule supprimé.', 'success');
        loadAccountTab();
      });
    });
  }

  function accountProfileHtml(user) {
    return `
      <div class="profile-grid">
        <form class="panel form" id="profile-form">
          <div class="panel-head"><h3>${icon('user', 18)} Mes informations</h3></div>
          <div class="field"><label for="pf-name">Nom complet</label><input id="pf-name" type="text" value="${esc(user.name)}" /></div>
          <div class="field"><label for="pf-email">E-mail</label><input id="pf-email" type="email" value="${esc(user.email || '')}" /></div>
          <div class="field"><label for="pf-phone">Téléphone / WhatsApp</label><input id="pf-phone" type="tel" value="${esc(user.phone || '')}" /></div>
          <div class="field"><label for="pf-language">Langue</label>
            <select id="pf-language">
              <option value="fr" ${user.language === 'fr' ? 'selected' : ''}>Français</option>
              <option value="en" ${user.language === 'en' ? 'selected' : ''}>Anglais (bientôt disponible)</option>
            </select>
          </div>
          <button class="btn btn-primary" type="submit">${icon('save', 18)} Enregistrer</button>
        </form>
        <form class="panel form" id="password-form">
          <div class="panel-head"><h3>${icon('lock', 18)} Mot de passe</h3></div>
          <div class="field"><label for="pw-current">Mot de passe actuel</label><input id="pw-current" type="password" autocomplete="current-password" /></div>
          <div class="field"><label for="pw-next">Nouveau mot de passe</label><input id="pw-next" type="password" autocomplete="new-password" /></div>
          <button class="btn btn-outline" type="submit">${icon('key', 18)} Modifier le mot de passe</button>
        </form>
        <div class="panel">
          <div class="panel-head"><h3>${icon('logout', 18)} Session</h3></div>
          <p class="muted">Vous êtes connecté en tant que ${esc(user.name)}.</p>
          <button class="btn btn-danger-ghost" id="btn-logout" type="button">${icon('logout', 18)} Se déconnecter</button>
        </div>
      </div>`;
  }

  function bindAccountProfile() {
    const profileForm = document.getElementById('profile-form');
    if (profileForm) {
      profileForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        const button = profileForm.querySelector('[type="submit"]');
        setLoading(button, true, 'Enregistrement…');
        try {
          const data = await T.api.put('/api/account/profile', {
            name: document.getElementById('pf-name').value.trim(),
            email: document.getElementById('pf-email').value.trim(),
            phone: document.getElementById('pf-phone').value.trim(),
            language: document.getElementById('pf-language').value,
          });
          state.user = data.user;
          toast('Profil mis à jour.', 'success');
        } catch (err) {
          toast(err.message, 'error');
        } finally {
          setLoading(button, false);
        }
      });
    }
    const passwordForm = document.getElementById('password-form');
    if (passwordForm) {
      passwordForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        const button = passwordForm.querySelector('[type="submit"]');
        setLoading(button, true, 'Modification…');
        try {
          const data = await T.api.put('/api/account/password', {
            current: document.getElementById('pw-current').value,
            next: document.getElementById('pw-next').value,
          });
          toast(data.message, 'success');
          passwordForm.reset();
        } catch (err) {
          toast(err.message, 'error');
        } finally {
          setLoading(button, false);
        }
      });
    }
    const logout = document.getElementById('btn-logout');
    if (logout) {
      logout.addEventListener('click', async () => {
        try {
          await T.api.post('/api/auth/logout', {});
        } catch (err) {
          /* la session locale est nettoyée quand même */
        }
        state.user = null;
        state.visitor = false;
        storageRemove('transit_visitor');
        toast('Vous êtes déconnecté.', 'success');
        navigate('#/login');
      });
    }
  }

  /* -------------------------------- Admin -------------------------------- */

  const ADMIN_SECTIONS = [
    { id: 'dashboard', label: 'Tableau de bord', icon: 'dashboard' },
    { id: 'quotes', label: 'Cotations', icon: 'inbox' },
    { id: 'departures', label: 'Départs', icon: 'ship' },
    { id: 'ports', label: 'Ports', icon: 'pin' },
    { id: 'slider', label: 'Slider', icon: 'image' },
    { id: 'services', label: 'Services', icon: 'grid' },
    { id: 'users', label: 'Utilisateurs', icon: 'user' },
    { id: 'notifications', label: 'Notifications', icon: 'bell' },
  ];

  function renderAdmin(section) {
    state.adminSection = ADMIN_SECTIONS.some((s) => s.id === section) ? section : 'dashboard';
    const current = ADMIN_SECTIONS.find((s) => s.id === state.adminSection);
    document.getElementById('app').innerHTML = `
      <div class="admin-shell">
        <aside class="admin-sidebar">
          <a class="brand" href="#/home">
            <span class="brand-mark">${icon('ship', 22)}</span>
            <span class="brand-name">TRAVEX<small>Espace administrateur</small></span>
          </a>
          <nav class="admin-nav" aria-label="Administration">
            ${ADMIN_SECTIONS.map(
              (item) => `<a href="#/admin/${item.id}" class="admin-nav-item ${item.id === state.adminSection ? 'active' : ''}" ${item.id === state.adminSection ? 'aria-current="page"' : ''}>
                ${icon(item.icon, 19)}<span>${item.label}</span>
                ${item.id === 'quotes' ? '<b class="nav-badge hidden" data-nav-badge></b>' : ''}
              </a>`
            ).join('')}
          </nav>
          <div class="admin-sidebar-foot">
            <a class="admin-back" href="#/home">${icon('arrow-left', 16)} Retour au site</a>
            <button class="btn btn-ghost btn-sm" id="admin-logout" type="button">${icon('logout', 16)} Déconnexion</button>
          </div>
        </aside>
        <main class="admin-main">
          <header class="admin-topbar">
            <span class="admin-page-title">${icon(current.icon, 20)} ${esc(current.label)}</span>
            <div class="admin-top-actions">
              <a class="topbar-link" href="#/home">${icon('external', 16)}<span>Voir le site</span></a>
              <a class="user-chip" href="#/account"><span class="avatar">${esc(initials(state.user.name))}</span><span class="user-chip-name">${esc(state.user.name.split(' ')[0])}</span></a>
            </div>
          </header>
          <div id="admin-content" class="admin-content">${loading()}</div>
        </main>
      </div>`;
    document.getElementById('admin-logout').addEventListener('click', async () => {
      try {
        await T.api.post('/api/auth/logout', {});
      } catch (err) {
        /* la session locale est nettoyée quand même */
      }
      state.user = null;
      toast('Déconnecté.', 'success');
      navigate('#/login');
    });
    updateAdminBadge();
    loadAdminSection();
  }

  async function updateAdminBadge() {
    try {
      const data = await T.api.get('/api/admin/notifications');
      state.adminUnread = data.unread;
      $$('[data-nav-badge]').forEach((badge) => {
        badge.textContent = String(data.unread);
        badge.classList.toggle('hidden', !data.unread);
      });
    } catch (err) {
      /* noop */
    }
  }

  async function loadAdminSection() {
    const root = document.getElementById('admin-content');
    if (!root) return;
    root.innerHTML = loading();
    try {
      if (state.adminSection === 'dashboard') {
        const data = await T.api.get('/api/admin/stats');
        root.innerHTML = adminDashboardHtml(data);
        bindAdminDashboard();
      } else if (state.adminSection === 'quotes') {
        const filters = state.adminFilters;
        const query = new URLSearchParams();
        if (filters.type) query.set('type', filters.type);
        if (filters.status) query.set('status', filters.status);
        if (filters.q) query.set('q', filters.q);
        if (filters.from) query.set('from', filters.from);
        if (filters.to) query.set('to', filters.to);
        const data = await T.api.get(`/api/admin/quotes?${query.toString()}`);
        root.innerHTML = adminQuotesHtml(data.quotes);
        bindAdminQuotes();
        if (state.adminRestoreSearch) {
          const search = document.getElementById('f-q');
          if (search) {
            search.focus();
            const position = state.adminRestoreSearch.position;
            if (typeof position === 'number') search.setSelectionRange(position, position);
          }
          state.adminRestoreSearch = null;
        }
      } else if (state.adminSection === 'departures') {
        const data = await T.api.get('/api/admin/departures');
        root.innerHTML = adminDeparturesHtml(data.departures);
        bindAdminDepartures();
      } else if (state.adminSection === 'ports') {
        const data = await T.api.get('/api/admin/ports');
        root.innerHTML = adminPortsHtml(data.ports);
        bindAdminPorts();
      } else if (state.adminSection === 'slider') {
        const data = await T.api.get('/api/admin/sliders');
        state.adminData = { ...(state.adminData || {}), sliders: data.sliders };
        root.innerHTML = adminSlidersHtml(data.sliders);
        bindAdminSliders();
      } else if (state.adminSection === 'services') {
        const data = await T.api.get('/api/admin/services');
        state.adminData = { ...(state.adminData || {}), services: data.services };
        root.innerHTML = adminServicesHtml(data.services);
        bindAdminServices();
      } else if (state.adminSection === 'users') {
        const data = await T.api.get('/api/admin/users');
        root.innerHTML = adminUsersHtml(data.users);
        bindAdminUsers();
      } else if (state.adminSection === 'notifications') {
        const data = await T.api.get('/api/admin/notifications');
        root.innerHTML = adminNotificationsHtml(data.notifications);
        bindAdminNotifications();
      }
    } catch (err) {
      root.innerHTML = `<div class="panel">${emptyState('alert', 'Erreur', err.message, '<button class="btn btn-outline" onclick="location.reload()">Recharger</button>')}</div>`;
    }
  }

  function adminDashboardHtml(data) {
    const { stats, recentQuotes, upcomingDepartures } = data;
    return `
      <div class="stat-grid">
        <div class="stat-card">
          <span class="stat-icon stat-blue">${icon('inbox', 22)}</span>
          <div><strong>${stats.quotes.total}</strong><span>Demandes</span></div>
          <small>${stats.quotes.today} aujourd’hui</small>
        </div>
        <div class="stat-card">
          <span class="stat-icon stat-amber">${icon('clock', 22)}</span>
          <div><strong>${stats.quotes.received}</strong><span>À traiter</span></div>
          <small>${stats.quotes.byStatus.processing || 0} en cours</small>
        </div>
        <div class="stat-card">
          <span class="stat-icon stat-teal">${icon('ship', 22)}</span>
          <div><strong>${stats.departures.upcoming}</strong><span>Départs actifs</span></div>
          <small>${stats.departures.total} au total</small>
        </div>
        <div class="stat-card">
          <span class="stat-icon stat-violet">${icon('user', 22)}</span>
          <div><strong>${stats.users.clients}</strong><span>Clients</span></div>
          <small>${stats.users.total} comptes</small>
        </div>
      </div>
      <div class="admin-grid">
        <section class="panel">
          <div class="panel-head">
            <h3>${icon('inbox', 18)} Demandes récentes</h3>
            <a class="link-arrow" href="#/admin/quotes">Tout voir ${icon('arrow-right', 14)}</a>
          </div>
          ${recentQuotes.length ? `<div class="mini-quote-list">${recentQuotes.map(adminMiniQuote).join('')}</div>` : emptyState('inbox', 'Aucune demande', 'Les nouvelles demandes apparaîtront ici.')}
        </section>
        <section class="panel">
          <div class="panel-head"><h3>${icon('ship', 18)} Départs actifs</h3><a class="link-arrow" href="#/admin/departures">Gérer ${icon('arrow-right', 14)}</a></div>
          ${
            upcomingDepartures.length
              ? `<div class="mini-list">${upcomingDepartures
                  .map(
                    (d) => `<div class="mini-row"><div><strong>${esc(d.ship)}</strong><p>${esc(port(d.fromPortId) ? port(d.fromPortId).city : '')} → ${esc(port(d.toPortId) ? port(d.toPortId).city : '')}</p></div></div>`
                  )
                  .join('')}</div>`
              : emptyState('ship', 'Aucun départ', 'Créez un premier départ.', '<a class="btn btn-primary btn-sm" href="#/admin/departures">Ajouter</a>')
          }
        </section>
      </div>`;
  }

  function bindAdminDashboard() {
    $$('[data-quote-id]').forEach((row) => {
      row.addEventListener('click', () => openQuoteModalById(row.dataset.quoteId));
    });
  }

  function adminMiniQuote(quote) {
    return `<button class="mini-quote" type="button" data-quote-id="${esc(quote.id)}">
      <span class="q-number">${esc(quote.number)}</span>
      <div><strong>${esc(quote.contact.name)}</strong><p>${esc(quoteSummaryText(quote))}</p></div>
      ${statusPill(quote.status)}
    </button>`;
  }

  function quoteSummaryText(quote) {
    const p = quote.payload || {};
    if (quote.type === 'roro') {
      const from = port(p.fromPortId);
      const v = p.vehicle || {};
      const pk = p.pickup || {};
      const origin = from ? `${L('port de ')}${from.city || from.name}` : L('port à confirmer');
      const sailing = p.ship ? `${p.ship} · ` : '';
      return `${sailing}${[v.brand, v.model].filter(Boolean).join(' ') || L('Véhicule')} · ${origin}${
        quote.distance ? ` · ${fmtNumber(quote.distance.km, 0)} km` : ''
      }${pk.amount != null ? ` · ${L('enlèvement')} ${fmtMoney(pk.amount, pk.currency)}` : pk.mode === 'dropoff' ? ` · ${L('déposé au terminal')}` : ''}`;
    }
    if (quote.type === 'container') {
      return `${p.quantity || 1} × ${p.containerName || ''} · ${p.delivery ? p.delivery.city : ''}`;
    }
    return `${p.serviceName || 'Service'}${p.city ? ` · ${p.city}` : ''}`;
  }

  function adminQuotesHtml(quotes) {
    const f = state.adminFilters;
    return `<div class="panel">
      <div class="panel-head">
        <div><h2>Cotations</h2><p>${quotes.length} demande(s) trouvée(s)</p></div>
      </div>
      <div class="filters">
        <select id="f-type">
          <option value="">Tous les onglets</option>
          ${['roro', 'service'].map((type) => option(type, QUOTE_TYPE[type].label, f.type)).join('')}
        </select>
        <select id="f-status">
          <option value="">Tous les statuts</option>
          ${Object.entries(QUOTE_STATUS).map(([value, meta]) => option(value, meta.label, f.status)).join('')}
        </select>
        <input id="f-q" type="search" placeholder="N°, nom, e-mail, téléphone…" value="${esc(f.q)}" />
        <input id="f-from" type="date" value="${esc(f.from)}" title="Du" />
        <input id="f-to" type="date" value="${esc(f.to)}" title="Au" />
        <button class="btn btn-ghost btn-sm" id="f-reset" type="button">${icon('refresh', 15)} Réinitialiser</button>
      </div>
      ${
        quotes.length
          ? `<div class="quote-admin-list">${quotes.map(adminQuoteRow).join('')}</div>`
          : emptyState('inbox', 'Aucune demande', 'Aucune demande ne correspond à ces filtres.')
      }
    </div>`;
  }

  function adminQuoteRow(quote) {
    return `<button class="quote-admin-row" type="button" data-quote-id="${esc(quote.id)}">
      <div class="qa-top">
        <span class="q-number">${esc(quote.number)}</span>
        ${typeBadge(quote.type)}
        ${statusPill(quote.status)}
        <span class="qa-date">${fmtDateTime(quote.createdAt)}</span>
      </div>
      <div class="qa-main">
        <div class="qa-contact"><strong>${esc(quote.contact.name)}</strong><span>${esc(quote.contact.email || quote.contact.phone)}</span></div>
        <div class="qa-summary">${esc(quoteSummaryText(quote))}</div>
      </div>
    </button>`;
  }

  function bindAdminQuotes() {
    const typeSelect = document.getElementById('f-type');
    const statusSelect = document.getElementById('f-status');
    const search = document.getElementById('f-q');
    const from = document.getElementById('f-from');
    const to = document.getElementById('f-to');
    const apply = () => {
      state.adminFilters = {
        type: typeSelect.value,
        status: statusSelect.value,
        q: search.value.trim(),
        from: from.value,
        to: to.value,
      };
      loadAdminSection();
    };
    typeSelect.addEventListener('change', apply);
    statusSelect.addEventListener('change', apply);
    from.addEventListener('change', apply);
    to.addEventListener('change', apply);
    search.addEventListener(
      'input',
      debounce(() => {
        state.adminFilters.q = search.value.trim();
        state.adminRestoreSearch = { position: search.selectionStart };
        loadAdminSection();
      }, 450)
    );
    document.getElementById('f-reset').addEventListener('click', () => {
      state.adminFilters = { type: '', status: '', q: '', from: '', to: '' };
      loadAdminSection();
    });
    $$('[data-quote-id]').forEach((row) => {
      row.addEventListener('click', () => openQuoteModalById(row.dataset.quoteId));
    });
  }

  async function openQuoteModalById(id) {
    try {
      const data = await T.api.get(`/api/quotes/${id}`);
      openQuoteModal(data.quote);
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function quoteDetailFields(quote) {
    const p = quote.payload || {};
    if (quote.type === 'roro') {
      const from = port(p.fromPortId);
      const to = port(p.toPortId);
      const v = p.vehicle || {};
      const pk = p.pickup || {};
      const distanceKm = pk.distanceKm != null ? pk.distanceKm : quote.distance ? quote.distance.km : null;
      const carry =
        pk.mode === 'dropoff'
          ? 'Déposé par le client au terminal'
          : pk.mode === 'pickup'
            ? `Enlèvement par Travex${pk.amount != null ? ` · ${fmtMoney(pk.amount, pk.currency)}` : ''}`
            : '—';
      return `<dl class="detail-list">
        <div><dt>Port de départ</dt><dd>${esc(from ? from.name : pk.portName || 'À confirmer avec le client')}${
          pk.automatic === true ? ' <small>(port le plus proche)</small>' : ''
        }</dd></div>
        ${
          p.ship
            ? `<div><dt>Départ retenu</dt><dd>${esc(p.ship)}${
                p.fromPortId && port(p.fromPortId) ? ` · ${esc(port(p.fromPortId).city || port(p.fromPortId).name)}` : ''
              }</dd></div>`
            : ''
        }
        ${to ? `<div><dt>Port d’arrivée</dt><dd>${esc(to.name)}</dd></div>` : ''}
        <div><dt>Ville du véhicule</dt><dd>${esc([pk.city, pk.country].filter(Boolean).join(', ') || '—')}${
          pk.address && pk.address !== [pk.city, pk.country].filter(Boolean).join(', ') ? ` · ${esc(pk.address)}` : ''
        }</dd></div>
        <div><dt>Acheminement</dt><dd>${esc(carry)}</dd></div>
        <div><dt>Distance véhicule → port</dt><dd>${
          distanceKm != null ? `${fmtNumber(distanceKm, 1)} km <small>(${pk.distanceMode === 'road' ? 'itinéraire routier' : 'à vol d’oiseau'})</small>` : '—'
        }</dd></div>
        <div><dt>Véhicule</dt><dd>${esc([v.brand, v.model].filter(Boolean).join(' ') || '—')}${v.year ? ` · ${esc(v.year)}` : ''}</dd></div>
        ${(v.type || v.vin) ? `<div><dt>Type · châssis</dt><dd>${esc(v.type || '—')} · ${esc(v.vin || '—')}</dd></div>` : ''}
        ${(() => {
          const adminCat = p.category && RORO_CATEGORIES[p.category] ? RORO_CATEGORIES[p.category].label : p.category || null;
          const dims = (v && v.dimensions) || {};
          const hasDims = [dims.length, dims.width, dims.height].some((d) => d != null);
          const dimText = [dims.length, dims.width, dims.height].map((d) => (d != null ? `${d}` : '—')).join(' × ');
          const rows = [];
          rows.push(`<div><dt>Catégorie</dt><dd>${esc(adminCat || '—')}${hasDims ? ` · ${esc(dimText)} m` : ''}</dd></div>`);
          if (p.destinationName) rows.push(`<div><dt>Destination</dt><dd>${esc(p.destinationName)}</dd></div>`);
          if (p.roroRate != null) rows.push(`<div><dt>Cotation estimée client</dt><dd>${esc(Number(p.roroRate).toLocaleString(intlTag()))} € TTC</dd></div>`);
          if (p.roroRate != null && pk.mode !== 'dropoff' && pk.amount != null) {
            const total = Math.round((Number(p.roroRate) + Number(pk.amount)) * 100) / 100;
            rows.push(`<div><dt>Cotation estimée totale (expédition + enlèvement)</dt><dd>${esc(total.toLocaleString(intlTag(), { minimumFractionDigits: Number.isInteger(total) ? 0 : 2, maximumFractionDigits: 2 }))} € TTC</dd></div>`);
          }
          if (p.photo) rows.push(`<div><dt>Photo</dt><dd><a href="${esc(p.photo)}" target="_blank" rel="noopener"><img class="quote-photo" src="${esc(p.photo)}" alt="Photo du véhicule" loading="lazy" /></a></dd></div>`);
          return rows.join('');
        })()}
      </dl>`;
    }
    if (quote.type === 'container') {
      return `<dl class="detail-list">
        <div><dt>Conteneur</dt><dd>${esc(p.containerName || '—')}</dd></div>
        <div><dt>Quantité</dt><dd>${esc(p.quantity || 1)}</dd></div>
        <div><dt>État</dt><dd>${p.condition === 'neuf' ? 'Neuf' : 'Occasion'}</dd></div>
        <div><dt>Livraison</dt><dd>${esc(p.delivery ? `${p.delivery.city}, ${p.delivery.country}` : '—')}</dd></div>
        <div><dt>Usage</dt><dd>${esc(p.usage || '—')}</dd></div>
        <div><dt>Date souhaitée</dt><dd>${fmtDate(p.desiredDate)}</dd></div>
      </dl>`;
    }
    return `<dl class="detail-list">
      <div><dt>Service</dt><dd>${esc(p.serviceName || '—')}</dd></div>
      <div><dt>Lieu</dt><dd>${esc([p.city, p.country].filter(Boolean).join(', ') || '—')}</dd></div>
      <div><dt>Détails</dt><dd>${esc(p.details || '—')}</dd></div>
    </dl>`;
  }

  function openQuoteModal(quote) {
    const body = `<div class="quote-detail">
      <div class="qd-head">
        <span class="q-number">${esc(quote.number)}</span>
        ${typeBadge(quote.type)}
        ${statusPill(quote.status)}
        <span class="qa-date">${fmtDateTime(quote.createdAt)}</span>
      </div>
      <div class="qd-grid">
        <div class="qd-block">
          <h4>Client</h4>
          <dl class="detail-list">
            <div><dt>Nom</dt><dd>${esc(quote.contact.name)}</dd></div>
            <div><dt>Téléphone</dt><dd>${esc(quote.contact.phone || '—')}</dd></div>
            <div><dt>E-mail</dt><dd>${esc(quote.contact.email || '—')}</dd></div>
            <div><dt>Adresse</dt><dd>${esc(quote.contact.address || '—')}</dd></div>
            <div><dt>Ville</dt><dd>${esc(quote.contact.city || '—')}${quote.contact.country ? `, ${esc(quote.contact.country)}` : ''}</dd></div>
            ${
              quote.contact.phone
                ? `<div><dt>WhatsApp</dt><dd><a href="https://wa.me/${encodeURIComponent(
                    String(quote.contact.phone).replace(/[^\d]/g, '')
                  )}" target="_blank" rel="noopener">${icon('whatsapp', 14)} Écrire</a></dd></div>`
                : ''
            }
          </dl>
        </div>
        ${
          quote.contact && (quote.contact.recipientName || quote.contact.recipientPhone || quote.contact.recipientEmail || quote.contact.recipientAddress)
            ? `<div class="qd-block">
                <h4>Destinataire du véhicule</h4>
                <dl class="detail-list">
                  <div><dt>Nom</dt><dd>${esc(quote.contact.recipientName || '—')}</dd></div>
                  <div><dt>Téléphone</dt><dd>${esc(quote.contact.recipientPhone || '—')}</dd></div>
                  <div><dt>E-mail</dt><dd>${esc(quote.contact.recipientEmail || '—')}</dd></div>
                  <div><dt>Adresse</dt><dd>${esc(quote.contact.recipientAddress || '—')}</dd></div>
                  ${
                    quote.contact.recipientPhone
                      ? `<div><dt>WhatsApp</dt><dd><a href="https://wa.me/${encodeURIComponent(
                          String(quote.contact.recipientPhone).replace(/[^\d]/g, '')
                        )}" target="_blank" rel="noopener">${icon('whatsapp', 14)} Écrire</a></dd></div>`
                      : ''
                  }
                </dl>
              </div>`
            : ''
        }
        <div class="qd-block">
          <h4>Demande</h4>
          ${quoteDetailFields(quote)}
        </div>
        ${
          quote.distance && quote.type !== 'roro'
            ? `<div class="qd-block">
                <h4>Distance</h4>
                <p class="distance-inline"><strong>${fmtNumber(quote.distance.km, 1)} km</strong> · ${quote.distance.mode === 'road' ? 'itinéraire routier' : 'à vol d’oiseau'}</p>
                <p class="muted">${esc(quote.distance.from ? quote.distance.from.name : '')} → ${esc(quote.distance.to ? quote.distance.to.name : '')}</p>
              </div>`
            : ''
        }
      </div>
      <form class="respond-form" id="respond-form">
        <h4>${icon('mail', 18)} Réponse au client</h4>
        <div class="field"><label for="rsp-price">Prix proposé</label><input id="rsp-price" name="price" value="${esc((quote.adminResponse && quote.adminResponse.price) || '')}" placeholder="Ex. 2 500 000 FCFA" /></div>
        <div class="field"><label for="rsp-message">Message</label><textarea id="rsp-message" name="message" rows="4" placeholder="Détails de la cotation, conditions, délais…">${esc((quote.adminResponse && quote.adminResponse.message) || '')}</textarea></div>
        <div class="respond-actions">
          <select name="status" aria-label="Statut">
            ${Object.entries(QUOTE_STATUS).map(([value, meta]) => option(value, meta.label, quote.status)).join('')}
          </select>
          <button class="btn btn-primary" type="submit">${icon('send', 18)} Envoyer la réponse</button>
        </div>
      </form>
    </div>`;
    modal({
      title: 'Détail de la demande',
      body,
      wide: true,
      onOpen: (modalEl) => {
        modalEl.querySelector('#respond-form').addEventListener('submit', async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const button = form.querySelector('[type="submit"]');
          setLoading(button, true, 'Envoi…');
          try {
            const fields = form.elements;
            await T.api.post(`/api/quotes/${quote.id}/respond`, {
              price: fields.namedItem('price').value,
              message: fields.namedItem('message').value,
              status: fields.namedItem('status').value,
            });
            closeModal();
            toast('Réponse envoyée au client.', 'success');
            loadAdminSection();
            updateAdminBadge();
          } catch (err) {
            toast(err.message, 'error');
          } finally {
            setLoading(button, false);
          }
        });
      },
    });
  }

  function adminDeparturesHtml(departures) {
    return `<div class="panel">
      <div class="panel-head">
        <div><h2>Départs d’expédition</h2><p>${departures.length} départ(s) enregistré(s)</p></div>
        <button class="btn btn-primary btn-sm" id="add-departure" type="button">${icon('plus', 16)} Nouveau départ</button>
      </div>
      ${
        departures.length
          ? `<div class="table-wrap"><table class="data-table">
              <thead><tr><th>Navire</th><th>Trajet</th><th>Statut</th><th></th></tr></thead>
              <tbody>
                ${departures
                  .map(
                    (d) => `<tr>
                      <td><strong>${esc(d.ship)}</strong>${d.note ? `<small>${esc(d.note)}</small>` : ''}</td>
                      <td>${esc(port(d.fromPortId) ? port(d.fromPortId).city : '—')} → ${esc(port(d.toPortId) ? port(d.toPortId).city : '—')}</td>
                      <td>${departurePill(d.status)}</td>
                      <td><div class="row-actions">
                        <button class="icon-btn" data-edit-departure="${esc(d.id)}" aria-label="Modifier">${icon('edit', 16)}</button>
                        <button class="icon-btn btn-icon-danger" data-delete-departure="${esc(d.id)}" aria-label="Supprimer">${icon('trash', 16)}</button>
                      </div></td>
                    </tr>`
                  )
                  .join('')}
              </tbody>
            </table></div>`
          : emptyState('ship', 'Aucun départ', 'Créez un premier départ.')
      }
    </div>`;
  }

  function bindAdminDepartures() {
    document.getElementById('add-departure').addEventListener('click', () => departureForm(null));
    $$('[data-edit-departure]').forEach((btn) => {
      btn.addEventListener('click', () => openDepartureForm(btn.dataset.editDeparture));
    });
    $$('[data-delete-departure]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!(await confirmDialog('Supprimer ce départ ?', 'Cette action est définitive.', { confirmLabel: 'Supprimer' }))) return;
        try {
          await T.api.del(`/api/admin/departures/${btn.dataset.deleteDeparture}`);
          toast('Départ supprimé.', 'success');
          await refreshContent();
          loadAdminSection();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
  }

  async function openDepartureForm(id) {
    let departure = null;
    if (id) {
      try {
        const data = await T.api.get('/api/admin/departures');
        departure = data.departures.find((d) => d.id === id);
      } catch (err) {
        toast(err.message, 'error');
        return;
      }
    }
    departureForm(departure);
  }

  function departureForm(departure) {
    const ports = state.content.ports;
    const body = `<form id="departure-form" class="form">
      <div class="field"><label for="dep-ship">Nom du navire</label><input id="dep-ship" required value="${esc(departure ? departure.ship : '')}" placeholder="MV Atlantic Star" /></div>
      <div class="field-grid two">
        <div class="field"><label for="dep-from">Port de chargement</label>
          <select id="dep-from">${ports.filter((p) => p.role !== 'discharge').map((p) => option(p.id, `${p.name} (${p.country})`, departure ? departure.fromPortId : '')).join('')}</select>
        </div>
        <div class="field"><label for="dep-to">Port de déchargement</label>
          <select id="dep-to">${ports.filter((p) => p.role !== 'loading').map((p) => option(p.id, `${p.name} (${p.country})`, departure ? departure.toPortId : '')).join('')}</select>
        </div>
      </div>
      <div class="field-grid two">
        <div class="field"><label for="dep-status">Statut</label>
          <select id="dep-status">${Object.entries(DEPARTURE_STATUS).map(([value, meta]) => option(value, meta.label, departure ? departure.status : 'open')).join('')}</select>
        </div>
        <div class="field"><label for="dep-note">Note <span class="label-optional">facultatif</span></label><input id="dep-note" value="${esc(departure ? departure.note : '')}" placeholder="Véhicules et engins" /></div>
      </div>
    </form>`;
    modal({
      title: departure ? 'Modifier le départ' : 'Nouveau départ',
      body,
      footer: `<button class="btn btn-ghost" type="button" data-cancel>Annuler</button><button class="btn btn-primary" type="button" data-save>${icon('save', 17)} Enregistrer</button>`,
      onOpen: (modalEl, close) => {
        modalEl.querySelector('[data-cancel]').addEventListener('click', close);
        modalEl.querySelector('[data-save]').addEventListener('click', async () => {
          const payload = {
            ship: document.getElementById('dep-ship').value.trim(),
            fromPortId: document.getElementById('dep-from').value,
            toPortId: document.getElementById('dep-to').value,
            status: document.getElementById('dep-status').value,
            note: document.getElementById('dep-note').value.trim(),
          };
          const button = modalEl.querySelector('[data-save]');
          setLoading(button, true, 'Enregistrement…');
          try {
            if (departure) await T.api.put(`/api/admin/departures/${departure.id}`, payload);
            else await T.api.post('/api/admin/departures', payload);
            close();
            toast('Départ enregistré.', 'success');
            await refreshContent();
            loadAdminSection();
          } catch (err) {
            toast(err.message, 'error');
          } finally {
            setLoading(button, false);
          }
        });
      },
    });
  }

  function adminPortsHtml(ports) {
    return `<div class="panel">
      <div class="panel-head">
        <div><h2>Ports</h2><p>${ports.length} port(s) — coordonnées GPS exactes</p></div>
        <button class="btn btn-primary btn-sm" id="add-port" type="button">${icon('plus', 16)} Nouveau port</button>
      </div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Port</th><th>Pays</th><th>Rôle</th><th>Coordonnées</th><th></th></tr></thead>
        <tbody>
          ${ports
            .map(
              (p) => `<tr>
                <td><strong>${esc(p.name)}</strong><small>${esc(p.city || '')}</small></td>
                <td>${flag(p.countryCode)} ${esc(p.country)}</td>
                <td><span class="role-badge role-${esc(p.role)}">${p.role === 'loading' ? 'Chargement' : p.role === 'discharge' ? 'Déchargement' : 'Les deux'}</span></td>
                <td><code>${Number(p.lat).toFixed(4)}, ${Number(p.lng).toFixed(4)}</code></td>
                <td><div class="row-actions">
                  <button class="icon-btn" data-edit-port="${esc(p.id)}" aria-label="Modifier">${icon('edit', 16)}</button>
                  <button class="icon-btn btn-icon-danger" data-delete-port="${esc(p.id)}" aria-label="Supprimer">${icon('trash', 16)}</button>
                </div></td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table></div>
    </div>`;
  }

  function bindAdminPorts() {
    document.getElementById('add-port').addEventListener('click', () => portForm(null));
    $$('[data-edit-port]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = state.content.ports.find((x) => x.id === btn.dataset.editPort);
        portForm(p);
      });
    });
    $$('[data-delete-port]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!(await confirmDialog('Supprimer ce port ?', 'Les départs utilisant ce port devront être modifiés.', { confirmLabel: 'Supprimer' }))) return;
        try {
          await T.api.del(`/api/admin/ports/${btn.dataset.deletePort}`);
          toast('Port supprimé.', 'success');
          await refreshContent();
          loadAdminSection();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
  }

  function portForm(portItem) {
    const body = `<form id="port-form" class="form">
      <div class="field"><label for="pt-name">Nom du port</label><input id="pt-name" required value="${esc(portItem ? portItem.name : '')}" placeholder="Port de Douala" /></div>
      <div class="field-grid two">
        <div class="field"><label for="pt-city">Ville</label><input id="pt-city" value="${esc(portItem ? portItem.city : '')}" placeholder="Douala" /></div>
        <div class="field"><label for="pt-country">Pays</label><input id="pt-country" required value="${esc(portItem ? portItem.country : '')}" placeholder="Cameroun" /></div>
      </div>
      <div class="field-grid two">
        <div class="field"><label for="pt-code">Code pays</label><input id="pt-code" maxlength="2" value="${esc(portItem ? portItem.countryCode : '')}" placeholder="CM" /></div>
        <div class="field"><label for="pt-role">Rôle</label>
          <select id="pt-role">
            ${[['loading', 'Chargement'], ['discharge', 'Déchargement'], ['both', 'Les deux']].map(([value, label]) => option(value, label, portItem ? portItem.role : 'both')).join('')}
          </select>
        </div>
      </div>
      <div class="field-grid two">
        <div class="field"><label for="pt-lat">Latitude</label><input id="pt-lat" type="number" step="any" required value="${portItem ? Number(portItem.lat) : ''}" placeholder="4.0443" /></div>
        <div class="field"><label for="pt-lng">Longitude</label><input id="pt-lng" type="number" step="any" required value="${portItem ? Number(portItem.lng) : ''}" placeholder="9.7005" /></div>
      </div>
      <button class="btn btn-outline btn-sm" type="button" id="pt-locate">${icon('navigation', 15)} Utiliser ma position</button>
    </form>`;
    modal({
      title: portItem ? 'Modifier le port' : 'Nouveau port',
      body,
      footer: `<button class="btn btn-ghost" type="button" data-cancel>Annuler</button><button class="btn btn-primary" type="button" data-save>${icon('save', 17)} Enregistrer</button>`,
      onOpen: (modalEl, close) => {
        modalEl.querySelector('[data-cancel]').addEventListener('click', close);
        modalEl.querySelector('#pt-locate').addEventListener('click', () => {
          if (!navigator.geolocation) return toast('Géolocalisation indisponible.', 'error');
          navigator.geolocation.getCurrentPosition((position) => {
            modalEl.querySelector('#pt-lat').value = position.coords.latitude.toFixed(6);
            modalEl.querySelector('#pt-lng').value = position.coords.longitude.toFixed(6);
            toast('Coordonnées remplies.', 'success');
          }, () => toast('Impossible de récupérer votre position.', 'error'));
        });
        modalEl.querySelector('[data-save]').addEventListener('click', async () => {
          const payload = {
            name: document.getElementById('pt-name').value.trim(),
            city: document.getElementById('pt-city').value.trim(),
            country: document.getElementById('pt-country').value.trim(),
            countryCode: document.getElementById('pt-code').value.trim().toUpperCase(),
            role: document.getElementById('pt-role').value,
            lat: document.getElementById('pt-lat').value,
            lng: document.getElementById('pt-lng').value,
          };
          const button = modalEl.querySelector('[data-save]');
          setLoading(button, true, 'Enregistrement…');
          try {
            if (portItem) await T.api.put(`/api/admin/ports/${portItem.id}`, payload);
            else await T.api.post('/api/admin/ports', payload);
            close();
            toast('Port enregistré.', 'success');
            await refreshContent();
            loadAdminSection();
          } catch (err) {
            toast(err.message, 'error');
          } finally {
            setLoading(button, false);
          }
        });
      },
    });
  }

  function compressImage(file, maxWidth = 1600, maxHeight = 1200, quality = 0.82) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        try {
          let { width, height } = image;
          const ratio = Math.min(1, maxWidth / width, maxHeight / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const context = canvas.getContext('2d');
          context.fillStyle = '#ffffff';
          context.fillRect(0, 0, width, height);
          context.drawImage(image, 0, 0, width, height);
          URL.revokeObjectURL(url);
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch (err) {
          URL.revokeObjectURL(url);
          reject(err);
        }
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Image illisible'));
      };
      image.src = url;
    });
  }

  async function uploadImage(file) {
    let dataUrl;
    try {
      dataUrl = await compressImage(file);
    } catch (err) {
      dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    }
    const data = await T.api.post('/api/admin/upload', { dataUrl });
    return data.url;
  }

  function adminSlidersHtml(sliders) {
    return `<div class="panel">
      <div class="panel-head">
        <div><h2>Slider d’accueil</h2><p>${sliders.length} image(s) — entre 5 et 6 images, défilement toutes les 5 secondes.</p></div>
        <button class="btn btn-primary btn-sm" id="add-slider" type="button" ${sliders.length >= 6 ? 'disabled' : ''}>${icon('plus', 16)} Ajouter une image</button>
      </div>
      <div class="slider-admin-list">
        ${sliders
          .map(
            (slider, index) => `<div class="slider-admin-item">
              <img src="${esc(slider.src)}" alt="${esc(slider.caption)}" />
              <div class="slider-admin-text"><strong>${esc(slider.caption || 'Sans légende')}</strong><p>${esc(slider.sub || '')}</p><small>Position ${index + 1}</small></div>
              <div class="slider-admin-actions">
                <button class="icon-btn" data-slider-up="${esc(slider.id)}" aria-label="Monter" ${index === 0 ? 'disabled' : ''}>${icon('chevron-up', 18)}</button>
                <button class="icon-btn" data-slider-down="${esc(slider.id)}" aria-label="Descendre" ${index === sliders.length - 1 ? 'disabled' : ''}>${icon('chevron-down', 18)}</button>
                <button class="icon-btn" data-edit-slider="${esc(slider.id)}" aria-label="Modifier">${icon('edit', 16)}</button>
                <button class="icon-btn btn-icon-danger" data-delete-slider="${esc(slider.id)}" aria-label="Supprimer">${icon('trash', 16)}</button>
              </div>
            </div>`
          )
          .join('')}
      </div>
    </div>`;
  }

  function bindAdminSliders() {
    document.getElementById('add-slider').addEventListener('click', () => sliderForm(null));
    $$('[data-edit-slider]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pool = (state.adminData && state.adminData.sliders) || state.content.sliders;
        const slider = pool.find((s) => s.id === btn.dataset.editSlider);
        sliderForm(slider);
      });
    });
    $$('[data-delete-slider]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!(await confirmDialog('Supprimer cette image ?', 'Le slider doit conserver au moins 5 images.', { confirmLabel: 'Supprimer' }))) return;
        try {
          await T.api.del(`/api/admin/sliders/${btn.dataset.deleteSlider}`);
          toast('Image supprimée.', 'success');
          await refreshContent();
          loadAdminSection();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
    const reorder = async (id, direction) => {
      const sliders = state.content.sliders.slice().sort((a, b) => (a.order || 0) - (b.order || 0));
      const index = sliders.findIndex((s) => s.id === id);
      const target = index + direction;
      if (target < 0 || target >= sliders.length) return;
      [sliders[index], sliders[target]] = [sliders[target], sliders[index]];
      try {
        await T.api.post('/api/admin/sliders/reorder', { ids: sliders.map((s) => s.id) });
        await refreshContent();
        loadAdminSection();
      } catch (err) {
        toast(err.message, 'error');
      }
    };
    $$('[data-slider-up]').forEach((btn) => {
      btn.addEventListener('click', () => reorder(btn.dataset.sliderUp, -1));
    });
    $$('[data-slider-down]').forEach((btn) => {
      btn.addEventListener('click', () => reorder(btn.dataset.sliderDown, 1));
    });
  }

  function sliderForm(slider) {
    const body = `<form id="slider-form" class="form">
      <div class="field"><label>Image</label>
        <div class="upload-row">
          <input id="sl-image" type="text" value="${esc(slider ? slider.src : '')}" placeholder="/img/slider/slide1.jpg" />
          <label class="btn btn-outline btn-sm upload-btn" for="sl-file">${icon('upload', 15)} Importer</label>
          <input id="sl-file" type="file" accept="image/*" hidden />
        </div>
        <img id="sl-preview" class="img-preview ${slider ? '' : 'hidden'}" src="${esc(slider ? slider.src : '')}" alt="" />
        <p class="form-hint">Images compressées recommandées (1600 × 900 px, JPEG ou WebP).</p>
      </div>
      <div class="field"><label for="sl-caption">Légende principale</label><input id="sl-caption" required value="${esc(slider ? slider.caption : '')}" placeholder="Votre véhicule, pris en charge jusqu’au port" /></div>
      <div class="field"><label for="sl-sub">Sous-titre</label><input id="sl-sub" value="${esc(slider ? slider.sub : '')}" placeholder="Obtenir votre cotation" /></div>
    </form>`;
    modal({
      title: slider ? 'Modifier l’image du slider' : 'Ajouter une image au slider',
      body,
      footer: `<button class="btn btn-ghost" type="button" data-cancel>Annuler</button><button class="btn btn-primary" type="button" data-save>${icon('save', 17)} Enregistrer</button>`,
      onOpen: (modalEl, close) => {
        modalEl.querySelector('[data-cancel]').addEventListener('click', close);
        const fileInput = modalEl.querySelector('#sl-file');
        const imageInput = modalEl.querySelector('#sl-image');
        const preview = modalEl.querySelector('#sl-preview');
        fileInput.addEventListener('change', () => {
          const file = fileInput.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            preview.src = reader.result;
            preview.classList.remove('hidden');
          };
          reader.readAsDataURL(file);
        });
        modalEl.querySelector('[data-save]').addEventListener('click', async () => {
          const button = modalEl.querySelector('[data-save]');
          setLoading(button, true, 'Enregistrement…');
          try {
            let image = imageInput.value.trim();
            if (fileInput.files[0]) image = await uploadImage(fileInput.files[0]);
            if (!image) throw new Error('Choisissez une image.');
            const payload = {
              src: image,
              caption: document.getElementById('sl-caption').value.trim(),
              sub: document.getElementById('sl-sub').value.trim(),
            };
            if (slider) await T.api.put(`/api/admin/sliders/${slider.id}`, payload);
            else await T.api.post('/api/admin/sliders', payload);
            close();
            toast('Image enregistrée.', 'success');
            await refreshContent();
            loadAdminSection();
          } catch (err) {
            toast(err.message, 'error');
          } finally {
            setLoading(button, false);
          }
        });
      },
    });
  }

  function adminServicesHtml(services) {
    return `<div class="panel">
      <div class="panel-head">
        <div><h2>Services</h2><p>${services.length} service(s) proposés</p></div>
        <button class="btn btn-primary btn-sm" id="add-service" type="button">${icon('plus', 16)} Nouveau service</button>
      </div>
      <div class="admin-service-grid">
        ${services
          .map(
            (s) => `<div class="admin-service-card">
              <span class="service-icon">${esc(s.icon || '🚚')}</span>
              <div><h3>${esc(s.name)}</h3><p>${esc(s.description)}</p></div>
              <div class="row-actions">
                <button class="icon-btn" data-edit-service="${esc(s.id)}" aria-label="Modifier">${icon('edit', 16)}</button>
                <button class="icon-btn btn-icon-danger" data-delete-service="${esc(s.id)}" aria-label="Supprimer">${icon('trash', 16)}</button>
              </div>
            </div>`
          )
          .join('')}
      </div>
    </div>`;
  }

  function bindAdminServices() {
    document.getElementById('add-service').addEventListener('click', () => serviceForm(null));
    $$('[data-edit-service]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pool = (state.adminData && state.adminData.services) || state.content.services;
        const service = pool.find((s) => s.id === btn.dataset.editService);
        serviceForm(service);
      });
    });
    $$('[data-delete-service]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!(await confirmDialog('Supprimer ce service ?', 'Il disparaîtra de la page « Autres services ».', { confirmLabel: 'Supprimer' }))) return;
        try {
          await T.api.del(`/api/admin/services/${btn.dataset.deleteService}`);
          toast('Service supprimé.', 'success');
          await refreshContent();
          loadAdminSection();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
  }

  function serviceForm(service) {
    const body = `<form id="service-form" class="form">
      <div class="field-grid two">
        <div class="field"><label for="svf-name">Nom du service</label><input id="svf-name" required value="${esc(service ? service.name : '')}" placeholder="Transport routier" /></div>
        <div class="field"><label for="svf-icon">Icône <span class="label-optional">emoji</span></label><input id="svf-icon" maxlength="4" value="${esc(service ? service.icon : '')}" placeholder="🚛" /></div>
      </div>
      <div class="field"><label for="svf-description">Description</label><textarea id="svf-description" rows="3">${esc(service ? service.description : '')}</textarea></div>
    </form>`;
    modal({
      title: service ? 'Modifier le service' : 'Nouveau service',
      body,
      footer: `<button class="btn btn-ghost" type="button" data-cancel>Annuler</button><button class="btn btn-primary" type="button" data-save>${icon('save', 17)} Enregistrer</button>`,
      onOpen: (modalEl, close) => {
        modalEl.querySelector('[data-cancel]').addEventListener('click', close);
        modalEl.querySelector('[data-save]').addEventListener('click', async () => {
          const button = modalEl.querySelector('[data-save]');
          setLoading(button, true, 'Enregistrement…');
          try {
            const payload = {
              name: document.getElementById('svf-name').value.trim(),
              icon: document.getElementById('svf-icon').value.trim() || '🚚',
              description: document.getElementById('svf-description').value.trim(),
              active: true,
            };
            if (service) await T.api.put(`/api/admin/services/${service.id}`, payload);
            else await T.api.post('/api/admin/services', payload);
            close();
            toast('Service enregistré.', 'success');
            await refreshContent();
            loadAdminSection();
          } catch (err) {
            toast(err.message, 'error');
          } finally {
            setLoading(button, false);
          }
        });
      },
    });
  }

  function adminUsersHtml(users) {
    return `<div class="panel">
      <div class="panel-head">
        <div><h2>Utilisateurs</h2><p>${users.length} compte(s)</p></div>
      </div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Utilisateur</th><th>Coordonnées</th><th>Rôle</th><th>Demandes</th><th>Statut</th><th></th></tr></thead>
        <tbody>
          ${users
            .map(
              (user) => `<tr>
                <td><div class="user-cell"><span class="avatar">${esc(initials(user.name))}</span><div><strong>${esc(user.name)}</strong><small>Membre depuis ${fmtDate(user.createdAt, false)}</small></div></div></td>
                <td>${esc(user.email || '—')}<small>${esc(user.phone || '')}</small></td>
                <td>
                  <select data-role-user="${esc(user.id)}" ${user.id === state.user.id ? 'disabled' : ''}>
                    <option value="client" ${user.role === 'client' ? 'selected' : ''}>Client</option>
                    <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Administrateur</option>
                  </select>
                </td>
                <td>${user.quoteCount}</td>
                <td>${user.active ? '<span class="status-pill status-open"><span class="dot"></span>Actif</span>' : '<span class="status-pill status-refused"><span class="dot"></span>Désactivé</span>'}</td>
                <td><div class="row-actions">
                  <button class="btn btn-outline btn-xs" data-toggle-user="${esc(user.id)}" ${user.id === state.user.id ? 'disabled' : ''}>${user.active ? 'Désactiver' : 'Activer'}</button>
                  <button class="icon-btn btn-icon-danger" data-delete-user="${esc(user.id)}" ${user.id === state.user.id || user.role === 'admin' ? 'disabled' : ''} aria-label="Supprimer">${icon('trash', 16)}</button>
                </div></td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table></div>
    </div>`;
  }

  function bindAdminUsers() {
    $$('[data-role-user]').forEach((select) => {
      select.addEventListener('change', async () => {
        try {
          await T.api.put(`/api/admin/users/${select.dataset.roleUser}`, { role: select.value });
          toast('Rôle mis à jour.', 'success');
          loadAdminSection();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
    $$('[data-toggle-user]').forEach((button) => {
      button.addEventListener('click', async () => {
        const response = await T.api.get('/api/admin/users');
        const target = response.users.find((u) => u.id === button.dataset.toggleUser);
        if (!target) return;
        try {
          await T.api.put(`/api/admin/users/${target.id}`, { active: !target.active });
          toast(target.active ? 'Compte désactivé.' : 'Compte activé.', 'success');
          loadAdminSection();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
    $$('[data-delete-user]').forEach((button) => {
      button.addEventListener('click', async () => {
        if (!(await confirmDialog('Supprimer ce compte ?', 'Cette action est définitive.', { confirmLabel: 'Supprimer' }))) return;
        try {
          await T.api.del(`/api/admin/users/${button.dataset.deleteUser}`);
          toast('Compte supprimé.', 'success');
          loadAdminSection();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
  }

  function adminNotificationsHtml(notifications) {
    return `<div class="panel">
      <div class="panel-head">
        <div><h2>Notifications</h2><p>${notifications.filter((n) => !n.read).length} non lue(s)</p></div>
        <button class="btn btn-outline btn-sm" id="read-all" type="button">${icon('check', 16)} Tout marquer comme lu</button>
      </div>
      ${
        notifications.length
          ? `<div class="notification-list">${notifications
              .map(
                (n) => `<button class="notification-row ${n.read ? '' : 'unread'}" type="button" data-admin-notification="${esc(n.id)}" data-notification-quote="${esc(n.quoteId || '')}">
                  <span class="notification-dot"></span>
                  <div><strong>${esc(n.title)}</strong><p>${esc(n.message)}</p><small>${fmtDateTime(n.createdAt)}</small></div>
                  ${icon('chevron-right', 18)}
                </button>`
              )
              .join('')}</div>`
          : emptyState('bell', 'Aucune notification', 'Les nouvelles demandes apparaîtront ici.')
      }
    </div>`;
  }

  function bindAdminNotifications() {
    document.getElementById('read-all').addEventListener('click', async () => {
      try {
        await T.api.post('/api/admin/notifications/read-all', {});
        toast('Notifications marquées comme lues.', 'success');
        updateAdminBadge();
        loadAdminSection();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
    $$('[data-admin-notification]').forEach((row) => {
      row.addEventListener('click', async () => {
        try {
          await T.api.post(`/api/admin/notifications/${row.dataset.adminNotification}/read`, {});
        } catch (err) {
          /* noop */
        }
        row.classList.remove('unread');
        updateAdminBadge();
        if (row.dataset.notificationQuote) openQuoteModalById(row.dataset.notificationQuote);
        else loadAdminSection();
      });
    });
  }

  /* -------------------------------- Router ------------------------------- */

  function parseHash() {
    const raw = location.hash.replace(/^#\/?/, '') || 'home';
    const [pathPart, query] = raw.split('?');
    const params = {};
    new URLSearchParams(query || '').forEach((value, key) => {
      params[key] = value;
    });
    return { path: pathPart || 'home', params };
  }

  function route() {
    cleanupPage();
    const { path, params } = parseHash();
    const isAdmin = state.user && state.user.role === 'admin';

    if (path === 'login') return renderLogin(params);
    if (path === 'reset') return renderReset(params);
    if (!state.user && !state.visitor) return renderLogin();
    if (path === 'home' || path === '') return renderHome();
    if (path === 'roro') return renderRoro(params);
    if (path === 'roro/coordonnees') return renderRoroContact();
    if (path === 'services') return renderServices();
    if (path === 'groupage') return renderGroupage();
    if (path === 'contact') return renderContact();
    if (path.startsWith('service/')) return renderServiceQuote(path.split('/')[1]);
    if (path === 'account') return renderAccount();
    if (path === 'confirmation') return renderConfirmation();
    if (path === 'admin' || path.startsWith('admin/')) {
      if (!isAdmin) return renderLogin({ admin: true });
      return renderAdmin(path.split('/')[1] || 'dashboard');
    }
    return renderHome();
  }

  async function boot() {
    try {
      const me = await T.api.get('/api/auth/me');
      state.user = me.user;
    } catch (err) {
      state.user = null;
    }
    try {
      state.content = await T.api.get('/api/content');
    } catch (err) {
      document.getElementById('app').innerHTML = `<div class="error-page">${emptyState(
        'alert',
        'Serveur indisponible',
        'Impossible de charger les données de l’application. Vérifiez que le serveur est démarré.',
        '<button class="btn btn-primary" onclick="location.reload()">Réessayer</button>'
      )}</div>`;
      return;
    }
    if (!location.hash) {
      location.hash = state.user || state.visitor ? '#/home' : '#/login';
    } else {
      route();
    }
    if (window.T && T.i18n && T.i18n.observe) T.i18n.observe();
    document.addEventListener('click', (event) => {
      const btn = event.target.closest && event.target.closest('[data-lang]');
      if (btn && window.T && T.i18n) T.i18n.set(btn.dataset.lang);
    });
    window.addEventListener('hashchange', route);
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }

  boot();
})();
