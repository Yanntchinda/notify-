'use strict';

/* Audit des traductions : rend l’application en anglais et en allemand
   (jsdom, visiteur + clients connectés pour l’admin et l’espace client),
   puis liste chaque nœud de texte / attribut encore teinté de français.
   Usage : node scripts/i18n-audit.js [en|de|all]     (BASE_URL facultative) */
const { JSDOM, VirtualConsole } = require('jsdom');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:3000';
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const target = (process.argv[2] || 'all').toLowerCase();
const LOCALES = target === 'all' ? ['en', 'de'] : [target];

/* Marqueurs typiquement français (l’allemand n’utilise ni é/à/ç ni ces mots-outils) */
const FR_WORD = /\b(pour|votre|vos|notre|nos|avec|dans|sous|sans|entre|jusqu[’']|après|lorsque|mais|aussi|même|cette|cette|ces|été|sont|avez|êtes|être|faites|faire|depuis|lorsque|quelqu|document|douane)\b/i;
const FR_ACCENT = /[éèêëàâçùôîûœæ]/i;
const FR_BARE = /\b(l[’']|d[’']|n[’']|qu[’']|s[’']|c[’']|j[’'])(un|une|le|la|les|de|du|notre|votre|son|ses|on|il|elle|ils|elles|être|envoi|envoy)/i;
const FR_LABELS = /^(Envoyer|Envoyé|Annuler|Supprimer|Modifier|Ajouter|Ajouter un|Fermer|Retour|Chargement|Connexion|Déconnexion|Administration|Tableau de bord|Notifications|Tout marquer comme lu|Marquer comme lu|Enregistrer|Sélectionnez|Rechercher|Réinitialiser|Actualiser|Afficher|Créer|Contacter|Désactiver|Activer|Retirer|Vérifier|Confirmer|Valider|Patientez|Exporter|Télécharger|Remplacer|Insérer|Enregistrement|Suppression|Modification|Ajouter|Création|Aucune|Aucun|Toutes|Tous|Oui|Non|Merci|Bienvenue|Fil conducteur)\b/i;

function suspicious(text) {
  const t = String(text || '').trim();
  if (t.length < 2) return false;
  if (FR_ACCENT.test(t)) return true;
  if (FR_WORD.test(t)) return true;
  if (FR_BARE.test(t)) return true;
  if (FR_LABELS.test(t)) return true;
  return false;
}

/* Noms propres / marques qu’on ne traduit pas : on les retire du rapport. */
const WHITELIST = [
  /^MV [A-ZÀ-Þ]/,
  /^Port(s)? /i,
  /^Douala|^Conakry|^Lomé|^Abidjan|^Cotonou|^Dakar|^Libreville|^Tema|^Banjul|^Matadi|^Bata|^Casablanca|^Pointe-Noire|^Marrakech/i,
  /^Anvers|^Hambourg/i,
  /Cameroun|Côte d[’']Ivoire|Guinée|Sénégal|Bénin|Togo|Gabon|Maroc|Congo|Nigeria|Sierra Leone|Gambie|Angola|Ghana|Mauritanie|Équatoriale|Liberia|Libéria|Mauritanie|Elfenbeinküste/i,
  /^Liège|^Namur|^Bruxelles|^Nantes|^Marseille|^Paris|^Lyon|^Strasbourg/i,
  /\bLiège\b|\bBonabéri\b/i,
  /^FCFA\b/,
  /* Données de démo de data/db.json affichées telles quelles (contenu utilisateur non traduisible) */
  /Cotation confirmée pour le Hilux/i,
  /^Dépôt Direct/i,
  /Réponse de test UI/i,
  /Cotation pour un Land Cruiser/i,
  /Nous n[’']avons plus de 20 pieds/i,
  /Complet — liste d[’']attente/i,
  /Départ régulier Belgique/i,
  /Expédition régulière/i,
  /Tous véhicules, utilitaires/i,
  /Voitures, (4x4|motos)/i,
  /Véhicules particuliers/i,
  /Véhicules et (machinerie|marchandises|matériel)/i,
];

const IDENTICAL_OK = /^(Notifications|Administration|Transport|Groupage|E-mail)$/;

function looksWhitelisted(text) {
  const t = String(text || '').replace(/^\[[a-z-]+\]\s*/, '').trim();
  if (!t) return true;
  if (IDENTICAL_OK.test(t)) return true;
  return WHITELIST.some((re) => re.test(t));
}

async function createDom(lang, admin) {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', (error) => {
    if (!/Not implemented/.test(error.message)) errors.push(`jsdom: ${error.message}`);
  });
  virtualConsole.on('error', (...args) => {
    const text = args.map(String).join(' ');
    if (!/Not implemented/.test(text)) errors.push(`console: ${text}`);
  });

  const dom = await JSDOM.fromURL(`${BASE}/`, {
    runScripts: 'dangerously',
    resources: 'usable',
    pretendToBeVisual: true,
    virtualConsole,
    beforeParse(window) {
      window.scrollTo = () => {};
      window.HTMLElement.prototype.scrollIntoView = () => {};
      try { window.localStorage.setItem('transit_lang', lang); } catch (_) { /* noop */ }
      try { window.sessionStorage.setItem('transit_visitor', '1'); } catch (_) { /* noop */ }
      let cookie = '';
      const json = (data) =>
        new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
      window.fetch = async (url, options = {}) => {
        const href = new URL(url, BASE).href;
        if (href.startsWith('https://nominatim.openstreetmap.org/search')) return json([{ lat: '50.6326', lon: '5.5797', display_name: 'Liège, Belgique', name: 'Liège', address: { city: 'Liège', country: 'Belgique', country_code: 'be' } }]);
        if (href.startsWith('https://nominatim.openstreetmap.org/reverse')) return json({ lat: '50.6326', lon: '5.5797', display_name: 'Liège, Belgique', name: 'Liège', address: { city: 'Liège', country: 'Belgique', country_code: 'be' } });
        if (href.startsWith('https://router.project-osrm.org/route')) return json({ code: 'Ok', routes: [{ distance: 102500, duration: 5100, geometry: { coordinates: [[5.5797, 50.6326], [4.4024, 51.2616]] } }] });
        const headers = { ...(options.headers || {}) };
        if (cookie) headers.cookie = cookie;
        const response = await fetch(href, { ...options, headers });
        const setCookie = typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [];
        if (setCookie.length) cookie = setCookie.map((item) => item.split(';')[0]).join('; ');
        return response;
      };
    },
  });
  return { dom, errors };
}

async function loginAs(window, email, password) {
  const doc = window.document;
  window.location.hash = '#/login';
  await wait(1200);
  const emailEl = doc.querySelector('[data-f="lEmail"]');
  if (!emailEl) return false;
  emailEl.value = email;
  doc.querySelector('[data-f="lPass"]').value = password;
  doc.querySelector('[data-form="login"]').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await wait(1600);
  return true;
}

function collect(window) {
  const doc = window.document;
  /* noscript : impossible à traduire, hors périmètre. */
  doc.querySelectorAll('noscript').forEach((el) => el.remove());
  const found = new Set();
  const walker = doc.createTreeWalker(doc.body, window.NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = (walker.currentNode.nodeValue || '').trim();
    if (text.length >= 2 && suspicious(text) && !looksWhitelisted(text)) found.add(text);
  }
  for (const el of doc.querySelectorAll('[placeholder],[aria-label],[title],[alt]')) {
    for (const attr of ['placeholder', 'aria-label', 'title', 'alt']) {
      const text = (el.getAttribute(attr) || '').trim();
      if (text.length >= 2 && suspicious(text) && !looksWhitelisted(text)) found.add(`[${attr}] ${text}`);
    }
  }
  return [...found];
}

async function auditLocale(lang) {
  const { dom } = await createDom(lang, false);
  const window = dom.window;
  const doc = window.document;
  await wait(1800);
  const report = {};

  const visitorRoutes = [
    ['home', '#/home', 1200],
    ['roro', '#/roro', 1000],
    ['groupage', '#/groupage', 1000],
    ['services', '#/services', 1000],
    ['service_camion', '#/service/svc_routier', 1000],
    ['contact', '#/contact', 1000],
    ['confirmation', '#/confirmation', 800],
    ['reset', '#/reset', 800],
    ['roro2step', '#/roro/coordonnees', 800],
  ];
  for (const [name, hash, delay] of visitorRoutes) {
    window.location.hash = hash;
    await wait(delay);
    report[name] = collect(window);
  }

  /* Espace client */
  const clientDom = await createDom(lang, false);
  const cwindow = clientDom.dom.window;
  await wait(1600);
  if (await loginAs(cwindow, 'client@transit.app', 'client123')) {
    for (const [name, hash, delay] of [['account', '#/account', 1300], ['account-references', '#/account', 1300]]) {
      cwindow.location.hash = hash;
      await wait(delay);
      report['client-' + name] = collect(cwindow);
      if (name === 'account-references') {
        const tab = cwindow.document.querySelector('[data-account-tab="references"]');
        if (tab) { tab.click(); await wait(1200); report['client-references'] = collect(cwindow); }
      }
    }
    cwindow.close();
  }

  /* Administration */
  const adminDom = await createDom(lang, true);
  const awindow = adminDom.dom.window;
  await wait(1600);
  if (await loginAs(awindow, 'admin@transit.app', 'admin123')) {
    for (const [name, hash, delay] of [
      ['admin-dashboard', '#/admin', 1400],
      ['admin-quotes', '#/admin/quotes', 1300],
      ['admin-departures', '#/admin/departures', 1300],
      ['admin-ports', '#/admin/ports', 1300],
      ['admin-sliders', '#/admin/sliders', 1300],
      ['admin-services', '#/admin/services', 1300],
      ['admin-users', '#/admin/users', 1300],
    ]) {
      awindow.location.hash = hash;
      await wait(delay);
      report[name] = collect(awindow);
    }
    /* Modale de réponse sur la première cotation */
    awindow.location.hash = '#/admin/quotes';
    await wait(1200);
    const first = awindow.document.querySelector('[data-quote-id]');
    if (first) {
      first.click();
      await wait(600);
      report['admin-respond-modal'] = collect(awindow);
    }
    /* Modale nouveau départ */
    awindow.location.hash = '#/admin/departures';
    await wait(1000);
    const addBtn = awindow.document.getElementById('add-departure');
    if (addBtn) {
      addBtn.click();
      await wait(500);
      report['admin-departure-modal'] = collect(awindow);
    }
    awindow.close();
  }

  window.close();
  return report;
}

(async () => {
  for (const lang of LOCALES) {
    console.log(`\n================ ${lang.toUpperCase()} ================`);
    const report = await auditLocale(lang);
    let total = 0;
    for (const [route, strings] of Object.entries(report)) {
      const unique = [...new Set(strings)];
      if (!unique.length) { console.log(`\n— ${route} : propre`); continue; }
      total += unique.length;
      console.log(`\n— ${route} (${unique.length}) :`);
      for (const s of unique.sort()) console.log('   ' + s);
    }
    console.log(`\n[${lang}] TOTAL chaînes suspectes : ${total}`);
  }
  process.exit(0);
})().catch((err) => { console.error('ÉCHEC :', err); process.exit(1); });
