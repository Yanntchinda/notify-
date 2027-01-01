'use strict';

/* Test d'intégration de l'API (à lancer serveur démarré). */
const fs = require('fs');
const path = require('path');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:3000';
const DB_PATH = path.join(__dirname, '..', 'data', 'db.json');
let passed = 0;
const failures = [];

function assert(condition, message) {
  if (condition) {
    passed += 1;
    console.log(`✓ ${message}`);
  } else {
    failures.push(message);
    console.log(`✗ ${message}`);
  }
}

function client() {
  let cookie = '';
  return {
    async request(method, url, body) {
      const headers = {};
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      if (cookie) headers.cookie = cookie;
      const response = await fetch(BASE + url, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const setCookie = typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [];
      if (setCookie.length) cookie = setCookie.map((item) => item.split(';')[0]).join('; ');
      let data = null;
      try {
        data = await response.json();
      } catch (err) {
        data = null;
      }
      return { status: response.status, data };
    },
    get(url) {
      return this.request('GET', url);
    },
    post(url, body) {
      return this.request('POST', url, body);
    },
    put(url, body) {
      return this.request('PUT', url, body);
    },
    patch(url, body) {
      return this.request('PATCH', url, body);
    },
    del(url) {
      return this.request('DELETE', url);
    },
  };
}

async function main() {
  const anonymous = client();

  /* Contenu public */
  const content = await anonymous.get('/api/content');
  assert(content.status === 200 && content.data.sliders.length === 2, 'Contenu public : 2 images de slider');
  assert(content.data.departures.length >= 5, 'Contenu public : prochains départs triés');
  assert(content.data.ports.length === 24, 'Contenu public : 24 ports');
  assert(content.data.containers.length === 3 && content.data.services.length === 3, 'Catalogue conteneurs et services');

  /* Cotations visiteur */
  const roro = await anonymous.post('/api/quotes', {
    type: 'roro',
    contact: {
      name: 'API Test Roro',
      phone: '+237600000002',
      email: 'api.roro@example.cm',
      city: 'Yaoundé',
      country: 'Cameroun',
      address: 'Route de Bafoussam 12, Yaoundé',
      recipientName: 'Awa Ngono',
      recipientPhone: '+237699887766',
      recipientEmail: 'awa.ngono@example.cm',
      recipientAddress: 'Quartier Bonabéri, Douala',
    },
    payload: {
      fromPortId: 'port_antwerp',
      vehicle: { brand: 'Toyota', model: 'Hilux', vin: 'API123', type: 'Pick-up', year: 2022 },
      pickup: {
        mode: 'pickup',
        city: 'Liège',
        country: 'Belgique',
        address: 'Liège, Belgique',
        portId: 'port_antwerp',
        portName: "Port d'Anvers",
        automatic: true,
        distanceKm: 247.4,
        distanceMode: 'road',
        pricingScheme: 'flat-100km-070-v1',
        amount: 303.18,
        currency: 'EUR',
      },
    },
    distance: {
      km: 247.4,
      durationMin: 265,
      mode: 'road',
      from: { lat: 3.848, lng: 11.502, name: 'Yaoundé' },
      to: { lat: 4.0443, lng: 9.7005, name: 'Port de Douala' },
    },
  });
  assert(roro.status === 201 && /^RR-\d{4}-\d{4}$/.test(roro.data.number), `Cotation Expédition créée (${roro.data.number})`);
  assert(roro.data.quote.distance && roro.data.quote.distance.km === 247.4, 'Distance enregistrée avec la demande');
  assert(roro.data.quote.payload.pickup.amount === 303.18 && roro.data.quote.payload.pickup.pricingScheme === 'flat-100km-070-v1', 'Estimation d’enlèvement enregistrée avec la demande');
  assert(roro.data.quote.contact.address === 'Route de Bafoussam 12, Yaoundé', 'Adresse expéditeur enregistrée avec la demande');
  assert(roro.data.quote.contact.recipientName === 'Awa Ngono', 'Nom du destinataire enregistré avec la demande');
  assert(roro.data.quote.contact.recipientPhone === '+237699887766', 'Contact du destinataire enregistré avec la demande');
  assert(roro.data.quote.contact.recipientEmail === 'awa.ngono@example.cm', 'E-mail du destinataire enregistré avec la demande');
  assert(roro.data.quote.contact.recipientAddress === 'Quartier Bonabéri, Douala', 'Adresse du destinataire enregistrée avec la demande');

  /* Un départ retenu depuis le slider de l’onglet Expédition voyage avec la demande. */
  const withDeparture = await anonymous.post('/api/quotes', {
    type: 'roro',
    contact: { name: 'API Test Depart', phone: '+32460000013', email: 'api.depart@example.be' },
    payload: {
      departureId: 'dep_atlantic',
      fromPortId: 'port_antwerp',
      toPortId: 'port_douala',
      vehicle: { brand: 'Nissan', model: 'Navara', vin: 'APIDEPART0001', type: 'Pick-up' },
      pickup: { mode: 'dropoff' },
    },
  });
  assert(
    withDeparture.status === 201 && withDeparture.data.quote.payload.ship === 'MV Atlantic Star',
    'Départ retenu enregistré avec le navire'
  );

  /* Le client qui amène lui-même son véhicule au terminal n’indique ni ville ni port. */
  const refsOnly = await anonymous.post('/api/quotes', {
    type: 'roro',
    contact: { name: 'API Test Depot', phone: '+32460000011', email: 'api.depot@example.be' },
    payload: {
      vehicle: { brand: 'Mercedes', model: 'Sprinter', vin: 'APIDEPOT0001', type: 'Utilitaire', year: 2021 },
      pickup: { mode: 'dropoff' },
    },
  });
  assert(refsOnly.status === 201 && /^RR-\d{4}-\d{4}$/.test(refsOnly.data.number), 'Cotation Expédition sans port ni distance acceptée');

  /* La cotation estimée de la grille Expédition voyage avec la demande. */
  const withRate = await anonymous.post('/api/quotes', {
    type: 'roro',
    contact: { name: 'API Test Tarif', phone: '+32460000018', email: 'api.tarif@example.be' },
    payload: {
      vehicle: { brand: 'Renault', model: 'Clio', year: 2023 },
      category: 'smallcar',
      quoteMode: 'estimate',
      roroPricingVersion: '2026-06-15',
      roroRate: 785,
      destinationName: 'Cotonou (Bénin)',
      toPortId: 'port_cotonou',
      pickup: { mode: 'dropoff' },
    },
  });
  assert(
    withRate.status === 201 && withRate.data.quote.payload.roroRate === 785 && withRate.data.quote.payload.category === 'smallcar' && withRate.data.quote.payload.destinationName === 'Cotonou (Bénin)',
    'Cotation estimée Expédition (785 € Cotonou) enregistrée avec la demande'
  );
  for (const [category, roroRate] of [['largecar', 835], ['smallvan', 860], ['bigvan', 885]]) {
    const result = await anonymous.post('/api/quotes', {
      type: 'roro', contact: { name: 'API Test Tarif', phone: '+32460000018' },
      payload: { vehicle: { brand: 'Renault', model: 'Test', year: 2023 }, category, quoteMode: 'estimate', roroRate, roroPricingVersion: '2026-06-15', fromPortId: 'port_antwerp', toPortId: 'port_cotonou', pickup: { mode: 'dropoff' } },
    });
    assert(result.status === 201 && result.data.quote.payload.category === category && result.data.quote.payload.roroRate === roroRate && result.data.quote.payload.quoteMode === 'estimate', `Catégorie ${category} et tarif ${roroRate} € enregistrés`);
  }
  const unknownPort = await anonymous.post('/api/quotes', {
    type: 'roro',
    contact: { name: 'API Test Port Inconnu', phone: '+32460000012' },
    payload: { fromPortId: 'port Atlantide', vehicle: { brand: 'Audi' } },
  });
  assert(unknownPort.status === 400, 'Un port inconnu est refusé');
  const roroId = roro.data.quote.id;
  const roroNumber = roro.data.number;

  const container = await anonymous.post('/api/quotes', {
    type: 'container',
    contact: { name: 'API Test Container', phone: '+237600000003', email: 'api.container@example.cm', city: 'Douala', country: 'Cameroun' },
    payload: { containerId: 'c40', quantity: 2, condition: 'neuf', delivery: { city: 'Douala', country: 'Cameroun' } },
    distance: { km: 12, durationMin: 30, mode: 'road', from: { lat: 4.05, lng: 9.7, name: 'Douala' }, to: { lat: 4.0443, lng: 9.7005, name: 'Port de Douala' } },
  });
  assert(container.status === 201 && container.data.quote.payload.containerName.includes('40'), 'Cotation conteneur créée');

  const service = await anonymous.post('/api/quotes', {
    type: 'service',
    contact: { name: 'API Test Service', phone: '+237600000004', email: 'api.service@example.cm', city: 'Douala', country: 'Cameroun' },
    payload: { serviceId: 'svc_dedouanement', details: 'Test API' },
    distance: null,
  });
  assert(service.status === 201 && /^SV-\d{4}-\d{4}$/.test(service.data.number), 'Cotation service créée');

  /* Validation */
  const invalid = await anonymous.post('/api/quotes', {
    type: 'roro',
    contact: { name: '', email: 'x' },
    payload: {},
  });
  assert(invalid.status === 400, 'Validation des demandes invalides');

  /* Inscription avec rattachement : une demande visiteur au même e-mail doit être rattachée */
  const suffix = String(Date.now()).slice(-6);
  const testEmail = `api.client+${suffix}@example.cm`;
  const visitorForAttach = await anonymous.post('/api/quotes', {
    type: 'roro',
    contact: { name: 'Futur Client', email: testEmail, city: 'Douala', country: 'Cameroun' },
    payload: {
      fromPortId: 'port_antwerp',
      vehicle: { brand: 'Peugeot', model: '3008', vin: 'ATTACH000000001', type: 'Voiture', year: 2021 },
      pickup: { mode: 'pickup', city: 'Anvers', country: 'Belgique' },
    },
    distance: null,
  });
  assert(visitorForAttach.status === 201, 'Demande visiteur créée pour le rattachement');
  const register = await anonymous.post('/api/auth/register', {
    name: 'API Client',
    email: testEmail,
    phone: `+2376${suffix}`,
    password: 'secret123',
  });
  assert(register.status === 201 && register.data.user.role === 'client', 'Inscription client');
  assert(register.data.attachedQuotes === 1, 'Rattachement de la demande visiteur au nouveau compte');
  assert(register.data.user.vehicles.length === 1 && register.data.user.vehicles[0].vin === 'ATTACH000000001', 'Référence véhicule récupérée depuis la demande rattachée');
  const myQuotes = await anonymous.get('/api/account/quotes');
  assert(myQuotes.status === 200 && Array.isArray(myQuotes.data.quotes), 'Historique client accessible');

  /* Mot de passe oublié + réinitialisation */
  const forgot = await anonymous.post('/api/auth/forgot', { identifier: testEmail });
  assert(forgot.status === 200 && forgot.data.ok, 'Demande de réinitialisation acceptée');
  const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  const createdUser = db.users.find((u) => u.email === testEmail);
  assert(createdUser && createdUser.resetToken, 'Jeton de réinitialisation généré');
  const reset = await anonymous.post('/api/auth/reset', { token: createdUser.resetToken, password: 'newpass123' });
  assert(reset.status === 200, 'Mot de passe réinitialisé');
  const relogin = await anonymous.post('/api/auth/login', { identifier: testEmail, password: 'newpass123' });
  assert(relogin.status === 200, 'Connexion avec le nouveau mot de passe');

  /* Accès refusés */
  const forbidden = await anonymous.get('/api/admin/stats');
  assert(forbidden.status === 403, 'Client non admin refusé sur l’administration');
  const otherQuote = await anonymous.get(`/api/quotes/${roroId}`);
  assert(otherQuote.status === 403, 'Accès à la demande d’un autre client refusé');

  /* Admin */
  const admin = client();
  const adminLogin = await admin.post('/api/auth/login', { identifier: 'admin@transit.app', password: 'admin123' });
  assert(adminLogin.status === 200 && adminLogin.data.user.role === 'admin', 'Connexion administrateur');
  const stats = await admin.get('/api/admin/stats');
  assert(stats.status === 200 && stats.data.stats.quotes.total >= 9, 'Statistiques administrateur');

  const filtered = await admin.get('/api/admin/quotes?type=roro&status=received');
  assert(filtered.status === 200 && filtered.data.quotes.every((q) => q.type === 'roro' && q.status === 'received'), 'Filtres des cotations');
  const searched = await admin.get(`/api/admin/quotes?q=${encodeURIComponent(roroNumber)}`);
  assert(searched.status === 200 && searched.data.quotes.some((q) => q.number === roroNumber), 'Recherche par numéro');

  const respond = await admin.post(`/api/quotes/${roroId}/respond`, {
    price: '2 900 000 FCFA',
    message: 'Cotation test API.',
    status: 'quoted',
  });
  assert(respond.status === 200 && respond.data.quote.status === 'quoted', 'Réponse administrateur enregistrée');
  const statusChange = await admin.patch(`/api/quotes/${roroId}/status`, { status: 'accepted' });
  assert(statusChange.status === 200 && statusChange.data.quote.status === 'accepted', 'Changement de statut');

  const attachedId = visitorForAttach.data.quote.id;
  for (const decision of ['accepted', 'refused']) {
    const result = await admin.post(`/api/quotes/${attachedId}/respond`, { status: decision, message: 'Décision de test' });
    assert(result.status === 200 && result.data.quote.status === decision, `Décision administrateur ${decision} enregistrée`);
    const history = await anonymous.get('/api/account/quotes');
    assert(history.data.quotes.some((q) => q.id === attachedId && q.status === decision), `Décision ${decision} visible par le client`);
    const notices = await anonymous.get('/api/account/notifications');
    assert(notices.data.notifications.some((n) => n.quoteId === attachedId && n.title.includes(visitorForAttach.data.number) && n.message.toLowerCase().includes(decision === 'accepted' ? 'acceptée' : 'refusée')), `Notification client ${decision}`);
  }
  const unauthorizedDecision = await anonymous.post(`/api/quotes/${attachedId}/respond`, { status: 'accepted' });
  assert(unauthorizedDecision.status === 403, 'Décision réservée à l’administrateur');

  /* Ports CRUD */
  const newPort = await admin.post('/api/admin/ports', {
    name: 'Port Test', city: 'Ville Test', country: 'Pays Test', countryCode: 'PT', role: 'both', lat: 4.1, lng: 9.8,
  });
  assert(newPort.status === 201, 'Création d’un port');
  const portUpdate = await admin.put(`/api/admin/ports/${newPort.data.port.id}`, { name: 'Port Test Modifié', city: 'Ville', country: 'Pays Test', countryCode: 'PT', role: 'loading', lat: 4.2, lng: 9.9 });
  assert(portUpdate.status === 200 && portUpdate.data.port.name === 'Port Test Modifié', 'Modification d’un port');
  const badPort = await admin.post('/api/admin/ports', { name: '', country: '', lat: 999, lng: 0 });
  assert(badPort.status === 400, 'Validation des coordonnées de port');
  const portDelete = await admin.del(`/api/admin/ports/${newPort.data.port.id}`);
  assert(portDelete.status === 200, 'Suppression d’un port');

  /* Départs CRUD */
  const newDeparture = await admin.post('/api/admin/departures', {
    ship: 'MV Test', fromPortId: 'port_douala', toPortId: 'port_antwerp', status: 'open', note: 'Test',
  });
  assert(newDeparture.status === 201, 'Création d’un départ');
  const depUpdate = await admin.put(`/api/admin/departures/${newDeparture.data.departure.id}`, {
    ship: 'MV Test 2', fromPortId: 'port_antwerp', toPortId: 'port_lagos', status: 'full', note: 'Test',
  });
  assert(depUpdate.status === 200 && depUpdate.data.departure.ship === 'MV Test 2', 'Modification d’un départ');
  const depDelete = await admin.del(`/api/admin/departures/${newDeparture.data.departure.id}`);
  assert(depDelete.status === 200, 'Suppression d’un départ');

  /* Conteneurs CRUD */
  const newContainer = await admin.post('/api/admin/containers', {
    name: 'Conteneur Test', shortName: 'Test', description: 'Test', dimensions: '1 x 1', volume: '1 m³', image: '/img/containers/20ft.jpg', active: true,
  });
  assert(newContainer.status === 201, 'Création d’un type de conteneur');
  const ctUpdate = await admin.put(`/api/admin/containers/${newContainer.data.container.id}`, { name: 'Conteneur Test 2', description: 'Test 2' });
  assert(ctUpdate.status === 200 && ctUpdate.data.container.name === 'Conteneur Test 2', 'Modification d’un type de conteneur');
  const ctDelete = await admin.del(`/api/admin/containers/${newContainer.data.container.id}`);
  assert(ctDelete.status === 200, 'Suppression d’un type de conteneur');

  /* Slider : minimum 2, maximum 6 ; les éléments retirés restent stockés. */
  const addedSliders = [];
  for (let i = 0; i < 4; i += 1) {
    const result = await admin.post('/api/admin/sliders', { src: '/img/slider/slide2.jpg', caption: `Test ${i}`, sub: 'Test' });
    if (result.status === 201) addedSliders.push(result.data.slider.id);
  }
  assert(addedSliders.length === 4, 'Ajout de quatre images au slider');
  const tooMany = await admin.post('/api/admin/sliders', { src: '/img/slider/slide3.jpg', caption: 'Trop', sub: 'Trop' });
  assert(tooMany.status === 400, 'Maximum de 6 images respecté');
  const slidersNow = await admin.get('/api/admin/sliders');
  assert(slidersNow.data.sliders.length === 6, 'Slider à 6 images');
  const deletions = [];
  for (const id of addedSliders) deletions.push(await admin.del(`/api/admin/sliders/${id}`));
  assert(deletions.length === 4 && deletions.every((r) => r.status === 200), 'Suppression des quatre images ajoutées');
  const slidersAfter = await admin.get('/api/admin/sliders');
  assert(slidersAfter.data.sliders.length === 2, 'Slider revenu à 2 images');
  const tooFew = await admin.del(`/api/admin/sliders/${slidersAfter.data.sliders[0].id}`);
  assert(tooFew.status === 400, 'Minimum de 2 images respecté');
  const reorder = await admin.post('/api/admin/sliders/reorder', { ids: slidersAfter.data.sliders.map((s) => s.id).reverse() });
  assert(reorder.status === 200 && reorder.data.sliders[0].id === slidersAfter.data.sliders[1].id, 'Réordonnancement du slider');
  await admin.post('/api/admin/sliders/reorder', { ids: reorder.data.sliders.map((s) => s.id).reverse() });

  /* Services CRUD */
  const newService = await admin.post('/api/admin/services', { name: 'Service Test', icon: '🧪', description: 'Test' });
  assert(newService.status === 201, 'Création d’un service');
  const svcUpdate = await admin.put(`/api/admin/services/${newService.data.service.id}`, { name: 'Service Test 2', description: 'Test 2' });
  assert(svcUpdate.status === 200, 'Modification d’un service');
  const svcDelete = await admin.del(`/api/admin/services/${newService.data.service.id}`);
  assert(svcDelete.status === 200, 'Suppression d’un service');

  /* Utilisateurs */
  const users = await admin.get('/api/admin/users');
  assert(users.status === 200 && users.data.users.length >= 3, 'Liste des utilisateurs');
  const testUser = users.data.users.find((u) => u.email === testEmail);
  const toggle = await admin.put(`/api/admin/users/${testUser.id}`, { active: false });
  assert(toggle.status === 200 && toggle.data.user.active === false, 'Désactivation d’un compte client');
  const toggleBack = await admin.put(`/api/admin/users/${testUser.id}`, { active: true });
  assert(toggleBack.status === 200, 'Réactivation d’un compte client');
  const selfDemote = await admin.put('/api/admin/users/user_admin', { role: 'client' });
  assert(selfDemote.status === 400, 'Protection du compte administrateur courant');

  /* Notifications */
  const notifications = await admin.get('/api/admin/notifications');
  assert(notifications.status === 200 && notifications.data.notifications.length > 0, 'Notifications administrateur');
  const readAll = await admin.post('/api/admin/notifications/read-all', {});
  assert(readAll.status === 200, 'Marquage des notifications');
  const upload = await admin.post('/api/admin/upload', {
    dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=',
  });
  assert(upload.status === 201 && upload.data.url.startsWith('/uploads/'), 'Upload d’image');

  /* Sécurité admin sans session */
  const anon = client();
  const noAuth = await anon.get('/api/admin/departures');
  assert(noAuth.status === 401, 'Administration protégée sans session');

  console.log(`\n${passed} assertions réussies, ${failures.length} échec(s).`);
  if (failures.length) {
    for (const failure of failures) console.log(' -', failure);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error('Erreur inattendue :', error);
  process.exit(1);
});
