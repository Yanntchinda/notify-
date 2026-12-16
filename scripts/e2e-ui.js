'use strict';

/* Test UI complet jsdom : port le plus proche, distance, enlèvement, cotations, réponses admin. */
const { JSDOM, VirtualConsole } = require('jsdom');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:3000';
const errors = [];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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
      const json = (data) =>
        new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
      window.fetch = async (url, options = {}) => {
        const href = new URL(url, BASE).href;
        if (href.startsWith('https://nominatim.openstreetmap.org/search')) {
          const query = (new URL(href).searchParams.get('q') || '').toLowerCase();
          if (query.includes('douala')) {
            return json([
              {
                lat: '4.048', lon: '9.702', display_name: 'Douala, Littoral, Cameroun', name: 'Douala',
                address: { city: 'Douala', country: 'Cameroun', country_code: 'cm' },
              },
            ]);
          }
          return json([
            {
              lat: '50.6326', lon: '5.5797', display_name: 'Liège, Wallonie, Belgique', name: 'Liège',
              address: { city: 'Liège', country: 'Belgique', country_code: 'be' },
            },
          ]);
        }
        if (href.startsWith('https://router.project-osrm.org/route')) {
          return json({
            code: 'Ok',
            routes: [
              { distance: 102500, duration: 5100, geometry: { coordinates: [[5.5797, 50.6326], [4.4024, 51.2616]] } },
            ],
          });
        }
        const headers = { ...(options.headers || {}) };
        if (cookie) headers.cookie = cookie;
        const response = await fetch(href, { ...options, headers });
        const setCookie = typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [];
        if (setCookie.length) cookie = setCookie.map((item) => item.split(';')[0]).join('; ');
        return response;
      };
    },
  });
  return dom;
}


/* Photo obligatoire : on injecte un PNG minimal (signature PNG) dans le fichier du formulaire. */
async function attachPhoto(vwindow, vdoc, wait) {
  const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52]);
  const file = new vwindow.File([bytes], 'vehicule.png', { type: 'image/png' });
  const input = vdoc.getElementById('roro-photo-input');
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new vwindow.Event('change', { bubbles: true }));
  await wait(1600);
  const preview = vdoc.getElementById('roro-photo-preview');
  if (!preview || preview.hidden) throw new Error('La photo du véhicule n’a pas été prise en compte');
}

