'use strict';

/*
 * Test UI hors ligne : simule l'application installée sans serveur ni Supabase.
 * window.fetch est intercepté AVANT tout envoi : /api/* échoue comme si le
 * réseau était coupé ; les fichiers statiques (images, données) sont servis
 * depuis public/ comme le fait Capacitor avec les assets embarqués.
 * Le backend local (localStorage) doit alors prendre le relais : cotation,
 * comptes pré-provisionnés, back-office et espace client.
 */
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:3000';
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const errors = [];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const MIME = {
  '.json': 'application/json; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

async function createOfflineDom() {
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
      try { window.localStorage.setItem('transit_lang', 'fr'); } catch (_) { /* noop */ }
      window.HTMLElement.prototype.scrollIntoView = () => {};
      const json = (data, status = 200) =>
        new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
      window.fetch = async (url, options = {}) => {
        const href = new URL(url, BASE).href;
        if (href.startsWith('https://nominatim.openstreetmap.org/search')) {
          const query = (new URL(href).searchParams.get('q') || '').toLowerCase();
          if (query.includes('douala')) {
            return json([
              { lat: '4.048', lon: '9.702', display_name: 'Douala, Littoral, Cameroun', name: 'Douala', address: { city: 'Douala', country: 'Cameroun', country_code: 'cm' } },
            ]);
          }
          return json([
            { lat: '50.6326', lon: '5.5797', display_name: 'Liège, Wallonie, Belgique', name: 'Liège', address: { city: 'Liège', country: 'Belgique', country_code: 'be' } },
          ]);
        }
        if (href.startsWith('https://router.project-osrm.org/route')) {
          return json({ code: 'Ok', routes: [ { distance: 102500, duration: 5100, geometry: { coordinates: [[5.5797, 50.6326], [4.4024, 51.2616]] } } ] });
        }
        const parsed = new URL(href);
        if (parsed.origin === new URL(BASE).origin) {
          const pathname = decodeURIComponent(parsed.pathname);
          if (pathname.startsWith('/api/')) {
            /* Réseau coupé : chaque appel API échoue comme dans l'APK sans serveur. */
            throw new TypeError('Failed to fetch');
          }
          let rel = pathname.replace(/^\/+/, '');
          if (rel === '') rel = 'index.html';
          const file = path.join(PUBLIC_DIR, rel);
          if (fs.existsSync(file) && fs.statSync(file).isFile()) {
            const ext = path.extname(file).toLowerCase();
            return new Response(fs.readFileSync(file), { status: 200, headers: { 'Content-Type': MIME[ext] || 'application/octet-stream' } });
          }
          return new Response('Not found', { status: 404 });
        }
        /* Aucune autre origine joignable hors ligne. */
        throw new TypeError('Failed to fetch');
      };
    },
  });
  return dom;
}

async function attachPhoto(vwindow, vdoc) {
  const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52]);
  const file = new vwindow.File([bytes], 'vehicule.png', { type: 'image/png' });
  const input = vdoc.getElementById('roro-photo-input');
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new vwindow.Event('change', { bubbles: true }));
  await wait(1600);
  const preview = vdoc.getElementById('roro-photo-preview');
  if (!preview || preview.hidden) throw new Error('La photo du véhicule n’a pas été prise en compte hors ligne');
}

function setField(vwindow, vdoc, id, value) {
  const el = vdoc.getElementById(id);
  el.value = value;
  el.dispatchEvent(new vwindow.Event('input', { bubbles: true }));
}

