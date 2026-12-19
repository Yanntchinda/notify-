'use strict';

/* Test de fumée complet : visiteur, cotation Expédition, connexion admin, modules admin. */
const { JSDOM, VirtualConsole } = require('jsdom');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:3000';
const errors = [];

function log(...args) {
  console.log(...args);
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function createDom() {
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', (error) => {
    if (!/Not implemented/.test(error.message)) errors.push(`jsdom: ${error.message}`);
  });
  virtualConsole.on('error', (...args) => {
    const text = args.map(String).join(' ');
    if (!/Not implemented/.test(text)) errors.push(`console: ${text}`);
  });
  const dom = await JSDOM.fromURL(BASE, {
    runScripts: 'dangerously',
    resources: 'usable',
    pretendToBeVisual: true,
    virtualConsole,
    beforeParse(window) {
      window.scrollTo = () => {};
      window.HTMLElement.prototype.scrollIntoView = () => {};
      let cookie = '';
      window.fetch = async (url, options = {}) => {
        const target = new URL(url, BASE).href;
        const headers = { ...(options.headers || {}) };
        if (cookie) headers.cookie = cookie;
        const response = await fetch(target, { ...options, headers });
        const setCookie = typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [];
        if (setCookie.length) cookie = setCookie.map((item) => item.split(';')[0]).join('; ');
        return response;
      };
    },
  });
  return dom;
}