async function main() {
  /* ----------------------- Visiteur : Ro-Ro, port le plus proche ----------------------- */
  const visitorDom = await createDom();
  const vwindow = visitorDom.window;
  const vdoc = vwindow.document;
  await wait(1800);
  vdoc.getElementById('btn-visitor').click();
  await wait(500);
  vwindow.location.hash = '#/roro';
  await wait(900);

  /* L’onglet ne propose plus ni départ, ni port, ni trajet à choisir : seul le port le plus proche est retenu. */
  if (vdoc.querySelector('.trajet-card, #roro-departures, #roro-from-country, #roro-to-country')) {
    throw new Error('Un sélecteur de départ, de pays ou de port est encore présent dans l’onglet Ro-Ro');
  }
  for (const id of ['roro-brand', 'roro-model', 'roro-year']) {
    if (!vdoc.getElementById(id)) throw new Error(`Le champ ${id} est absent du formulaire Ro-Ro`);
  }
  if (vdoc.querySelectorAll('.roro-category').length !== 3) throw new Error('Les trois cartes de catégorie ne sont pas affichées');
  const destinationSel = vdoc.getElementById('roro-destination');
  if (!destinationSel) throw new Error('Le sélecteur de destination est absent');
  if (destinationSel.querySelectorAll('option').length !== 22) throw new Error('La destination et ses 21 choix ne sont pas affichés');
  const departureSelEl = vdoc.getElementById('roro-departure-port');
  if (!departureSelEl || departureSelEl.querySelectorAll('option').length !== 2) throw new Error('Le port de départ et ses 2 choix (Anvers, Hambourg) ne sont pas proposés');
  console.log('✓ Onglet Ro-Ro sans choix de départ, de port ni de destination');

  const address = vdoc.getElementById('roro-address');
  address.value = 'Liège, Belgique';
  address.dispatchEvent(new vwindow.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await wait(1400);
  const noKm = (text, where) => {
    if (/\d\s?km\b/i.test(text)) throw new Error(`Kilométrage encore affiché ${where} : ${text}`);
  };
  const distancePanel = vdoc.getElementById('roro-distance').textContent.replace(/\s+/g, ' ').trim();
  if (/€|\d/.test(distancePanel)) throw new Error(`Le montant de l’enlèvement ne doit plus apparaître près de la localisation : ${distancePanel}`);
  if (vdoc.getElementById('roro-strip')) throw new Error('Les pastilles « Localisation du véhicule / Port d’Anvers » ne doivent plus apparaître');
  if (vdoc.getElementById('roro-quote-port')) throw new Error('La ligne « Port de départ » ne doit plus apparaître dans le devis');
  if (vdoc.getElementById('roro-quote-destination')) throw new Error('La ligne « Destination » ne doit plus apparaître dans le devis');
  console.log('✓ Ni pastille, ni destination, ni port affichés : seuls les prix et la catégorie restent');

  if (vdoc.querySelectorAll('.port-chip, [data-port]').length) throw new Error('Le client peut encore choisir son port de départ');
  if (vdoc.getElementById('roro-ports')) throw new Error('Le sélecteur de port est encore dans la page');
  console.log('✓ Aucun choix de port proposé : le port le plus proche est retenu seul (calcul interne)');

  if (vdoc.getElementById('roro-estimate')) throw new Error('Le conteneur de détail de l’estimation est encore présent');
  console.log('✓ Plus aucun détail d’estimation affiché : le bloc a été supprimé de la page');

  const quotePrice = vdoc.getElementById('roro-quote-price');
  if (!/123/.test(quotePrice.textContent)) throw new Error(`Avant destination, seul l’enlèvement est connu (123,00 €) : ${quotePrice.textContent}`);
  destinationSel.value = 'port_cotonou';
  destinationSel.dispatchEvent(new vwindow.Event('change', { bubbles: true }));
  await wait(150);
  if (!/958/.test(quotePrice.textContent)) throw new Error(`Enlèvement (123,00 €) + transit Cotonou/Car (835 € TTC) devraient donner 958,00 € TTC : ${quotePrice.textContent}`);
  const transportLine = vdoc.getElementById('roro-quote-transport');
  if (!/835/.test(transportLine.textContent)) throw new Error(`La ligne Transport Ro-Ro devrait afficher 835 € : ${transportLine.textContent}`);
  const pickupLine = vdoc.getElementById('roro-quote-pickup');
  if (!/123/.test(pickupLine.textContent)) throw new Error(`La ligne Enlèvement devrait afficher 123,00 € : ${pickupLine.textContent}`);
  const smallVanBtn = Array.from(vdoc.querySelectorAll('.roro-category')).find((button) => button.dataset.category === 'van');
  smallVanBtn.click();
  await wait(150);
  if (!/1\s*068/.test(quotePrice.textContent)) throw new Error(`Cotonou/Small Van + enlèvement devraient afficher 1 068,00 € TTC : ${quotePrice.textContent}`);
  const carBtn = Array.from(vdoc.querySelectorAll('.roro-category')).find((button) => button.dataset.category === 'car');
  carBtn.click();
  await wait(150);
  if (!/958/.test(quotePrice.textContent)) throw new Error(`Le retour à Car devrait réafficher 958,00 € TTC : ${quotePrice.textContent}`);
  console.log('✓ Un seul prix : enlèvement (123,00 €) + transit (835 € / 945 € Car–Small Van, Cotonou, départ Anvers)');

  /* Détection automatique : 4,9 × 1,8 × 1,6 m → Car */
  const setDim = (id, value) => {
    const el = vdoc.getElementById(id);
    el.value = value;
    el.dispatchEvent(new vwindow.Event('input', { bubbles: true }));
  };
  setDim('roro-length', '4.9');
  setDim('roro-width', '1.8');
  setDim('roro-height', '1.6');
  await wait(150);
  const detection = vdoc.getElementById('roro-detection');
  if (!detection.classList.contains('is-success') || !/Car/.test(detection.textContent)) {
    throw new Error(`La détection devrait annoncer une Car : ${detection.textContent}`);
  }
  console.log('✓ Détection automatique des dimensions : Car (4,9 × 1,8 × 1,6 m)');

  // Le client qui amène son véhicule au terminal ne doit plus rien saisir du tout.
  const pickupBlock = vdoc.getElementById('roro-pickup');
  const dropoff = vdoc.querySelector('input[name="roro-mode"][value="dropoff"]');
  dropoff.checked = true;
  dropoff.dispatchEvent(new vwindow.Event('change', { bubbles: true }));
  await wait(400);
  if (!pickupBlock.hidden) throw new Error('Le bloc localisation devrait être masqué en dépôt direct');
  if (vdoc.querySelector('.estimate-idle, .estimate-card, .estimate-wrap')) throw new Error('Une estimation est encore affichée en dépôt direct');
  if (vdoc.getElementById('roro-dropoff-help').hidden) throw new Error('Le message d’aide du dépôt direct est absent');
  const pickup = vdoc.querySelector('input[name="roro-mode"][value="pickup"]');
  pickup.checked = true;
  pickup.dispatchEvent(new vwindow.Event('change', { bubbles: true }));
  await wait(400);
  if (pickupBlock.hidden) throw new Error('Le bloc localisation devrait réapparaître pour l’enlèvement');
  if (vdoc.querySelector('.estimate-idle, .estimate-card, .estimate-wrap')) throw new Error('Le détail de l’estimation est revenu au retour en mode enlèvement');
  console.log('✓ La localisation et l’estimation n’existent que pour l’enlèvement');

  vdoc.getElementById('roro-brand').value = 'Toyota';
  vdoc.getElementById('roro-model').value = 'Land Cruiser';
  vdoc.getElementById('roro-year').value = '2020';
  vdoc.getElementById('roro-name').value = 'Utilisateur UI';
  vdoc.getElementById('roro-phone').value = '+237699000111';
  vdoc.getElementById('roro-email').value = 'ui.test@example.cm';
  await attachPhoto(vwindow, vdoc, wait);
  vdoc.getElementById('roro-form').dispatchEvent(new vwindow.Event('submit', { bubbles: true, cancelable: true }));
  await wait(2500);
  if (!vdoc.querySelector('.confirm-card')) throw new Error('Confirmation Ro-Ro absente');
  const confirmText = vdoc.querySelector('.confirm-card').textContent.replace(/\s+/g, ' ');
  noKm(confirmText, 'sur la page de confirmation');
  if (!/Enlèvement estimé : 123/.test(confirmText)) throw new Error('Estimation d’enlèvement absente de la confirmation');
  if (!/Port d'Anvers/.test(confirmText)) throw new Error('Port de départ absent de la confirmation');
  if (!/Destination : Cotonou \(Bénin\)/.test(confirmText)) throw new Error('Destination absente de la confirmation');
  if (!/Devis estimé : 835/.test(confirmText)) throw new Error('Devis estimé absent de la confirmation');
  if (!/Devis estimé total \(ro-ro \+ enlèvement\) : 958/.test(confirmText)) throw new Error(`Total ro-ro + enlèvement absent de la confirmation : ${confirmText}`);
  if (/Votre trajet|Destination du véhicule|Port de Douala/.test(confirmText)) throw new Error('Un sélecteur de trajet est encore demandé au client');
  console.log('✓ Demande Ro-Ro confirmée avec le montant de l’enlèvement seul :', vdoc.querySelector('.quote-ref strong').textContent.trim());

  /* --------- Accueil : ports d’Afrique, sans dates ni badges --------- */
  vwindow.location.hash = '#/home';
  await wait(700);
  const homeHtml = vdoc.getElementById('app') ? vdoc.getElementById('app').innerHTML : vdoc.body.innerHTML;
  if (!/Enlèvement &amp; transit vers nos ports d’Afrique|Enlèvement & transit vers nos ports d’Afrique/.test(homeHtml)) throw new Error('Section ports d’Afrique absente de l’accueil');
  for (const port of ['Douala', 'Lomé', 'Cotonou', 'Conakry', 'Dakar', 'Lagos', 'Pointe-Noire']) {
    if (!homeHtml.includes(port)) throw new Error(`Port d’Afrique absent de l’accueil : ${port}`);
  }
  if (/Dédouanement|Transport 4x4|Assurance cargo|Groupage/.test(homeHtml)) throw new Error('Un autre service est encore affiché sur l’accueil');
  if (/Tous les services|Un accompagnement complet/.test(homeHtml)) throw new Error('Lien « Tous les services » encore visible sur l’accueil');
  if (/<strong>\s*Disponible\s*<|<strong>\s*Complet\s*<|badge-dispo|badge-full/.test(homeHtml)) throw new Error('Un badge Disponible/Complet est encore visible sur l’accueil');
  if (/Date de départ|dépôt avant/.test(homeHtml)) throw new Error('Une date de départ est encore affichée sur l’accueil');
  if (!/Réserver/.test(homeHtml)) throw new Error('Le bouton Réserver a disparu de l’accueil');
  if (!/Qui sommes-nous/.test(homeHtml) || !/de l’Europe vers l’Afrique/.test(homeHtml) || !/company-frame/.test(homeHtml)) throw new Error('Cadre de présentation de l’entreprise absent de l’accueil');
  if (/Prochaines traversées/.test(homeHtml)) throw new Error('L’ancienne section « Prochaines traversées » est encore visible');
  if (!/Véhicules acceptés/.test(homeHtml) || !/Engins roulants/.test(homeHtml)) throw new Error('Section « Véhicules acceptés » absente de l’accueil');
  if (/Comment ça marche/.test(homeHtml)) throw new Error('L’ancienne section « Comment ça marche » est encore visible');
  if (!/Questions fréquentes/.test(homeHtml)) throw new Error('FAQ absente de l’accueil');
  if (/Suivez le chemin|Escale \d|Le port le plus proche, automatiquement/.test(homeHtml)) throw new Error('Une ancienne section est encore visible sur l’accueil');
  if (!/Nos partenaires/.test(homeHtml)) throw new Error('Section « Nos partenaires » absente de l’accueil');
  for (const logo of ['africa-express-line.jpg', 'sallaum-lines.webp', 'grimaldi-lines.png']) {
    if (!homeHtml.includes(logo)) throw new Error(`Logo partenaire absent de l’accueil : ${logo}`);
  }
  console.log('✓ Accueil : ports d’Afrique, partenaires, sans dates ni badges, réservation conservée');

  /* --------- Dépôt direct : références seules, ni ville ni distance --------- */
  vwindow.location.hash = '#/home';
  await wait(600);
  vwindow.location.hash = '#/roro';
  await wait(900);
  vdoc.querySelector('input[name="roro-mode"][value="dropoff"]').checked = true;
  vdoc.querySelector('input[name="roro-mode"][value="dropoff"]').dispatchEvent(new vwindow.Event('change', { bubbles: true }));
  await wait(400);
  if (!vdoc.getElementById('roro-pickup').hidden) throw new Error('Le formulaire de dépôt direct est incomplet');
  vdoc.getElementById('roro-brand').value = 'Mercedes';
  vdoc.getElementById('roro-model').value = 'Sprinter';
  const dropoffDestination = vdoc.getElementById('roro-destination');
  dropoffDestination.value = 'port_douala';
  dropoffDestination.dispatchEvent(new vwindow.Event('change', { bubbles: true }));
  vdoc.getElementById('roro-name').value = 'Dépôt Direct UI';
  vdoc.getElementById('roro-phone').value = '+32460000099';
  await attachPhoto(vwindow, vdoc, wait);
  vdoc.getElementById('roro-form').dispatchEvent(new vwindow.Event('submit', { bubbles: true, cancelable: true }));
  await wait(2200);
  const dropoffConfirm = vdoc.querySelector('.confirm-card');
  if (!dropoffConfirm) throw new Error('Confirmation absente pour la demande en dépôt direct');
  const dropoffText = dropoffConfirm.textContent.replace(/\s+/g, ' ');
  if (!/vous déposez le véhicule au terminal/.test(dropoffText)) throw new Error(`Récapitulatif de dépôt inattendu : ${dropoffText}`);
  if (/Enlèvement|Distance/.test(dropoffText)) throw new Error('Une distance ou un frais apparaît en dépôt direct');
  if (!/Port de dépôt choisi : Port d’Anvers/.test(dropoffText) && !/Port de dépôt choisi : Port d'Anvers/.test(dropoffText)) throw new Error('Le port de dépôt choisi n’apparaît pas dans le récapitulatif');
  if (!/Destination : Douala \(Cameroun\)/.test(dropoffText)) throw new Error('Destination absente du récapitulatif de dépôt direct');
  if (!/Devis estimé : 775/.test(dropoffText)) throw new Error('Devis estimé Douala/Car (départ Anvers) absent du récapitulatif de dépôt direct');
  if (/Devis estimé total/.test(dropoffText)) throw new Error('Le total ro-ro + enlèvement ne devrait pas apparaître en dépôt direct');
  console.log('✓ Dépôt direct : cotation sur les seules références —', vdoc.querySelector('.quote-ref strong').textContent.trim());
  vwindow.close();

  /* ---------------------------------- Contact --------------------------------- */
  const contactDom = await createDom();
  const cwindow = contactDom.window;
  const cdoc = cwindow.document;
  await wait(1800);
  cdoc.getElementById('btn-visitor').click();
  await wait(500);
  cwindow.location.hash = '#/contact';
  await wait(900);
  if (!cdoc.getElementById('contact-form')) throw new Error('Page Contact absente');
  const contactSubmit = cdoc.getElementById('contact-submit');
  if (!contactSubmit.disabled) throw new Error('Le bouton d’envoi devrait être désactivé à vide');
  const trackingChip = Array.from(cdoc.querySelectorAll('.subject-chip')).find((chip) => /Suivi de véhicule/.test(chip.textContent));
  if (!trackingChip) throw new Error('Sujet « Suivi de véhicule » absent');
  trackingChip.click();
  await wait(100);
  if (!trackingChip.classList.contains('is-selected')) throw new Error('Le sujet n’est pas sélectionné');
  cdoc.getElementById('contact-name').value = 'Test Contact UI';
  cdoc.getElementById('contact-reply').value = 'contact-ui@example.cm';
  cdoc.getElementById('contact-message').value = 'Bonjour, je souhaite suivre un véhicule déjà embarqué.';
  ['contact-name', 'contact-reply', 'contact-message'].forEach((id) =>
    cdoc.getElementById(id).dispatchEvent(new cwindow.Event('input', { bubbles: true }))
  );
  await wait(150);
  if (contactSubmit.disabled) throw new Error('Le bouton d’envoi devrait être actif une fois le formulaire rempli');
  cdoc.getElementById('contact-form').dispatchEvent(new cwindow.Event('submit', { bubbles: true, cancelable: true }));
  await wait(1500);
  const overlay = cdoc.getElementById('contact-success');
  if (!overlay.classList.contains('is-visible')) throw new Error('Overlay « Message envoyé ! » absent');
  console.log('✓ Page Contact : message envoyé, overlay affiché');
  cdoc.getElementById('contact-success-close').click();
  await wait(300);
  if (overlay.classList.contains('is-visible')) throw new Error('Overlay non refermé');
  if (!contactSubmit.disabled) throw new Error('Formulaire non réinitialisé après fermeture');
  cwindow.close();

  /* ------------------------------- Admin : réponse ------------------------------- */
  const adminDom = await createDom();
  const awindow = adminDom.window;
  const adoc = awindow.document;
  await wait(1800);
  adoc.querySelector('[data-demo="admin"]').click();
  await wait(1600);
  awindow.location.hash = '#/admin/quotes';
  await wait(1000);
  const firstQuote = adoc.querySelector('[data-quote-id]');
  if (!firstQuote) throw new Error('Aucune cotation dans la liste admin');
  firstQuote.click();
  await wait(500);
  if (!adoc.querySelector('#respond-form')) throw new Error('Formulaire de réponse absent');
  adoc.querySelector('#rsp-price').value = '3 100 000 FCFA';
  adoc.querySelector('#rsp-message').value = 'Réponse de test UI.';
  adoc.querySelector('#respond-form').dispatchEvent(new awindow.Event('submit', { bubbles: true, cancelable: true }));
  await wait(1500);
  if (adoc.querySelector('#respond-form')) throw new Error('La modale de réponse ne s’est pas fermée');
  console.log('✓ Réponse administrateur envoyée depuis la modale');

  /* ------------------------------ Admin : nouveau départ ------------------------------ */
  awindow.location.hash = '#/admin/departures';
  await wait(900);
  adoc.getElementById('add-departure').click();
  await wait(400);
  adoc.getElementById('dep-ship').value = 'MV UI Test';
  adoc.getElementById('dep-from').value = 'port_antwerp';
  adoc.getElementById('dep-to').value = 'port_douala';
  adoc.getElementById('dep-status').value = 'open';
  adoc.querySelector('[data-save]').click();
  await wait(1400);
  if (!/MV UI Test/.test(adoc.getElementById('admin-content').textContent)) throw new Error('Départ créé non visible');
  console.log('✓ Départ créé depuis l’administration');

  /* ------------------------------- Compte client ------------------------------- */
  const accountDom = await createDom();
  const accwindow = accountDom.window;
  const accdoc = accwindow.document;
  await wait(1800);
  accdoc.querySelector('[data-demo="client"]').click();
  await wait(1600);
  accwindow.location.hash = '#/account';
  await wait(1200);
  if (!/Mes demandes/.test(accdoc.getElementById('account-content').textContent)) throw new Error('Historique client absent');
  console.log('✓ Espace client et historique affichés');
  accwindow.location.hash = '#/account';
  accdoc.querySelector('[data-account-tab="references"]').click();
  await wait(1200);
  if (!/Mes véhicules/.test(accdoc.getElementById('account-content').textContent)) throw new Error('Références client absentes');
  console.log('✓ Références client affichées');
  accwindow.close();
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
  for (const item of errors) console.error(' -', item);
  process.exit(1);
});
