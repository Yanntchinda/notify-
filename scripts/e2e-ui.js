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

  /* --- bloc « Prochains départs Ro-Ro » : slider filtré par pays --- */
  const trajet = vdoc.querySelector('.trajet-card');
  if (!trajet) throw new Error('Le bloc des prochains départs est absent de l’onglet Ro-Ro');
  const cards = () => Array.from(trajet.querySelectorAll('#roro-departures [data-departure]'));
  if (cards().length < 5) throw new Error(`Le slider de départs est vide : ${cards().length} carte(s)`);
  const fromSel = vdoc.getElementById('roro-from-country');
  const toSel = vdoc.getElementById('roro-to-country');
  const fromCountries = Array.from(fromSel.options).map((o) => o.value).join(',');
  const toCountries = Array.from(toSel.options).map((o) => o.value).join(',');
  if (fromCountries !== ',Allemagne,Belgique,France') throw new Error(`Pays de départ inattendus : ${fromCountries}`);
  if (toCountries.split(',').length !== 11) throw new Error(`Pays d’arrivée inattendus : ${toCountries}`);
  console.log(`✓ Slider des départs : ${cards().length} départs, ${fromSel.options.length - 1} pays de départ, ${toSel.options.length - 1} pays d’arrivée`);
  fromSel.value = 'Belgique';
  fromSel.dispatchEvent(new vwindow.Event('change', { bubbles: true }));
  toSel.value = 'Cameroun';
  toSel.dispatchEvent(new vwindow.Event('change', { bubbles: true }));
  await wait(600);
  if (!cards().length) throw new Error('Le filtre Belgique → Cameroun ne laisse aucun départ');
  if (!cards().every((c) => /Anvers/.test(c.textContent))) throw new Error('Le filtre de pays ne retient pas les bons départs');
  const chosen = cards()[0];
  const chosenShip = chosen.querySelector('h3').textContent.trim();
  chosen.click();
  await wait(900);
  if (trajet.querySelectorAll('#roro-departures .is-selected').length !== 1) throw new Error('Le départ cliqué n’est pas marqué comme retenu');
  if (!chosenShip || !vdoc.getElementById('roro-departure-note').textContent.includes(chosenShip)) {
    throw new Error('Le départ retenu n’est pas rappelé sous le slider');
  }
  console.log(`✓ Filtre des pays et sélection d’un départ (${chosenShip}) fonctionnels`);

  const address = vdoc.getElementById('roro-address');
  address.value = 'Liège, Belgique';
  address.dispatchEvent(new vwindow.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await wait(1400);
  const distancePanel = vdoc.getElementById('roro-distance').textContent.replace(/\s+/g, ' ').trim();
  if (!/102/.test(distancePanel)) throw new Error(`Distance non affichée : ${distancePanel}`);
  console.log('✓ Port de départ et distance calculés :', distancePanel.slice(0, 110));

  if (vdoc.querySelectorAll('.port-chip, [data-port]').length) throw new Error('Le client peut encore choisir son port de départ');
  if (vdoc.getElementById('roro-ports')) throw new Error('Le sélecteur de port est encore dans la page');
  if (!/Anvers/.test(distancePanel)) throw new Error('Le port le plus proche de Liège n’est pas retenu');
  console.log('✓ Aucun choix de port proposé : le port le plus proche est retenu seul');

  const estimate = vdoc.getElementById('roro-estimate').textContent.replace(/\s+/g, ' ');
  if (!/92,25/.test(estimate)) throw new Error(`Estimation d’enlèvement absente : ${estimate}`);
  console.log('✓ Estimation de l’enlèvement calculée :', estimate.trim().slice(0, 120));

  // Le client qui amène son véhicule au terminal ne doit plus rien saisir du tout.
  const pickupBlock = vdoc.getElementById('roro-pickup');
  const dropoff = vdoc.querySelector('input[name="roro-mode"][value="dropoff"]');
  dropoff.checked = true;
  dropoff.dispatchEvent(new vwindow.Event('change', { bubbles: true }));
  await wait(400);
  if (!pickupBlock.hidden) throw new Error('Le bloc localisation devrait être masqué en dépôt direct');
  if (vdoc.getElementById('roro-estimate').textContent.trim()) throw new Error('Une estimation est encore affichée en dépôt direct');
  if (vdoc.getElementById('roro-dropoff-help').hidden) throw new Error('Le message d’aide du dépôt direct est absent');
  const pickup = vdoc.querySelector('input[name="roro-mode"][value="pickup"]');
  pickup.checked = true;
  pickup.dispatchEvent(new vwindow.Event('change', { bubbles: true }));
  await wait(400);
  if (pickupBlock.hidden) throw new Error('Le bloc localisation devrait réapparaître pour l’enlèvement');
  const estimateBack = vdoc.getElementById('roro-estimate').textContent;
  if (!/92,25/.test(estimateBack)) throw new Error('Estimation non restaurée au retour en mode enlèvement');
  if (/choisi par vous|Choix automatique/i.test(estimateBack)) throw new Error('Le vocabulaire laisse encore croire que le client choisit le port');
  console.log('✓ La localisation et l’estimation n’existent que pour l’enlèvement');

  vdoc.getElementById('roro-brand').value = 'Toyota';
  vdoc.getElementById('roro-model').value = 'Land Cruiser';
  vdoc.getElementById('roro-vin').value = 'UITEST0000000001';
  vdoc.getElementById('roro-type').value = '4x4';
  vdoc.getElementById('roro-year').value = '2020';
  vdoc.getElementById('roro-name').value = 'Utilisateur UI';
  vdoc.getElementById('roro-phone').value = '+237699000111';
  vdoc.getElementById('roro-email').value = 'ui.test@example.cm';
  vdoc.getElementById('roro-form').dispatchEvent(new vwindow.Event('submit', { bubbles: true, cancelable: true }));
  await wait(2500);
  if (!vdoc.querySelector('.confirm-card')) throw new Error('Confirmation Ro-Ro absente');
  const confirmText = vdoc.querySelector('.confirm-card').textContent.replace(/\s+/g, ' ');
  if (!/102/.test(confirmText)) throw new Error('Distance absente de la confirmation');
  if (!/92,25/.test(confirmText)) throw new Error('Estimation d’enlèvement absente de la confirmation');
  if (!/Port d'Anvers/.test(confirmText)) throw new Error('Port de départ absent de la confirmation');
  if (/Votre trajet|Destination du véhicule|Port de Douala/.test(confirmText)) throw new Error('Un sélecteur de trajet est encore demandé au client');
  if (!confirmText.includes(`Départ retenu : ${chosenShip}`)) throw new Error('Le départ retenu manque dans le récapitulatif');
  console.log('✓ Demande Ro-Ro confirmée avec distance et enlèvement :', vdoc.querySelector('.quote-ref strong').textContent.trim());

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
  vdoc.getElementById('roro-type').value = 'Utilitaire';
  vdoc.getElementById('roro-name').value = 'Dépôt Direct UI';
  vdoc.getElementById('roro-phone').value = '+32460000099';
  vdoc.getElementById('roro-form').dispatchEvent(new vwindow.Event('submit', { bubbles: true, cancelable: true }));
  await wait(2200);
  const dropoffConfirm = vdoc.querySelector('.confirm-card');
  if (!dropoffConfirm) throw new Error('Confirmation absente pour la demande en dépôt direct');
  const dropoffText = dropoffConfirm.textContent.replace(/\s+/g, ' ');
  if (!/vous déposez le véhicule au terminal/.test(dropoffText)) throw new Error(`Récapitulatif de dépôt inattendu : ${dropoffText}`);
  if (/Enlèvement|Distance/.test(dropoffText)) throw new Error('Une distance ou un frais apparaît en dépôt direct');
  if (!/Port et départ : à vous confirmer/.test(dropoffText)) throw new Error('Le récapitulatif ne dit pas que le départ reste à confirmer');
  console.log('✓ Dépôt direct : cotation sur les seules références —', vdoc.querySelector('.quote-ref strong').textContent.trim());
  vwindow.close();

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
  adoc.getElementById('dep-date').value = '2027-04-01';
  adoc.getElementById('dep-deposit').value = '2027-03-27';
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