async function main() {
  /* ------------------------------ Visiteur ------------------------------ */
  const visitorDom = await createDom();
  const vwindow = visitorDom.window;
  await wait(2000);
  const vdoc = vwindow.document;
  vdoc.querySelector('[data-act="guest"]').click();
  await wait(500);

  vwindow.location.hash = '#/roro';
  await wait(900);
  if (!vdoc.getElementById('roro-form')) throw new Error('Formulaire Expédition absent');

  // Aucun bouton GPS ni carte : la ville du véhicule et la destination sont saisies au clavier.
  vdoc.getElementById('roro-brand').value = 'Toyota';
  vdoc.getElementById('roro-model').value = 'Hilux';
  vdoc.getElementById('roro-year').value = '2022';
  vdoc.getElementById('roro-name').value = 'Test Visiteur';
  vdoc.getElementById('roro-phone').value = '+237600112233';
  vdoc.getElementById('roro-email').value = 'visiteur.test@example.cm';
  vdoc.getElementById('roro-address').value = 'Liège, Belgique';

  const destSel = vdoc.getElementById('roro-destination');
  destSel.value = 'port_cotonou';
  destSel.dispatchEvent(new vwindow.Event('change', { bubbles: true }));

  // Photo obligatoire : on injecte un PNG minimal (signature PNG) via un setter natif.
  const photoBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52]);
  const photoFile = new vwindow.File([photoBytes], 'vehicule.png', { type: 'image/png' });
  const photoInput = vdoc.getElementById('roro-photo-input');
  Object.defineProperty(photoInput, 'files', { value: [photoFile], configurable: true });
  photoInput.dispatchEvent(new vwindow.Event('change', { bubbles: true }));
  await wait(1600);
  const photoPreview = vdoc.getElementById('roro-photo-preview');
  if (!photoPreview || photoPreview.hidden) throw new Error('La photo du véhicule n’a pas été prise en compte');
  log('✓ Photo du véhicule envoyée');

  vdoc.getElementById('roro-form').dispatchEvent(new vwindow.Event('submit', { bubbles: true, cancelable: true }));
  await wait(2500);
  const confirmation = vdoc.querySelector('.confirm-card');
  if (!confirmation) throw new Error('Page de confirmation absente après envoi Expédition');
  const number = vdoc.querySelector('.quote-ref strong').textContent.trim();
  log('✓ Cotation Expédition visiteur créée :', number);
  if (!/^RR-\d{4}-\d{4}$/.test(number)) throw new Error(`Numéro de demande inattendu : ${number}`);
  const photoInRecap = confirmation.querySelector('img.quote-photo');
  if (!photoInRecap) throw new Error('Photo du véhicule absente du récapitulatif');
  log('✓ Photo reprise dans le récapitulatif');
  const recap = confirmation.textContent.replace(/\s+/g, ' ');
  if (!/Port d'Anvers|Port de Marseille|Port de Hambourg/.test(recap)) throw new Error('Port de départ absent du récapitulatif');
  if (!/Destination : Cotonou \(Bénin\)/.test(recap)) throw new Error(`Destination absente du récapitulatif : ${recap}`);
  if (!/Cotation estimée : 835/.test(recap)) throw new Error(`Cotation estimée Cotonou/Car absente : ${recap}`);
  log('✓ Port de départ le plus proche et distance repris dans le récapitulatif');
  vwindow.close();

  /* -------------------------------- Admin -------------------------------- */
  const adminDom = await createDom();
  const awindow = adminDom.window;
  await wait(2000);
  const adoc = awindow.document;
  const demoAdmin = adoc.querySelector('[data-demo="admin"]');
  if (!demoAdmin) throw new Error('Bouton démo admin absent');
  demoAdmin.click();
  await wait(1800);
  if (!/admin-shell/.test(adoc.getElementById('app').innerHTML)) throw new Error('Espace admin non rendu');
  log('✓ Connexion admin réussie');
  if (adoc.querySelectorAll('.stat-card').length !== 4) throw new Error('Statistiques admin incomplètes');
  log('✓ Tableau de bord admin rendu');

  const sections = ['quotes', 'departures', 'ports', 'slider', 'services', 'users', 'notifications', 'dashboard'];
  for (const section of sections) {
    awindow.location.hash = `#/admin/${section}`;
    await wait(900);
    const html = adoc.getElementById('admin-content').innerHTML;
    if (!html || html.length < 100) throw new Error(`Section admin vide : ${section}`);
    if (/loading-block/.test(html)) throw new Error(`Section admin encore en chargement : ${section}`);
    log(`✓ Admin / ${section} (${html.length} caractères)`);
  }

  // Vérifie que la demande visiteur apparaît dans les cotations.
  awindow.location.hash = '#/admin/quotes';
  await wait(900);
  if (!/visiteur.test@example.cm|Test Visiteur/.test(adoc.getElementById('admin-content').innerHTML)) {
    throw new Error('Demande visiteur absente de la liste admin');
  }
  log('✓ Demande visiteur visible côté admin');

  // Chaque demande doit pouvoir s’ouvrir : un champ manquant ne doit pas faire exploser la modale.
  const quoteCards = Array.from(adoc.querySelectorAll('[data-quote-id]')).slice(0, 10);
  if (!quoteCards.length) throw new Error('Aucune cotation à ouvrir côté admin');
  let opened = 0;
  let residue = 0;
  for (const card of quoteCards) {
    card.click();
    await wait(700);
    const modal = adoc.querySelector('.modal, .modal-card, dialog');
    if (!modal || !modal.querySelector('#respond-form')) throw new Error(`Modale de réponse absente (${card.textContent.trim().slice(0, 24)})`);
    if (/undefined|NaN|\[object Object\]/.test(modal.textContent)) {
      residue++;
      log(`  ! résidu dans le détail : ${card.textContent.replace(/\s+/g, ' ').trim().slice(0, 40)}`);
    }
    const closeBtn = adoc.querySelector('.modal-close, [data-close]');
    if (closeBtn) closeBtn.click();
    else adoc.dispatchEvent(new awindow.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await wait(400);
    opened++;
  }
  if (residue) throw new Error(`${residue} détail(s) de demande avec des valeurs undefined/NaN`);
  log(`✓ ${opened} demandes ouvertes côté admin sans erreur ni résidu`);
  awindow.close();

  if (errors.length) {
    console.log('\nErreurs JavaScript :');
    for (const error of errors) console.log(' -', error);
    process.exitCode = 1;
  } else {
    console.log('\nAucune erreur JavaScript détectée.');
  }
}

main().catch((error) => {
  console.error('\nÉCHEC :', error.message);
  if (errors.length) for (const item of errors) console.error(' -', item);
  process.exit(1);
});