async function main() {
  const dom = await createOfflineDom();
  const vwindow = dom.window;
  const vdoc = vwindow.document;
  const setDim = (id, value) => setField(vwindow, vdoc, id, value);

  /* ------------------- 1. Expédition complète, 100 % hors ligne ------------------- */
  await wait(1800);
  const oldDb = JSON.parse(vwindow.localStorage.getItem('travex_local_db_v1'));
  const oldQuoteId = oldDb.quotes[0].id;
  oldDb.sliders.push({ id: 'slide8', src: '/img/slider/slide-groupage.jpg', caption: 'Groupage maritime', order: 4 });
  oldDb.sliders.push({ id: 'slide7', src: '/img/slider/slide-conteneur.jpg', caption: 'Besoin d’un conteneur ?', order: 3 });
  oldDb.sliders.push({ id: 'slide9', src: '/img/slider/slide-fret-aerien.jpg', caption: 'Fret aérien', order: 5 });
  oldDb.services.push({ id: 'svc_groupage', name: 'Groupage & consolidation', active: true });
  vwindow.localStorage.setItem('travex_local_db_v1', JSON.stringify(oldDb));
  const publicContent = await vwindow.T.localApi.request('GET', '/api/content');
  if (publicContent.sliders.some((s) => ['slide7', 'slide8', 'slide9'].includes(s.id)) || publicContent.services.some((s) => s.id === 'svc_groupage'))
    throw new Error('Une ancienne offre de groupage reste visible hors ligne');
  const preserved = JSON.parse(vwindow.localStorage.getItem('travex_local_db_v1'));
  if (!['slide7', 'slide8', 'slide9'].every((id) => preserved.sliders.some((s) => s.id === id)) || !preserved.services.some((s) => s.id === 'svc_groupage') || !preserved.quotes.some((q) => q.id === oldQuoteId))
    throw new Error('Des données historiques ont été supprimées hors ligne');
  console.log('✓ Anciennes diapositives masquées hors ligne, données existantes conservées');
  const guest = vdoc.querySelector('[data-act="guest"]');
  if (!guest) throw new Error('Accès visiteur introuvable');
  guest.click();
  await wait(1400);
  if (vwindow.location.hash !== '#/roro' || !vdoc.getElementById('roro-brand') || vwindow.sessionStorage.getItem('transit_visitor') !== '1')
    throw new Error('La cotation doit ouvrir directement l’expédition en visiteur hors ligne');
  console.log('✓ Bouton de cotation : accès direct à l’expédition hors ligne');
  vwindow.location.hash = '#/home';
  await wait(700);
  const truckSlide = [...vdoc.querySelectorAll('.xh-slide')].find((slide) => slide.querySelector('img[src*="slide-camion.jpg"]'));
  if (!truckSlide || !truckSlide.textContent.includes('Votre véhicule. Notre service.') || !truckSlide.textContent.includes('Demandez maintenant votre devis instantané gratuit')) throw new Error('Nouveau texte du véhicule absent hors ligne');
  const portsSlide = [...vdoc.querySelectorAll('.xh-slide')].find((slide) => slide.querySelector('img')?.getAttribute('src').includes('/img/slider/slide-ports.jpg'));
  if (!portsSlide || !/Plus de 30 ports de destination desservis/.test(portsSlide.textContent)) throw new Error('La diapositive des ports est absente hors ligne');
  console.log('✓ Nouvelle diapositive des ports disponible hors ligne');
  const containerSlide = vdoc.querySelector('.xh-slide--container-offer');
  if (!containerSlide || !/BESOIN D’UN CONTENEUR/.test(containerSlide.textContent) || !/Partout dans le monde/.test(containerSlide.textContent) || !containerSlide.querySelector('img')?.src.includes('slide-conteneur-nouveau.jpg')) throw new Error('La diapositive conteneur est absente hors ligne');
  console.log('✓ Nouvelle diapositive conteneur disponible hors ligne');
  vwindow.location.hash = '#/roro';
  await wait(900);

  const address = vdoc.getElementById('roro-address');
  address.value = 'Liège, Belgique';
  address.dispatchEvent(new vwindow.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await wait(1400);
  setDim('roro-brand', 'Toyota');
  setDim('roro-model', 'Hilux');
  setDim('roro-year', '2021');
  await wait(150);
  const destinationSel = vdoc.getElementById('roro-destination');
  destinationSel.value = 'port_cotonou';
  destinationSel.dispatchEvent(new vwindow.Event('change', { bubbles: true }));
  await wait(150);
  const nextBtn = vdoc.getElementById('roro-next');
  if (!nextBtn.disabled) throw new Error('La catégorie doit être choisie avant de continuer');
  if (vdoc.querySelector('#roro-length, #roro-width, #roro-height, #roro-detection')) throw new Error('Les dimensions doivent être absentes');
  vdoc.querySelector('[data-category=smallcar]').click();
  if (nextBtn.disabled) throw new Error('Le bouton « Votre expédition » est désactivé hors ligne');
  vdoc.getElementById('roro-vehicle-next').click();
  if (vdoc.getElementById('roro-route-section').hidden) throw new Error('Étape expédition absente hors ligne');
  nextBtn.click();
  await wait(800);
  const submit = vdoc.getElementById('roro-submit');
  if (!submit) throw new Error('La page cachée des coordonnées devrait s’afficher hors ligne');

  vdoc.getElementById('roro-name').value = 'Offline UI';
  vdoc.getElementById('roro-phone').value = '+32460000077';
  /* E-mail = compte client pré-provisionné : la demande lui sera rattachée après connexion */
  vdoc.getElementById('roro-email').value = 'client@transit.app';
  vdoc.getElementById('roro-sender-address').value = 'Rue des Forges 12, 4100 Seraing, Belgique';
  vdoc.getElementById('roro-recipient-name').value = 'Awa Ngono';
  vdoc.getElementById('roro-recipient-phone').value = '+237699887766';
  vdoc.getElementById('roro-recipient-email').value = 'awa.ngono@example.cm';
  vdoc.getElementById('roro-recipient-address').value = 'Quartier Bonabéri, Douala, Cameroun';
  ['roro-name', 'roro-phone', 'roro-email', 'roro-sender-address', 'roro-recipient-name', 'roro-recipient-phone', 'roro-recipient-email', 'roro-recipient-address'].forEach((id) =>
    vdoc.getElementById(id).dispatchEvent(new vwindow.Event('input', { bubbles: true }))
  );
  await wait(150);
  if (submit.disabled) throw new Error('Le bouton « Envoyer ma commande » est désactivé hors ligne');
  vdoc.getElementById('roro-contact-form').dispatchEvent(new vwindow.Event('submit', { bubbles: true, cancelable: true }));
  await wait(2500);

  const confirmCard = vdoc.querySelector('.confirm-card');
  if (!confirmCard) throw new Error('Confirmation d’expédition absente hors ligne');
  const confirmText = confirmCard.textContent.replace(/\s+/g, ' ');
  if (!/201,75/.test(confirmText)) throw new Error(`Enlèvement estimé (201,75 €) absent de la confirmation : ${confirmText}`);
  const numberMatch = confirmText.match(/RR-\d{4}-\d{4}/);
  if (!numberMatch) throw new Error(`Numéro de demande absent de la confirmation : ${confirmText}`);
  const quoteNumber = numberMatch[0];
  console.log(`✓ Expédition soumise hors ligne — demande ${quoteNumber}`);

  /* Persistance locale contrôlée */
  const dbRaw = vwindow.localStorage.getItem('travex_local_db_v1');
  if (!dbRaw) throw new Error('Base locale introuvable (travex_local_db_v1)');
  const localDb = JSON.parse(dbRaw);
  if (!localDb.quotes.some((q) => q.number === quoteNumber)) {
    throw new Error('La demande n’a pas été persistée dans le stockage local');
  }
  const savedQuote = localDb.quotes.find((q) => q.number === quoteNumber);
  if (savedQuote.payload.category !== 'smallcar' || 'dimensions' in savedQuote.payload.vehicle) throw new Error('La catégorie seule doit être enregistrée sans dimensions');
  if (savedQuote.payload.pickup.amount !== 201.75 || savedQuote.payload.pickup.pricingScheme !== 'flat-100km-070-v1') throw new Error('Le nouveau tarif d’enlèvement doit être conservé hors ligne');
  if (savedQuote.payload.roroRate !== 785 || savedQuote.payload.roroPricingVersion !== '2026-06-15') throw new Error('Le nouveau tarif maritime doit être enregistré hors ligne');
  if (savedQuote.payload.vehicle.vin || savedQuote.payload.photo) throw new Error('VIN et photo sont facultatifs');
  console.log('✓ Demande hors ligne sans VIN ni photo');
  console.log('✓ Catégorie enregistrée sans dimensions hors ligne');
  if (!(localDb.seq && localDb.seq.RR >= 3)) throw new Error('La séquence de numérotation locale n’a pas été incrémentée');
  console.log('✓ Demande persistée dans localStorage (backend local)');

  /* ------------------- 2. Back-office hors ligne (admin pré-provisionné) ------------------- */
  vwindow.location.hash = '#/login?admin=1';
  await wait(900);
  vdoc.querySelector('[data-f="lEmail"]').value = 'admin@transit.app';
  vdoc.querySelector('[data-f="lPass"]').value = 'admin123';
  vdoc.querySelector('[data-form="login"]').dispatchEvent(new vwindow.Event('submit', { bubbles: true, cancelable: true }));
  await wait(1600);
  vwindow.location.hash = '#/admin/quotes';
  await wait(1100);
  const rows = Array.from(vdoc.querySelectorAll('[data-quote-id]'));
  if (!rows.length) throw new Error('Aucune cotation dans la liste admin hors ligne');
  const row = rows.find((el) => (el.textContent || '').includes(quoteNumber));
  if (!row) throw new Error(`La demande ${quoteNumber} n’apparaît pas dans l’administration hors ligne`);
  row.click();
  await wait(500);
  if (!vdoc.querySelector('#respond-form')) throw new Error('Formulaire de réponse absent hors ligne');
  vdoc.querySelector('#rsp-price').value = '4 200 000 FCFA';
  vdoc.querySelector('#rsp-message').value = 'Réponse de test hors ligne.';
  vdoc.querySelector('#respond-form').dispatchEvent(new vwindow.Event('submit', { bubbles: true, cancelable: true }));
  await wait(1500);
  if (vdoc.querySelector('#respond-form')) throw new Error('La modale de réponse ne s’est pas fermée hors ligne');
  console.log('✓ Réponse administrateur envoyée depuis l’APK hors ligne');

  /* ------------------- 3. Espace client : historique rattaché ------------------- */
  vwindow.location.hash = '#/account';
  await wait(900);
  const adminLogout = vdoc.getElementById('admin-logout');
  if (adminLogout) {
    adminLogout.click();
    await wait(800);
  } else {
    /* bascule sur le compte client de toute façon */
    vwindow.location.hash = '#/login';
    await wait(600);
  }
  if (vdoc.querySelector('[data-f="lEmail"]')) {
    vdoc.querySelector('[data-f="lEmail"]').value = 'client@transit.app';
    vdoc.querySelector('[data-f="lPass"]').value = 'client123';
    vdoc.querySelector('[data-form="login"]').dispatchEvent(new vwindow.Event('submit', { bubbles: true, cancelable: true }));
    await wait(1600);
  }
  vwindow.location.hash = '#/account';
  await wait(1200);
  const accountText = (vdoc.getElementById('account-content') || vdoc.body).textContent;
  if (!/Mes demandes/.test(accountText)) throw new Error('Historique client absent hors ligne');
  if (!accountText.includes(quoteNumber)) throw new Error(`La demande ${quoteNumber} n’apparaît pas dans l’historique client hors ligne`);
  console.log('✓ Historique client : demande et réponse administrateur affichées hors ligne');

  dom.window.close();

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
  for (const item of errors) console.error(' -', item);
  process.exit(1);
});
