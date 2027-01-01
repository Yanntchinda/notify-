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
      try { window.localStorage.setItem('transit_lang', 'fr'); window.localStorage.setItem('travex_lang', 'fr'); } catch (_) { /* noop */ }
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
  /* ----------------------- Visiteur : Expédition, port le plus proche ----------------------- */
  const visitorDom = await createDom();
  const vwindow = visitorDom.window;
  const vdoc = vwindow.document;
  await wait(1800);
  if (vdoc.querySelector('.login-v2-welcome') || !vdoc.querySelector('.tvx-header .travex-logo'))
    throw new Error('Le bloc de bienvenue doit être supprimé et le logo de l’en-tête conservé');
  console.log('✓ Bloc de bienvenue supprimé, logo de l’en-tête conservé');
  for (const [selector, text] of [
    ['#btn-visitor', 'Devis gratuit instantané sans inscription'],
    ['#btn-signup', 'Créer un compte'],
    ['#btn-login', 'Accéder à mon espace client'],
  ]) {
    const button = vdoc.querySelector(selector);
    if (!button || button.textContent.trim().replace(/\s+/g, ' ').replace(/\s*›$/, '') !== text)
      throw new Error(`Libellé incorrect pour ${selector}: ${button?.textContent}`);
  }
  console.log('✓ Libellés des trois boutons de connexion en français');
  const loginContacts = vdoc.querySelector('.login-contact-links');
  const contactLinks = [...(loginContacts?.querySelectorAll('a') || [])];
  const expectedContacts = [
    ['Office: +49 7843 4509801', 'tel:+4978434509801'],
    ['Mobile: +49 176 50618495', 'tel:+4917650618495'],
    ['info@travex-global-forwarding.com', 'mailto:info@travex-global-forwarding.com'],
    ['www.travex-global-forwarding.com', 'http://www.travex-global-forwarding.com'],
  ];
  if (contactLinks.length !== expectedContacts.length || expectedContacts.some(([text, href], i) => contactLinks[i].textContent.trim() !== text || contactLinks[i].getAttribute('href') !== href)) throw new Error('Coordonnées incorrectes ou mal placées sur la connexion');
  if (vdoc.getElementById('btn-admin-access')) throw new Error('Le bouton public Administration doit être absent');
  console.log('✓ Coordonnées de connexion et absence de bouton public Administration');

  vdoc.querySelector('[data-act="guest"]').click();
  await wait(1400);
  if (vwindow.location.hash !== '#/roro' || !vdoc.getElementById('roro-brand') || vwindow.sessionStorage.getItem('transit_visitor') !== '1')
    throw new Error('Le bouton de cotation doit ouvrir directement l’expédition en mode visiteur');
  console.log('✓ Bouton de cotation : accès direct à l’expédition en visiteur');

  /* L’onglet ne propose plus ni départ, ni port, ni trajet à choisir : seul le port le plus proche est retenu. */
  if (vdoc.querySelector('.trajet-card, #roro-departures, #roro-from-country, #roro-to-country')) {
    throw new Error('Un sélecteur de départ, de pays ou de port est encore présent dans l’onglet Expédition');
  }
  for (const id of ['roro-brand', 'roro-model', 'roro-year']) {
    if (!vdoc.getElementById(id)) throw new Error(`Le champ ${id} est absent du formulaire Expédition`);
  }
  if (vdoc.querySelectorAll('.roro-category').length !== 4) throw new Error('Les quatre cartes de catégorie ne sont pas affichées');
  const vehicleSection = vdoc.querySelector('[aria-labelledby="roro-step-vehicle"]');
  const fields = [...vehicleSection.querySelectorAll('#roro-vin, #roro-categories, #roro-brand, #roro-model, #roro-year, #roro-photo-input')].map((el) => el.id);
  if (fields.join('|') !== 'roro-vin|roro-categories|roro-brand|roro-model|roro-year|roro-photo-input') throw new Error('Ordre incorrect des champs véhicule');
  if (vdoc.getElementById('roro-vin').required || vdoc.getElementById('roro-photo-input').required ||
      ['roro-brand', 'roro-model', 'roro-year'].some((id) => !vdoc.getElementById(id).required) ||
      vdoc.getElementById('roro-categories').getAttribute('aria-required') !== 'true') throw new Error('Champs obligatoires / facultatifs incorrects');
  if (vdoc.getElementById('roro-vehicle-section').hidden || !vdoc.getElementById('roro-route-section').hidden || !vdoc.getElementById('roro-vehicle-next').disabled) throw new Error('Étape 1 : seul le véhicule doit être visible et requis');
  console.log('✓ Ordre des champs véhicule et indications obligatoire / facultatif');
  if (vdoc.querySelector('#roro-length, #roro-width, #roro-height, #roro-detection') || vdoc.querySelector('.roro-category.is-active')) throw new Error('Les dimensions doivent être absentes et la catégorie choisie manuellement');
  if ([...vdoc.querySelectorAll('.roro-category-name')].map((e) => e.textContent.trim()).join('|') !== 'Berlin|Cedent|Small Van|Big Van') throw new Error('Les quatre catégories de la grille sont attendues');
  const destinationSel = vdoc.getElementById('roro-destination');
  if (!destinationSel) throw new Error('Le sélecteur de destination est absent');
  if (destinationSel.querySelectorAll('option').length !== 22) throw new Error('La destination et ses 21 choix ne sont pas affichés');
  const departureBlock = vdoc.getElementById('roro-departure-block');
  if (!departureBlock || !departureBlock.hidden) throw new Error('Le bloc « Port de départ » doit être masqué en mode enlèvement');
  console.log('✓ Aucun port de départ affiché en mode enlèvement (retenu automatiquement)');

  /* La saisie assistée propose des villes au fur et à mesure : « Liège » apparaît en tapant. */
  const address = vdoc.getElementById('roro-address');
  address.value = '';
  'Liège'.split('').forEach((ch) => {
    address.value += ch;
    address.dispatchEvent(new vwindow.Event('input', { bubbles: true }));
  });
  await wait(700);
  const suggestions = Array.from(vdoc.querySelectorAll('.city-suggest-item'));
  if (!suggestions.length) throw new Error('Aucune proposition de ville affichée pendant la saisie');
  const liegeOption = suggestions.find((el) => /Li[eè]ge/i.test(el.textContent));
  if (!liegeOption) throw new Error(`« Liège » absent des propositions : ${suggestions.map((el) => el.textContent).join(' | ')}`);
  liegeOption.dispatchEvent(new vwindow.MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  await wait(400);
  if (!/Li[eè]ge/.test(address.value)) throw new Error(`La ville n’a pas été renseignée après sélection : ${address.value}`);
  if (vdoc.querySelector('.city-suggest')) throw new Error('La liste de propositions ne s’est pas refermée après sélection');
  console.log('✓ Saisie assistée : « Liège » suggéré au fur et à mesure et sélectionnable');
  address.value = 'Liège, Belgique';
  address.dispatchEvent(new vwindow.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await wait(1400);
  const noKm = (text, where) => {
    if (/\d\s?km\b/i.test(text)) throw new Error(`Kilométrage encore affiché ${where} : ${text}`);
  };
  if (vdoc.getElementById('roro-distance')) throw new Error('La bande d’information sous la recherche de ville est encore présente');
  if (vdoc.getElementById('roro-strip')) throw new Error('Les pastilles « Localisation du véhicule / Port d’Anvers » ne doivent plus apparaître');
  if (vdoc.getElementById('roro-quote-port')) throw new Error('La ligne « Port de départ » ne doit plus apparaître dans la cotation');
  if (vdoc.getElementById('roro-quote-destination')) throw new Error('La ligne « Destination » ne doit plus apparaître dans la cotation');
  console.log('✓ Aucune bande sous la ville : ni calcul, ni port, ni pastille — seuls les prix et la catégorie restent');

  if (vdoc.querySelectorAll('.port-chip, [data-port]').length) throw new Error('Le client peut encore choisir son port de départ');
  if (vdoc.getElementById('roro-ports')) throw new Error('Le sélecteur de port est encore dans la page');
  console.log('✓ Aucun choix de port proposé : le port le plus proche est retenu seul (calcul interne)');

  if (vdoc.getElementById('roro-estimate')) throw new Error('Le conteneur de détail de l’estimation est encore présent');
  console.log('✓ Plus aucun détail d’estimation affiché : le bloc a été supprimé de la page');

  const quotePrice = vdoc.getElementById('roro-quote-price');
  const quoteLabel = vdoc.getElementById('roro-quote-label');
  if (/\d/.test(quotePrice.textContent)) throw new Error(`Avant la destination, aucun prix ne doit apparaître : ${quotePrice.textContent}`);
  if (!/destination/i.test(quoteLabel.textContent)) throw new Error(`Avant la destination, le libellé devrait inviter à choisir la destination : ${quoteLabel.textContent}`);
  console.log('✓ Aucun prix avant le choix de la destination du véhicule');
  destinationSel.value = 'port_cotonou';
  destinationSel.dispatchEvent(new vwindow.Event('change', { bubbles: true }));
  await wait(150);
  if (/\d/.test(quotePrice.textContent) || !/catégorie/i.test(quoteLabel.textContent)) throw new Error('Le client doit choisir une catégorie avant le calcul du prix');
  for (const [category, total] of [['smallcar', /986,75/], ['largecar', /1\s*036,75/], ['smallvan', /1\s*061,75/], ['bigvan', /1\s*086,75/]]) {
    vdoc.querySelector(`[data-category=${category}]`).click();
    await wait(100);
    if (!total.test(quotePrice.textContent)) throw new Error(`Tarif ${category} incorrect : ${quotePrice.textContent}`);
  }
  if (!/frais annexes/i.test(vdoc.querySelector('.roro-quote-note').textContent)) throw new Error('Mention des frais annexes absente');
  vdoc.querySelector('[data-category=smallcar]').click();
  console.log('✓ Quatre tarifs maritimes et cumul de l’enlèvement vérifiés');

  console.log('✓ Catégorie choisie manuellement, sans saisie de dimensions');

  // Le client qui amène son véhicule au terminal ne doit plus rien saisir du tout.
  const pickupBlock = vdoc.getElementById('roro-pickup');
  const dropoff = vdoc.querySelector('input[name="roro-mode"][value="dropoff"]');
  dropoff.checked = true;
  dropoff.dispatchEvent(new vwindow.Event('change', { bubbles: true }));
  await wait(400);
  if (!pickupBlock.hidden) throw new Error('Le bloc localisation devrait être masqué en dépôt direct');
  if (vdoc.querySelector('.estimate-idle, .estimate-card, .estimate-wrap')) throw new Error('Une estimation est encore affichée en dépôt direct');
  if (vdoc.getElementById('roro-dropoff-help').hidden) throw new Error('Le message d’aide du dépôt direct est absent');
  if (vdoc.getElementById('roro-departure-block').hidden) throw new Error('Le sélecteur de port de départ doit être visible en dépôt direct');
  const pickup = vdoc.querySelector('input[name="roro-mode"][value="pickup"]');
  pickup.checked = true;
  pickup.dispatchEvent(new vwindow.Event('change', { bubbles: true }));
  await wait(400);
  if (pickupBlock.hidden) throw new Error('Le bloc localisation devrait réapparaître pour l’enlèvement');
  if (!vdoc.getElementById('roro-departure-block').hidden) throw new Error('Le bloc « Port de départ » doit être à nouveau masqué en mode enlèvement');
  if (vdoc.querySelector('.estimate-idle, .estimate-card, .estimate-wrap')) throw new Error('Le détail de l’estimation est revenu au retour en mode enlèvement');
  console.log('✓ La localisation et l’estimation n’existent que pour l’enlèvement');

  vdoc.getElementById('roro-vin').value = 'VINTEST1234567890';
  vdoc.getElementById('roro-brand').value = 'Toyota';
  vdoc.getElementById('roro-model').value = 'Land Cruiser';
  vdoc.getElementById('roro-year').value = '2020';
  for (const id of ['roro-brand', 'roro-model', 'roro-year']) vdoc.getElementById(id).dispatchEvent(new vwindow.Event('input', { bubbles: true }));
  if (vdoc.getElementById('roro-name')) throw new Error('Le bloc « Vos coordonnées » doit avoir disparu de l’étape 1');
  if (vdoc.querySelector('a[href="#/roro/coordonnees"]')) throw new Error('La page des coordonnées ne doit pas être liée depuis la navigation');
  const nextBtn = vdoc.getElementById('roro-next');
  if (nextBtn.disabled) throw new Error('La photo ne doit pas être obligatoire');
  for (const id of ['roro-brand', 'roro-model', 'roro-year']) {
    const el = vdoc.getElementById(id), value = el.value;
    el.value = ''; el.dispatchEvent(new vwindow.Event('input', { bubbles: true }));
    if (!nextBtn.disabled) throw new Error(`${id} doit être obligatoire`);
    el.value = value; el.dispatchEvent(new vwindow.Event('input', { bubbles: true }));
  }
  const originalFetch = vwindow.fetch;
  vwindow.fetch = async (...args) => { if (String(args[0]).includes('/api/public/vehicle-photo')) await wait(500); return originalFetch(...args); };
  const photoUpload = attachPhoto(vwindow, vdoc, wait);
  await wait(100);
  if (!nextBtn.disabled) throw new Error('Le formulaire doit attendre l’envoi de la photo');
  await photoUpload;
  vwindow.fetch = originalFetch;
  console.log('✓ Photo facultative, champs requis et attente de l’envoi vérifiés');
  if (!nextBtn) throw new Error('Le bouton « Votre expédition » est absent de l’étape 1');
  if (nextBtn.disabled) throw new Error('Le bouton « Votre expédition » devrait être actif');
  const vehicleNext = vdoc.getElementById('roro-vehicle-next');
  if (vehicleNext.disabled) throw new Error('Le véhicule complet doit permettre de passer à l’étape 2');
  vehicleNext.click();
  if (!vdoc.getElementById('roro-vehicle-section').hidden || vdoc.getElementById('roro-route-section').hidden || !/2 sur 3/.test(vdoc.getElementById('roro-progress').textContent)) throw new Error('Étape 2 non affichée');
  vdoc.getElementById('roro-back-vehicle').click();
  if (vdoc.getElementById('roro-vehicle-section').hidden || vdoc.getElementById('roro-brand').value !== 'Toyota') throw new Error('Retour véhicule : valeurs perdues');
  vehicleNext.click();
  if (!/Continuer vers les coordonnées/.test(nextBtn.textContent)) throw new Error('Libellé de l’étape 2 incorrect');
  nextBtn.click();
  await wait(800);
  if (!vdoc.getElementById('roro-contact-form')) throw new Error('La page cachée des coordonnées devrait s’afficher');
  if (!/Envoyer ma demande/.test(vdoc.getElementById('roro-submit').textContent) || !/Étape 3 sur 3/.test(vdoc.body.textContent) || !/986,75/.test(vdoc.getElementById('roro-recap').parentElement.textContent)) throw new Error('Étape 3 ou estimation incorrecte');
  vdoc.getElementById('roro-name').value = 'Utilisateur UI';
  vdoc.getElementById('roro-phone').value = '+237699000111';
  vdoc.getElementById('roro-email').value = 'ui.test@example.cm';
  vdoc.getElementById('roro-sender-address').value = 'Rue des Forges 12, 4100 Seraing, Belgique';
  vdoc.getElementById('roro-recipient-name').value = 'Awa Ngono';
  vdoc.getElementById('roro-recipient-phone').value = '+237699887766';
  vdoc.getElementById('roro-recipient-email').value = 'awa.ngono@example.cm';
  vdoc.getElementById('roro-recipient-address').value = 'Quartier Bonabéri, Douala, Cameroun';
  const hiddenSubmit = vdoc.getElementById('roro-submit');
  ['roro-name', 'roro-phone', 'roro-email', 'roro-sender-address', 'roro-recipient-name', 'roro-recipient-phone', 'roro-recipient-email', 'roro-recipient-address'].forEach((id) => {
    vdoc.getElementById(id).dispatchEvent(new vwindow.Event('input', { bubbles: true }));
  });
  await wait(150);
  if (hiddenSubmit.disabled) throw new Error('Le bouton « Envoyer ma demande » devrait être actif avec tous les champs remplis');
  vdoc.querySelector('a[href="#/roro?edit=1"]').click();
  await wait(900);
  if (vdoc.getElementById('roro-brand').value !== 'Toyota' || vdoc.getElementById('roro-vin').value !== 'VINTEST1234567890' || vdoc.getElementById('roro-photo-preview').hidden) throw new Error('Retour : véhicule, VIN ou photo perdus');
  vdoc.getElementById('roro-vehicle-next').click();
  if (vdoc.getElementById('roro-destination').value !== 'port_cotonou') throw new Error('Retour : destination perdue');
  vdoc.getElementById('roro-next').click();
  await wait(900);
  if (vdoc.getElementById('roro-name').value !== 'Utilisateur UI' || vdoc.getElementById('roro-recipient-name').value !== 'Awa Ngono') throw new Error('Retour : coordonnées perdues');
  console.log('✓ Retour entre les trois étapes sans perte du véhicule, de la photo ni des coordonnées');
  vdoc.getElementById('roro-contact-form').dispatchEvent(new vwindow.Event('submit', { bubbles: true, cancelable: true }));
  await wait(2500);
  if (!vdoc.querySelector('.confirm-card')) throw new Error('Confirmation Expédition absente');
  const confirmText = vdoc.querySelector('.confirm-card').textContent.replace(/\s+/g, ' ');
  noKm(confirmText, 'sur la page de confirmation');
  if (!/VINTEST1234567890/.test(confirmText)) throw new Error('Le VIN saisi doit apparaître dans la confirmation');
  if (!/Enlèvement estimé : 201,75/.test(confirmText)) throw new Error('Estimation d’enlèvement absente de la confirmation');
  if (!/Adresse de l’expéditeur : Rue des Forges 12/.test(confirmText)) throw new Error('Adresse de l’expéditeur absente de la confirmation');
  if (!/Destinataire : Awa Ngono/.test(confirmText)) throw new Error('Destinataire absent de la confirmation');
  if (!/Contact du destinataire : \+237 ?6? ?99 ?88 ?77 ?66 · awa.ngono@example.cm/.test(confirmText)) throw new Error('Contact du destinataire absent de la confirmation');
  if (!/Adresse du destinataire : Quartier Bonabéri/.test(confirmText)) throw new Error('Adresse du destinataire absente de la confirmation');
  if (!/Port d'Anvers/.test(confirmText)) throw new Error('Port de départ absent de la confirmation');
  if (!/Destination : Cotonou \(Bénin\)/.test(confirmText)) throw new Error('Destination absente de la confirmation');
  if (!/Cotation estimée : 785/.test(confirmText)) throw new Error('Cotation estimée absente de la confirmation');
  if (!/Cotation estimée totale \(expédition \+ enlèvement\) : 986,75/.test(confirmText)) throw new Error(`Total expédition + enlèvement absent de la confirmation : ${confirmText}`);
  if (/Votre trajet|Destination du véhicule|Port de Douala/.test(confirmText)) throw new Error('Un sélecteur de trajet est encore demandé au client');
  console.log('✓ Demande Expédition confirmée avec le montant de l’enlèvement seul :', vdoc.querySelector('.quote-ref strong').textContent.trim());

  /* --------- Accueil : maquette « TRAVEX application » --------- */
  vwindow.location.hash = '#/home';
  await wait(700);
  const homeHtml = vdoc.getElementById('app') ? vdoc.getElementById('app').innerHTML : vdoc.body.innerHTML;
  if (!/nx-home/.test(homeHtml) || !/Cotation express/.test(homeHtml)) throw new Error('Nouvelle page d’accueil (maquette « Nouvelle interface mobile ») absente');
  if (!/xh-slider/.test(homeHtml) || !/xh-slide(?!-)|xh-slide active/.test(homeHtml)) throw new Error('Slider absent de l’accueil');
  if (!vdoc.querySelector('.nx-head + .xh-slider') || vdoc.querySelector('.nx-intro')) throw new Error('Le slider doit suivre directement l’en-tête, sans bandeau supplémentaire');
  if (!/Votre véhicule\. Notre service\./.test(homeHtml)) throw new Error('Textes du slider absents de l’accueil');
  const homeCtas = [...vdoc.querySelectorAll('.xh-slide-cta, .nx-go, .nx-cta-go')];
  if (homeCtas.length !== 6 || homeCtas.filter((el) => !el.closest('.xh-slide--container-offer')).some((el) => el.textContent.trim() !== 'Devis gratuit instantané sans inscription'))
    throw new Error('Les boutons de l’accueil doivent afficher « Devis gratuit instantané sans inscription »');
  if (homeCtas.filter((el) => el.tagName === 'A' && !el.closest('.xh-slide--container-offer')).some((el) => el.getAttribute('href') !== '#/roro'))
    throw new Error('Les liens de cotation doivent continuer à ouvrir l’expédition');
  console.log('✓ Boutons de l’accueil : Devis gratuit instantané sans inscription');
  if (!/Un transport simple et sécurisé/.test(homeHtml) || !/Trois étapes, sans complication/.test(homeHtml)) throw new Error('Sections « Nos services » / « Comment ça marche » absentes de l’accueil');
  if (!/Pourquoi Travex/.test(homeHtml) || !/Ce qui fait la différence/.test(homeHtml)) throw new Error('Section « Pourquoi Travex » absente de l’accueil');
  if (!/Des compagnies de confiance/.test(homeHtml)) throw new Error('Section « Des compagnies de confiance » absente de l’accueil');
  for (const name of ['Africa Express Line', 'Sallaum Lines', 'Grimaldi Lines', 'CMA CGM', 'MSC', 'Hapag-Lloyd']) {
    if (!homeHtml.includes(name)) throw new Error(`Compagnie absente de l’accueil : ${name}`);
  }
  if (/À propos de Travex|xh-quick|xh-brand-panel/.test(homeHtml)) throw new Error('Une ancienne section est encore visible sur l’accueil');
  console.log('✓ Accueil : maquette « Nouvelle interface mobile » (slider, cotation express, chiffres, services, étapes, pourquoi, compagnies)');

  if (/groupage|sammelgut|sammelladung|\blcl\b/i.test(homeHtml)) throw new Error('Offre retirée encore présente sur l’accueil');
  const slides = [...vdoc.querySelectorAll('.xh-slide')];
  if (slides.length !== 4) throw new Error('Le slider doit contenir quatre images');
  const truckSlide = slides.find((slide) => slide.querySelector('img[src*="slide-camion.jpg"]'));
  if (!truckSlide || !truckSlide.textContent.includes('Votre véhicule. Notre service.') || !truckSlide.textContent.includes('Enlèvement chez le vendeur jusqu’au port de destination de votre choix.') || !truckSlide.textContent.includes('Devis gratuit instantané sans inscription') || truckSlide.querySelector('.xh-slide-cta')?.getAttribute('href') !== '#/roro') throw new Error('Texte ou lien de la diapositive véhicule incorrect');
  const partnersSlide = vdoc.querySelector('.xh-slide--partners');
  if (!partnersSlide || partnersSlide.querySelector('.xh-slide-title, .xh-slide-sub')) throw new Error('La bannière partenaires ne doit plus afficher de titre ni de sous-titre');
  if (!slides.some((slide) => slide.querySelector('img')?.getAttribute('src').includes('/img/slider/slide-ports.jpg') && /Plus de 30 ports de destination desservis/.test(slide.textContent))) throw new Error('Image ou texte des 30 ports absent du slider');
  const containerSlide = vdoc.querySelector('.xh-slide--container-offer');
  if (!containerSlide || !containerSlide.querySelector('img')?.getAttribute('src').includes('/img/slider/slide-conteneur-nouveau.jpg') || !/BESOIN D’UN CONTENEUR/.test(containerSlide.textContent) || !/Partout dans le monde/.test(containerSlide.textContent) || containerSlide.querySelector('.xh-slide-cta')?.getAttribute('href') !== '#/contact') throw new Error('Diapositive conteneur incorrecte');
  if (slides.some((slide) => /slide-references\.jpg|Votre véhicule, vos références, TRAVEX se charge de tout/.test(slide.innerHTML))) throw new Error('Ancienne diapositive des références encore visible');
  if (slides.some((slide) => !slide.classList.contains('xh-slide--container-offer') && /conteneur|container|fret[\s-]*a[eé]rien|air[\s-]*(freight|cargo)/i.test(slide.innerHTML)))
    throw new Error('Une référence au fret aérien ou aux conteneurs reste dans le slider');
  if (vdoc.querySelectorAll('.nx-services .nx-svc').length !== 1 || !/Expédition maritime/.test(vdoc.querySelector('.nx-services')?.textContent || '') || vdoc.querySelector('.nx-services a')?.getAttribute('href') !== '#/roro')
    throw new Error('Seule l’expédition RoRo doit rester dans les services de l’accueil');
  if (Array.from(vdoc.querySelectorAll('.nx-kicker')).some(el => el.textContent.trim() === 'Nos services') || !vdoc.querySelector('.nx-transport-title')) throw new Error('Titre de transport incorrect sur l’accueil');
  if (/20’, 40’, High Cube, Reefer, NOR|Fret aérien Douala|Enveloppes, petits colis et bagages accompagnés/.test(homeHtml))
    throw new Error('Les blocs conteneurs et fret aérien doivent être retirés de l’accueil');
  console.log('✓ Blocs conteneurs et fret aérien retirés de l’accueil');
  vwindow.location.hash = '#/groupage';
  await wait(700);
  if (vdoc.querySelector('[href="#/groupage"]') || !vdoc.querySelector('.nx-home')) throw new Error('L’ancienne page de groupage reste accessible');
  vwindow.location.hash = '#/service/svc_groupage';
  await wait(700);
  if (!/Service introuvable/.test(vdoc.body.textContent)) throw new Error('L’ancienne cotation reste accessible');
  console.log('✓ Groupage retiré du slider, de l’accueil et des anciens liens');

  /* --------- Dépôt direct : références seules, ni ville ni distance --------- */
  vwindow.location.hash = '#/home';
  await wait(600);
  vwindow.location.hash = '#/roro';
  await wait(900);
  vdoc.querySelector('input[name="roro-mode"][value="dropoff"]').checked = true;
  vdoc.querySelector('input[name="roro-mode"][value="dropoff"]').dispatchEvent(new vwindow.Event('change', { bubbles: true }));
  await wait(400);
  if (!vdoc.getElementById('roro-pickup').hidden) throw new Error('Le formulaire de dépôt direct est incomplet');
  vdoc.querySelector('[data-category=smallcar]').click();
  await wait(150);
  vdoc.getElementById('roro-brand').value = 'Mercedes';
  vdoc.getElementById('roro-model').value = 'Sprinter';
  vdoc.getElementById('roro-year').value = '2021';
  ['roro-brand', 'roro-model', 'roro-year'].forEach((id) => {
    vdoc.getElementById(id).dispatchEvent(new vwindow.Event('input', { bubbles: true }));
  });
  const dropoffDestination = vdoc.getElementById('roro-destination');
  dropoffDestination.value = 'port_douala';
  dropoffDestination.dispatchEvent(new vwindow.Event('change', { bubbles: true }));
  await attachPhoto(vwindow, vdoc, wait);
  const nextBtnDrop = vdoc.getElementById('roro-next');
  if (!nextBtnDrop) throw new Error('Le bouton « Votre expédition » est absent (dépôt direct)');
  vdoc.getElementById('roro-vehicle-next').click();
  nextBtnDrop.click();
  await wait(800);
  if (!vdoc.getElementById('roro-contact-form')) throw new Error('La page cachée des coordonnées devrait s’afficher (dépôt direct)');
  vdoc.getElementById('roro-name').value = 'Dépôt Direct UI';
  vdoc.getElementById('roro-phone').value = '+32460000099';
  vdoc.getElementById('roro-email').value = 'depot.direct@example.cm';
  vdoc.getElementById('roro-sender-address').value = 'Chaussée de Namur 55, 4000 Liège, Belgique';
  vdoc.getElementById('roro-recipient-name').value = 'Awa Ngono';
  vdoc.getElementById('roro-recipient-phone').value = '+237699887766';
  vdoc.getElementById('roro-recipient-email').value = 'awa.ngono@example.cm';
  vdoc.getElementById('roro-recipient-address').value = 'Quartier Bonabéri, Douala, Cameroun';
  ['roro-name', 'roro-phone', 'roro-email', 'roro-sender-address', 'roro-recipient-name', 'roro-recipient-phone', 'roro-recipient-email', 'roro-recipient-address'].forEach((id) => {
    vdoc.getElementById(id).dispatchEvent(new vwindow.Event('input', { bubbles: true }));
  });
  vdoc.getElementById('roro-contact-form').dispatchEvent(new vwindow.Event('submit', { bubbles: true, cancelable: true }));
  await wait(2200);
  const dropoffConfirm = vdoc.querySelector('.confirm-card');
  if (!dropoffConfirm) throw new Error('Confirmation absente pour la demande en dépôt direct');
  const dropoffText = dropoffConfirm.textContent.replace(/\s+/g, ' ');
  if (!/vous déposez le véhicule au terminal/.test(dropoffText)) throw new Error(`Récapitulatif de dépôt inattendu : ${dropoffText}`);
  if (/Enlèvement|Distance/.test(dropoffText)) throw new Error('Une distance ou un frais apparaît en dépôt direct');
  if (!/Port de dépôt choisi : Port d’Anvers/.test(dropoffText) && !/Port de dépôt choisi : Port d'Anvers/.test(dropoffText)) throw new Error('Le port de dépôt choisi n’apparaît pas dans le récapitulatif');
  if (!/Destination : Douala \(Cameroun\)/.test(dropoffText)) throw new Error('Destination absente du récapitulatif de dépôt direct');
  if (!/Cotation estimée : 725/.test(dropoffText)) throw new Error('Cotation estimée Douala/petite voiture (départ Anvers) absent du récapitulatif de dépôt direct');
  if (/Cotation estimée totale/.test(dropoffText)) throw new Error('Le total expédition + enlèvement ne devrait pas apparaître en dépôt direct');
  console.log('✓ Dépôt direct : cotation sur les seules références —', vdoc.querySelector('.quote-ref strong').textContent.trim());
  vwindow.close();

  /* ---------------------------------- Contact --------------------------------- */
  const contactDom = await createDom();
  const cwindow = contactDom.window;
  const cdoc = cwindow.document;
  await wait(1800);
  cdoc.querySelector('[data-act="guest"]').click();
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
  awindow.location.hash = '#/login?admin=1';
  await wait(900);
  adoc.querySelector('[data-f="lEmail"]').value = 'admin@transit.app';
  adoc.querySelector('[data-f="lPass"]').value = 'admin123';
  adoc.querySelector('[data-form="login"]').dispatchEvent(new awindow.Event('submit', { bubbles: true, cancelable: true }));
  await wait(1600);
  awindow.location.hash = '#/admin/quotes';
  await wait(1000);
  const firstQuote = adoc.querySelector('[data-quote-id]');
  if (!firstQuote) throw new Error('Aucune cotation dans la liste admin');
  firstQuote.click();
  await wait(500);
  if (!adoc.querySelector('#respond-form')) throw new Error('Formulaire de réponse absent');
  for (const decision of ['accepted', 'refused']) {
    const btn = adoc.querySelector(`button[name="decision"][value="${decision}"]`);
    if (!btn) throw new Error(`Bouton ${decision} absent`);
    btn.click();
    await wait(900);
    if (adoc.querySelector('#respond-form')) throw new Error(`La décision ${decision} n’a pas fermé la modale`);
    const row = adoc.querySelector('[data-quote-id]');
    if (!row.textContent.includes(decision === 'accepted' ? 'Acceptée' : 'Refusée')) throw new Error(`Statut ${decision} absent`);
    row.click();
    await wait(400);
  }
  console.log('✓ Décisions accepter et refuser accessibles dans la demande');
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
  accwindow.location.hash = '#/login?admin=1';
  await wait(900);
  accdoc.querySelector('[data-f="lEmail"]').value = 'client@transit.app';
  accdoc.querySelector('[data-f="lPass"]').value = 'client123';
  accdoc.querySelector('[data-form="login"]').dispatchEvent(new accwindow.Event('submit', { bubbles: true, cancelable: true }));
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
